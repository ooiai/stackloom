# /tools/monitor 多服务器集群监控方案

日期：2026-09-17。状态：Redis 方案首版已实现，隔离测试及本机采集验证完成；真实双机部署未执行。

已确认部署方式：多台服务器 + Docker/Compose。以 Linux Docker 主机为设计前提；上线前核实主机系统、私网连通性、实例数量和数据库/Redis 拓扑。

遵循根 AGENTS.md、backend/frontend 技能及相关架构、API、状态、数据库/SQLx 规则。`.codex` 当前是普通文件，按 AGENTS.md 回退到 `.agent/plan/`，保留原文件。任务开始时已有 observability 相关未提交改动；读取过程中它们进入当前提交 `790e6a6`，本任务未修改或提交这些内容。实施前重新检查 Git 状态。

## 1. 结论与目标

当前页面不是集群监控：资源快照来自处理该请求的后端进程，SQL 统计来自该进程连接的数据库，Redis INFO 来自该进程连接的 Redis。负载均衡无法替代节点选择或指标汇总。

当前推荐：各后端复用现有 collector，将本地轻量快照定时上报共用 Redis；任一后端通过受权限保护的接口读取各节点快照；`/tools/monitor` 增加节点列表和选择器。现有详细诊断功能保留。完整宿主机资源需要独立验证采集范围，必要时每台主机运行专用轻量采集进程，同样写 Redis。现有 Prometheus/Grafana 代码和配置保留，不作为本方案运行依赖。

完成标准：同一页面能列出已纳管节点，选定服务器及其中后端实例，展示正确范围的实时指标和观察期间短趋势；节点失联、数据过期、未配置、无权限能区分；负载均衡切换不混淆节点。完整宿主机采集若未完成，只能报告后端节点监控可用，不能宣称完整服务器监控。首版不承诺跨浏览器长期历史或复杂告警，不改变其他业务模块。

## 2. 实施前核实的代码事实

| 事实 | 代码依据 | 集群影响 |
| --- | --- | --- |
| Web 固定 POST `/apiv1/sys/monitor/metrics`，无节点入参 | `frontend/apps/web/src/features/system-monitoring/api/monitor.api.ts:5` | 无法指定服务器 |
| 30 秒刷新，固定 queryKey，浏览器拼接最近 20 份 snapshot | `frontend/apps/web/src/features/system-monitoring/model/use-monitor-controller.ts:110` | 负载均衡轮换时可能把不同实例接成一条曲线；没有持久历史 |
| 一个接口 try_join 十类数据，主体失败会导致整次响应失败 | `backend/crates/api-http/src/system/monitor/handlers.rs:28` | 不能直接扩展为逐台调用并求和 |
| collector 每进程独立；sysinfo 每秒采样；进程信息只取当前 PID | `backend/crates/infra-system/src/monitor/collector.rs:67`、`:99`、`:254` | 看不到其他服务器；Docker 中可见系统指标不自动等于完整宿主机或容器配额 |
| 连接池取本实例 SQLx/Redis pool；Redis INFO 为所连接服务；GPU 每次执行本地 nvidia-smi | `backend/crates/infra-system/src/monitor/service.rs:82`、`:119`、`:149`、`:167` | 数据范围混合；不能每次页面刷新向每台机器扩散相同重操作 |
| 五类 24 小时统计扫描 system_logs；业务概览统计 users/tenants/roles，无节点过滤 | `backend/crates/infra-system/src/monitor/repo.rs:186`、`:215`、`:251`、`:279`、`:309`、`:344` | 共库部署下已经是共享统计，逐实例累加会重复计数；不是完整 HTTP 流量口径 |
| 独立 metrics listener 已有 HTTP、进程、连接池、任务指标 | `backend/crates/infra-system/src/observability/metrics.rs:20`、`:104`；`backend/crates/app/src/observability.rs:26` | 可直接作为每个后端实例的数据源；没有导出全部旧页面字段 |
| snapshot_timestamp_seconds 写的是 exporter 更新时刻，而非 collector 原始采样时刻 | `backend/crates/infra-system/src/observability/metrics.rs:122` | 采集线程停滞时仍可能表现为新数据；集群新鲜度需要真实采样时间 |
| Prometheus 已有 stackloom/node/postgres/redis 的 file_sd，15 秒采集 | `deploy/observability/prometheus/prometheus.yml:1` | 多目标采集基础已具备；示例仍以单机为主 |
| MonitoringClient 仅查健康状态和 targets，15 秒进程内合并缓存，targets 截取 200 条 | `backend/crates/infra-system/src/observability/client.rs:12`、`:116` | 需新增固定指标查询；不能把现有被截断的状态列表当完整节点目录 |
| 当前 Compose overlay 加入本机 bridge，exporter 没有发布主机端口 | `deploy/observability/backend-network.compose.yml:1`；`deploy/observability/compose.yml` | 不能让其他服务器中的 Prometheus 自动发现或访问 |
| 当前角色权限已代替旧用户 ID 白名单 | `backend/crates/api-http/src/system/observability/handlers.rs:9`；`backend/crates/common/src/config/observability.rs:8` | 沿用现有 session + 角色 URI 授权；不恢复白名单 |

以上是源码核查结果，不代表真实多服务器部署已验证。此前记忆中的旧权限代码和白名单已与当前实现不一致，本方案以当前代码为准。

## 3. 当前方案与前提

```text
各服务器后端：现有 collector / 本实例连接池计数
                         ↓ 定时上报
                   现有共用 Redis
                         ↑ 批量读取
浏览器 /tools/monitor → 任一后端：集群监控 API

完整宿主机指标：各主机轻量采集进程 → 同一 Redis → 同一监控 API
```

前提：所有参加监控的节点能访问同一个逻辑 Redis，并使用相同项目/环境/集群命名空间。现有代码只证明 RedisPool 已存在，不证明各部署节点当前连接同一个 Redis。跨主机私网和 Redis 权限上线前核实，不新建公网监控入口。

方案复用 `backend/crates/app/src/redis_init.rs` 初始化的共享连接池，以及 `backend/crates/infra-system/src/monitor/service.rs:82` 的内存快照读取。该方法不执行监控 SQL；与一次调用十类数据的旧 HTTP 聚合接口分开。当前 Redis pool 上限为 10，监控任务要限制连接持有时间，不能据此承诺对现有认证性能零影响。

旧方案中 Prometheus 查询、file_sd、exporter 配置和 PromQL 聚合步骤不再执行。也不逐台调用旧 `/monitor/metrics` 或新增 PostgreSQL 时序表。

## 4. 采集、身份和上报

1. 每个后端进程保留一个现有 sysinfo collector。新增独立上报任务，读取已采集快照与本实例 SQLx/Redis 连接池计数，不重新全量扫描进程，不执行数据库统计 SQL、Redis INFO 或逐节点 HTTP 请求。
2. 配置稳定的 `environment / cluster / node_id / instance_id`。同服务器多实例共用 node_id，instance_id 不同；启动生成一次 run_id，标识本次进程生命周期。配置缺失时只影响集群监控，旧单机行为保留。启动不会从 hostname 猜测永久服务器身份。
3. 上报周期建议默认 5 秒、失联阈值 30 秒、快照 TTL 60 秒；集中定义并验证阈值关系，实际值经部署验证调整。前端沿用现有 30 秒自动刷新并支持手动刷新。状态最迟还受前端刷新周期影响，不能声称进程停止后恰好 30 秒页面必更新。
4. 快照包含 schema_version、节点/实例/run_id、来源范围、实际采样时间、采样年龄、数据可用状态及指标。采样年龄由本机单调时钟计算；Redis 接收时间用于心跳，不能拿一次成功上报把已冻结的 collector 数据变新。
5. 第一版上报只发送必要快照。首版不采集远程 GPU，节点视图明确说明；原本地 GPU 功能保留。后续明确需要时再添加后台有期限的采样，不把当前落点的 GPU 混入远程视图。
6. 上报任务启动时加入有限随机错峰，失败后跳过本次并有界退避，不积压无限离线队列；进程结束时取消任务。参考 `backend/crates/app/src/observability.rs:16` 的任务生命周期模式，但不绑定 metrics listener 的启用条件。

## 5. Redis 数据与节点生命周期

- 复用项目 prefix，增加专用 monitor 命名空间，包含 environment/cluster。键片段经过规范化/长度校验，常量与 TTL 放在既有常量所有者，不散落硬编码。
- 按 node_id/instance_id/run_id 存放有 TTL 的快照。不同启动代际不覆盖彼此，旧进程延迟发送不能覆盖新进程数据。
- 用独立有界目录记录实例身份及最后接收时间，目录保留时间长于快照 TTL。例如近 24 小时失联记录；长期离线记录按保留策略清理，不让一份快照过期就把故障节点立即从列表隐藏。
- 可采用 Redis 有序集合保存 last_seen、带过期的字符串保存快照；目录成员包含可恢复的规范化身份，避免快照过期后只剩无法识别的随机 ID。发布快照与刷新目录按一个原子操作完成；失败不续健康心跳。具体命令需在实际 Redis 版本和 ACL 下验证。
- 读取一次最多 512 个目录身份，进程内缓存 2 秒，分页返回 20 个身份，再取一个选中快照；禁止 KEYS 或每次页面请求全库 SCAN。目录规模、批量数、快照大小均有上限，达到上限须提示不完整，不能静默宣称“全部节点”。
- 目录维护和过期清理有界执行，不能在 Redis 脚本里遍历不受限成员。目录自身设置合理闲置 TTL，集群全停后不遗留永久垃圾。
- 心跳接收时刻使用同一个 Redis 时间基准，防止主机时钟偏差导致错误在线判断；仍保留来源采样时刻用于展示。核对 Redis 重启/故障转移及时间变化时的状态处理。
- 同一个逻辑实例出现两个新鲜 run_id，显示重叠/身份冲突，不能任意覆盖或把它们错误当两台服务器；重启后的旧代际失联记录与当前运行实例区分。
- 动态目录只能识别曾成功上报且仍在保留期内的节点。未启动成功、从未上报的预期服务器不可被推断为在线或离线；若上线要求核对所有应部署节点，使用部署清单对账，不凭动态发现声称完整覆盖。
- 不需要 RedisTimeSeries 插件，不新增 Redis 服务，不改变现有会话键和业务缓存。首版按现有 RedisPool 支持的部署方式验证，不把应用多节点集群误称为已支持 Redis Cluster 的跨槽事务。

## 6. Docker 宿主机边界

仅把 sysinfo 快照写入 Redis，解决的是“跨实例读取”，并没有自动解决“完整宿主机采集”。现有业务容器内的 CPU/内存/磁盘/网卡数据，可能来自不同命名空间；不能简单套用 container_name 就宣布每台物理机资源准确。

两层数据分别标记：

- 后端实例：进程 CPU、RSS、启动时长、本实例 SQLx/Redis pool，以及明确标注为容器可见范围的系统指标。多节点读取可优先实现。
- 宿主机：CPU、内存、磁盘和网卡的完整服务器视图。需要时每台主机一个专用轻量采集进程，复用可复用的系统采样逻辑，单独输出 host scope；不得启动整个业务 app 来充当采集进程，因为正常 app 启动会连接业务数据库、运行迁移和 workers。

宿主机采集优先采用原生主机进程保证命名空间正确；若必须 Compose 运行，先验证 host PID/network、只读宿主机路径和 collector 路径适配，不能认为挂载 /host 后 sysinfo 会自动使用该目录。不得为方便采集默认给业务容器 privileged、Docker socket 或改业务网络。此采集器不需要 Prometheus/Grafana，但属于额外的轻量进程，需如实说明部署成本。

同台服务器多个后端只能算一份已验证 host scope 资源；容器可见快照之间不能挑一个当宿主机真值。没有 host scope 时展示未知，不生成伪集群总 CPU/内存。

## 7. 接口、页面与权限

1. domain-system 的 monitor 模块新增节点身份、快照状态、目录和读取契约；infra-system/monitor 实现 Redis 发布/读取及组合。SQLx 仍由原 repository 拥有，不把 Redis/HTTP 客户端放入 domain。
2. app 负责配置、共享池、上报任务和取消；采集和上报不得进入用户请求热路径。新配置默认不启用，未配置不影响原页面。
3. 拟增加 POST `/sys/monitor/cluster_metrics`，Web 使用 `/apiv1/sys/monitor/cluster_metrics`。输入仅含受控范围、节点/实例和分页；返回目录、选中快照、数据范围/完整性、最后采样/上报时间和状态。浏览器不能提交 Redis key、地址或远程 URL。
4. 前端保留当前诊断视图，新增节点列表与实例选择。新视图读 Redis 汇总 API，负载均衡任意落点读取同一数据范围；不直接连接 Redis，不逐服务器建立浏览器连接。
5. queryKey 包含账号/租户、视图、分页和完整节点选择 ID（scope/node_id/instance_id/run_id）；environment/cluster 固定取后端部署配置，所有负载均衡副本必须一致。切换对象和 run_id 时重置对应的短趋势，迟到响应不得覆盖当前对象。复用现有 20 点趋势机制，首版不新增持久历史存储。
6. 当前本地接口可加可选来源元信息，旧字段语义、卡片顺序、统计口径保留；滚动升级无来源标识时不拼接跨请求趋势。新视图仅轮询当前需要的数据，不同时轮询本地重接口。
7. 新接口继续使用现有 session + 角色 URI 授权；新增独立 `SYSTEM:MONITOR:CLUSTER_METRICS` 权限叶，归属系统级 SYSTEM:MONITOR。通过增量权限种子部署，不自动授予角色、不恢复旧用户 ID 白名单、不改原权限代码或历史迁移。
8. 新增权限只是配置数据，不新增业务表、唯一索引或数据库约束。沿用已有角色分配/撤销流程，验证普通租户不能自授平台监控权限。
9. 401/403 后清除敏感展示；Redis 不可达、节点失联、数据过期、无设备分别显示，不能返回一堆零假装正常。HTTP 错误复用既有业务错误键/envelope及中英文消息规则。
10. 改动限定 system-monitoring feature、backend monitor/config/app 必要接线、权限种子及专用部署说明。共享受保护 UI 目录、其他业务模块、现有 Grafana/Prometheus 模块保持现状。

## 8. 指标和性能约束

| 数据 | 首版处理 |
| --- | --- |
| 本实例 CPU/RSS/运行时间/连接池 | 复用内存快照和池计数，定时上报，按实例展示 |
| 完整宿主机资源 | 独立原生采集源，按节点展示；首版不计算集群总量 |
| GPU | 保留旧本地能力；远程展示依赖对应节点后台采样，未配置不能读当前落点 GPU 补数 |
| 共享数据库/Redis 服务状态 | 保留旧详情接口的共享范围；不在每个上报任务重复查询或按节点求和 |
| 24 小时请求/错误/分位数/业务总数 | 保留已有 SQL 口径；共库时不随实例数相乘，不虚构节点维度 |
| 单节点 HTTP QPS/P95/P99 | 当前快照不具备；首版不新增一套 HTTP 统计系统，不能从共享 SQL 推导节点指标 |
| 趋势 | 首版维持观察期间的有限点数，区分节点/启动代际；刷新浏览器后不承诺恢复历史 |
| 长期历史、告警通知、监控高可用 | 后续明确需求再扩展，不在 Redis 中重造完整监控平台 |

上报量约随“实例数 / 上报间隔”增长，不随浏览器访问人数增加采集次数。读端分页批量读取、同范围短缓存、并发合并；所有 Redis 访问设置覆盖连接获取与命令执行的总期限。共用池压力超过预算时先降低监控频率/停用监控，不能无限抢占认证连接，也不直接扩大现有全局 pool。

复用 Redis 意味着增加现有 Redis 的请求、内存和连接占用；应测量而非承诺零成本。Redis 不可用时新增监控任务尽快失败并有界重试，不引入额外 panic；这不代表本来就依赖 Redis 的登录等业务在 Redis 故障时仍可用。

原监控 SQL 不因多节点读取而新增 N 倍扫描，不修改既有查询或 speculative 索引。集群查询本身仍可能由现有 request_logging 记录，不能声称绝对无数据库 I/O。后续唯一索引需求须先检查历史重复和迁移影响。

## 9. 实施顺序与验收

| 步骤 | 工作 | 验收 |
| --- | --- | --- |
| 1 | 节点标识/范围/默认关闭配置，领域与 DTO 契约 | 配置校验；旧配置可运行；同宿主机多实例/重启代际不混淆 |
| 2 | Redis 有界目录、原子发布、TTL、上报任务 | 隔离 Redis 验证断连、并发写、部分失败、过期与目录保留；不修改业务键 |
| 3 | 确认容器可见资源；需要完整宿主机时完成轻量采集进程 | 对照两台主机 OS 数据；多个容器不重复统计；采集进程不启动业务迁移/workers |
| 4 | 集群查询 API、独立权限及页面选择/短趋势 | Rust 定向检查；Web types/i18n/架构检查；mock 浏览器 A/B 切换、权限撤销和异常状态 |
| 5 | 有部署授权后双机 Compose 联调及直接回归 | 同 Redis、LB 轮换、同主机两实例、重启/失联；原监控与现有 observability 行为保留 |

定向用例必须覆盖：环境隔离；重复 instance_id；旧 run_id 延迟写；publisher 活着但 collector 冻结；快照过期但目录仍在；目录清理上限；Redis 中断/恢复；并发浏览器；未上报节点不可凭空出现；当前节点与选中节点不一致；共享 SQL 不被节点数放大。故障注入仅在隔离环境或有明确运维授权的目标上执行。

记录真实页面 URL、viewport、操作及数据结果。mock 沿用项目 encryptRequestData 协议；mock 不替代真实 Redis、多机或授权行为证据。完成首版后可报告节点实时监控能力；若完整宿主机采集未验证，单独标记未完成，不能合并成“全部服务器监控通过”。

## 10. 本轮结果与部署边界

- 已实现：默认关闭配置、上报任务、有界 Redis 目录/快照、独立原生宿主机采集器、HTTP DTO/路由、独立权限种子、节点选择/状态/短趋势、中英文消息及部署样例。
- 保留原监控统计口径、原 GPU 诊断及现有 observability 功能；没有新增业务表、索引或约束，没有修改旧迁移或保护 UI 目录。
- VERIFIED：Rust 编译；配置/身份/心跳定向单测；真实隔离 Redis 6.2 并发、隔离、TTL、旧进程迟到、冻结样本、目录容量及清理上限、连接池超时/恢复、错误目录类型；真实隔离 PostgreSQL 18 权限种子幂等、父子关系、保留禁用/删除状态、不新增角色授权、冲突拒绝。
- VERIFIED：真实本机独立采集器两次启动上报，主机名/CPU 数与 OS 对照、内存和采样时间非零、两次 run_id 不同、SIGTERM 正常退出。没有启动业务 HTTP、SQL 或 workers。
- VERIFIED：HTTP 生产 handler + 依赖的 session/URI 拦截器测试，旧监控 URI 和权限名称不能代替新 URI 授权；缺会话/失效会话、拒绝、授权后读取、撤销、无效请求覆盖。完整客户端命名空间和真实数据库角色分配未在本测试中联调。
- VERIFIED：Web types、定向 ESLint、中英文消息、架构边界、短趋势隔离/去重/20 点上限；Chrome mock 浏览器集群 9 项及原 observability 7 项。URL `http://127.0.0.1:8606/signin` 内挂载真实 MonitorPage 测试 fixture，Desktop Chrome 1280×720，全部 `/apiv1/**` 拦截。覆盖本地原视图、A/B 切换和迟到响应、仅活动视图轮询、权限撤销、不配置、Redis 不可用、空目录、失联、过期、重复身份、403。此证据不冒充真实 `/tools/monitor` 登录导航验收。
- NOT_RUN：真实两台服务器/Compose、实际共享 Redis 和 ACL、负载均衡轮换、真实角色管理浏览器联调、目标主机完整磁盘/网卡及资源开销对照、生产迁移和部署。未修改/重启现有业务服务，未提交代码。
- 现有授权边界：`base/roles/handlers.rs::assign_perms` → `infra-base/role/service.rs::assign_perms` → `repo.rs::replace_role_perms` 未检查调用者租户及可授予权限范围。已有 assignment URI 权限的调用者可提交任意 role_id/perm_ids。新增接口拒绝未获其 URI 权限的请求，但不能因此宣称“普通租户无法通过既有角色管理自授”。本次不扩改该业务模块；上线前须核对角色分配入口仅授予受信任平台管理员，修复该链路需要单独明确范围。
- 首版不提供长期历史、通知告警、远程 GPU、每节点 HTTP 百分位或集群资源总量。原 Prometheus/Grafana 实现保留，无运行依赖。
- 回退：按正常发布流程删除可选 cluster_monitor 配置，停止独立 host-agent；不清空业务 Redis、不删除现有数据卷、不改迁移历史。

## 11. 官方依据

Redis SET 支持写入时指定到期时间，可用于短期快照。具体原子发布与目录命令仍需按部署版本验证，不能依赖最新版本新增语法：https://redis.io/docs/latest/commands/set/

## 执行记录

- 执行已获授权。顺序：领域/默认关闭配置 → Redis 上报和查询 → 原生宿主机采集入口 → HTTP/权限 → Web → 隔离 Redis/权限/浏览器验证。
- 实现细化：每个部署后端只读取配置的 environment/cluster，不开放任意跨环境查询；目录分页，详情一次只读选中节点，限制 Redis 读放大。首版 GPU 保留原本地诊断，远程未采集明确显示，不额外执行 nvidia-smi。
- 宿主机采集提供独立原生进程入口，业务 Compose 网络和权限保持现状；完整双机部署需实际主机资料，不能用本机/模拟结果冒充。

- 实测发现并修复：原 session 中间件会给 JSON 注入认证上下文，新增 DTO 不能使用 deny_unknown_fields；保持现有 DTO 兼容方式，选择参数仍经领域校验。
- 本次专用测试容器使用随机本地端口/无端口隔离，现已停止并自动删除；未接触业务数据库或 Redis。
- 收尾核对通过：保护 UI、现有 observability、旧迁移和既有中英文文案未改；新增 Rust 文件格式检查及差异空白检查通过。工作区另有来源未确认的根目录 pnpm-lock.yaml，保持原样，不纳入本任务。

## 2026-09-17 用户要求复验

1. 核对当前改动、接口和权限边界 → 确认仍限定监控模块及必要接线。
2. 复跑 Rust/前端定向检查及浏览器用例 → 记录当前运行结果，不复用上一轮结论充数。
3. 隔离 Redis 下验证两个独立采集实例及 Redis 中断/恢复 → 检查身份、心跳和恢复；不启动业务迁移/workers。
4. 尝试实际 /tools/monitor 路由的隔离 mock 验收 → 明确导航、请求和展示证据，与真实双机部署区别记录。
5. 写入复验结果并清理本次资源 → 仅停止本任务进程/容器。

### 本次复验结果

- PASS：`cargo check -p monolith -p app --bins`；配置标识 1 项、节点身份/心跳 2 项、HTTP 权限 1 项、真实 Redis 生命周期 1 项。Redis 用例单独带 `--ignored` 实跑，没有把跳过项计为通过。
- PASS：重新构建 monitor-agent，启动两个独立原生进程，使用不同 node_id；真实本机 CPU 数/主机名/有效内存和快照身份校验通过。专用 Redis 暂停 12 秒后恢复上报；`CLIENT KILL TYPE normal SKIPME yes` 关闭其 TCP 连接后再次恢复，run_id 保持不变。两个进程均正常退出，测试键及专用容器已清理。此为一台主机上的两个进程，不是两台服务器验收。
- PASS：Web typecheck、定向 ESLint、messages、architecture、routes、短趋势 2 项；保护目录、旧迁移、原 observability 和既有文案未改变，diff 空白检查通过。
- PASS：浏览器 17 个不同用例已通过（原 16 项复跑，新路由用例单独通过）。新增 `e2e/cluster-monitor.spec.ts` 路由用例直接访问 `http://127.0.0.1:8606/tools/monitor`，Desktop Chrome 1280×720，不挂 MonitorPage probe；验证本地诊断、节点选择、host scope、选中节点请求参数和授权失败后清除快照；无 pageerror。认证/profile/监控接口仍使用隔离 mock，所以不等于真实登录或后端联调。
- 新路由用例首次失败原因：测试把通知 SSE 当普通加密 JSON 返回，触发既有认证刷新，未提供刷新 fixture 导致退出登录。已让无关 SSE 请求停留在测试拦截层，复测通过；没有修改通知或认证业务代码。
- 本次只新增/整理验证用例、更新方案记录，未修改业务实现。上一轮 PostgreSQL 迁移验证仍有效，本轮未重跑；没有运行真实环境迁移、发布或重启业务后端。
- 仍未验收：真实双机 Compose、实际共享 Redis ACL/负载均衡、真实授权管理、目标主机磁盘/网络口径及长时性能。此前确认的角色分配范围校验缺口仍存在；新增接口权限拒绝通过，不能用此替代角色自授风险整改。
- 环境既有提示：neocrates 本地 patch 未进入依赖图、apalis-redis future-incompatibility 警告；本次编译及定向测试均通过，未擅自升级依赖。
