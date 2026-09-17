# Grafana + Prometheus 接入方案

日期：2026-09-16。状态：用户已批准实施；P1–P5 本地实现完成，P6 完成本地隔离验证，真实部署/收件验收待环境配置。

## 1. 目标与范围

在 Web 的 admin tools 下接入可维护、受保护的指标监控体系，保留现有业务、登录、日志和 `/tools/monitor` 页面。不是只加两个链接，也不在 StackLoom 重写 Grafana、Prometheus。

本方案默认采用开源版、单实例 Compose 部署、平台运维使用。现有租户管理员身份不自动获得全局监控访问权。H5 不新增运维入口。

“功能都增加上”在本轮定义为：应用与基础设施指标采集、历史查询、仪表盘、PromQL 探索、采集目标状态、预置告警、自定义告警、通知策略、静默、持久化、健康检查、访问控制和备份恢复说明。

不默认为本轮范围：Loki 日志检索、Tempo 链路追踪、商业版报表/细粒度 RBAC、跨地域高可用、无限期存储、任意租户自助查全局指标。现有系统/审计/操作日志继续保留。需要这些能力时另列明确需求，不能声称两套服务已经提供。

## 2. 已确认现状

| 位置 | 当前行为 | 设计影响 |
| --- | --- | --- |
| `frontend/apps/web/src/routes/_admin.tools.monitor.tsx` | 路由 ID `/_admin/tools/monitor`，实际地址 `/tools/monitor` | 在同一 tools 区新增页面，不另建 admin 系统 |
| `features/system-monitoring/model/use-monitor-controller.ts` | TanStack Query 每 30 秒轮询，内存仅留 20 个快照 | 不具备持久时间序列历史 |
| `api-http/src/system/monitor/handlers.rs` | POST `/sys/monitor/metrics` 并发调用十类服务方法 | 这是登录态 JSON API，不能直接作为 Prometheus scrape endpoint |
| `infra-system/src/monitor/collector.rs` | 每秒后台采集 sysinfo 快照 | 可复用应用/进程快照；容器视角不等于宿主机视角 |
| `infra-system/src/monitor/repo.rs` | 24 小时日志聚合、百分位、业务 COUNT、PG 系统视图 | 新抓取链路不能周期性执行整套页面查询 |
| `api-http/src/request_logging.rs` | 有 MatchedPath，日志结果为 success/failure | HTTP 指标单独低成本计数，不能改变日志写入语义 |
| 同上 repo | 部分错误查询用 result = 'error' | 存在代码口径不一致；未查询线上历史分布，尚未证明线上影响范围 |
| `app/src/lib.rs` | 多组路由与鉴权、TraceLayer、CORS 组合 | 指标层需要覆盖鉴权拒绝和 fallback，避免重复计数 |
| `auth/session_interceptor.rs` | 按客户端命名空间读取 session，委托共享拦截器权限校验 | 不能拿管理员页面可见性当全局平台授权 |
| `20260507180000_seed_initial_data.sql` | menus/perms 数据库配置，存在两种旧监控权限编码 | 先核实当前权限解析/角色绑定，再新增数据，不能照抄历史 ID |
| `backend/compose.yml` | 当前只有 backend 服务 | 监控增加独立 Compose，显式接入网络 |
| 外部 OpenResty `conf.d/admindev.ooiai.com.conf` | Web/H5 与 `/apiv1/` 已有转发 | 网关属于相邻仓库；本轮不修改、不 reload |

仓库 Rust 源码/Cargo 清单中未搜索到现成 Prometheus exporter/metrics 注册实现；实现前仍需核实锁定依赖与 neocrates 公共能力。未运行任何服务、数据库查询或远端账号操作。

## 3. 页面与功能分工

| 入口 | StackLoom 提供 | 原生产品负责 |
| --- | --- | --- |
| `/tools/monitor` | 保留现有实时页 | 不替换 |
| `/tools/grafana` | 连接状态、功能说明、预置看板入口、打开 Grafana | 看板浏览/编辑、变量/时间范围、Explore、告警规则、联系点、通知策略、静默 |
| `/tools/prometheus` | 健康状态、抓取目标摘要、最后抓取/错误、打开 Prometheus | PromQL、指标浏览、Targets、服务发现、规则查看 |

入口不是复制完整产品 UI：只读摘要通过受权限保护的后端适配器获取，完整管理进入原生页面。未配置、无权限、断连、无数据必须分开显示；不能以零值或绿色健康掩盖故障。

默认新窗口打开原生系统，不做 iframe；这样不需要削弱 CSP、开放匿名访问或把 session token 放到 URL。若明确要求同页嵌入/免登，再实施专门的受信认证桥接，不能把这项隐含到普通菜单接入中。

## 4. 采集与后端分层

数据流：应用 registry / exporters → Prometheus 时序存储 → Grafana 看板与告警。Web tools 状态 → StackLoom 受保护适配器 → 固定监控服务地址。

### 应用指标

- HTTP 请求 counter、响应头就绪耗时 histogram、处理中 gauge；标签只允许 method、匹配路由模板、有限状态码。未知路径归一为固定 unmatched，扩展 method 归为 OTHER。不记录 URL 参数、用户/租户 ID、trace ID、SQL 原文、错误文本作为标签。
- 明确耗时口径不包括流式响应完整传输；SSE/WS 不等待结束、不缓存响应体。计数覆盖正常、拒绝、异常、404，覆盖点由路由集成测试确定。
- 进程内存/CPU、运行时间、SQLx/Redis pool 状态复用已有共享资源和快照，不为每个请求建连接。
- 队列/任务只接入已确认的任务生命周期钩子：执行数、失败数、耗时、可可靠读取的积压；没有数据源就显示不支持，不伪造零。
- scrape handler 只编码 registry/缓存；不调用完整 `getMetrics()`，不扫 system_logs、不调用 nvidia-smi、不执行业务 COUNT。
- 独立配置的内部 metrics listener，专用 GET `/metrics`，不走用户 session、签名、JSON 包装、业务日志写库。默认不公网映射；跨主机采集需认证/TLS/网络限制。
- 采集失败保留最后采样时间并报告 freshness/error；不让监控异常导致业务请求失败。后台任务有停止和异常可见性。

### 基础设施指标

- node_exporter：宿主机 CPU、内存、磁盘、网络；与应用进程指标分开命名和看板。
- postgres_exporter：专用最小权限监控账号，只启用需要的统计视图采集；不使用业务超级用户，不默认启用 pg_stat_statements 或重启 PG。
- redis_exporter：独立受限 ACL，按启用 collectors 核对命令权限；不启用全量 key 扫描，不采集 key 值。
- 这些独立 exporter 使后端停止时依然能观察数据库/Redis/主机。
- 容器细粒度资源、GPU exporter 为环境条件项：先确认容器运行时/GPU/驱动和宿主机挂载权限；不能为“全功能”默认授予 Docker socket 或 privileged。未启用项明确标记，不计作已验收。

### 文件所有权

- `common/src/config/`：有类型的观测配置、默认值和校验；私有地址/凭据不进 VITE。
- `app`：registry、collector 生命周期、内部 listener 与整体 middleware 接线。
- `api-http`：HTTP 指标适配、tools 状态 DTO/鉴权；不放 SQL。
- `domain-system`：只定义确有调用需要的监控状态契约；不引入 Prometheus HTTP 类型。
- `infra-system`：指标快照适配和有界上游状态客户端；复用连接池，不把 HTTP 客户端塞进 domain。
- Rust 指标库先检查现有依赖，选择单一成熟 registry 实现，不手写 exposition 协议或同时引入多套 metrics 框架。

## 5. 权限与访问方式

1. 新 tools API 使用当前 session 与权限机制，另设监控只读权限；不能默认授给 WEB::ADMIN/所有租户管理角色。上线前明确哪些平台运维角色可授权，验证租户角色不能给自己提升为平台运维。
2. 默认采用 Grafana 独立运维账号：Viewer 浏览，Editor 编辑，Admin 管数据源/用户；不同系统登录在入口明确说明。不开匿名访问，不自动复制 StackLoom 密码，不假装已有 SSO。
3. Prometheus UI 仅对运维网络或带 TLS 认证网关开放；内部 9090 和 exporter 端口不公网暴露。默认关闭 admin API、HTTP lifecycle 和 remote-write receiver。
4. 新后端适配器只允许配置中的固定 upstream 和固定只读 endpoints。限制超时、响应大小、并发与短缓存；拒绝任意 URL/Host/redirect 目标，错误响应去除敏感配置。
5. 不在 StackLoom 自建任意 PromQL 代理；查询功能使用受保护的原生 Prometheus/Grafana，设置原生查询 timeout/max samples/并发限制。
6. 免登备选：可信网关校验 StackLoom session 和运维权限后注入 Grafana auth-proxy identity，剥离客户端伪造头，限制 Grafana 直连，处理过期/撤权/退出。需要额外设计 HttpOnly 会话桥接与 CSRF，不能用 localStorage token 拼 URL。

官方依据：[Prometheus 安全模型](https://prometheus.io/docs/operating/security/) 指出监控端点不应直接暴露公网，且看板权限不等于数据源隔离；[Grafana auth proxy](https://grafana.com/docs/grafana/latest/setup-grafana/configure-access/configure-authentication/auth-proxy/) 提供受信代理认证机制。这里默认独立登录是降低接入风险的设计选择，不是产品限制。

## 6. 配置、看板与告警

新增建议目录 `deploy/observability/`：compose.yml、配置示例、Prometheus 配置/recording rules、Grafana provisioning/dashboards、README。不替换 backend/Web/H5 Compose。

- 镜像固定经兼容性验证的版本及 digest，不使用 latest。版本在实施时核验，计划不猜版本号。
- 区分 backend 容器部署和宿主机 `make server` 两种 scrape target；容器内 localhost 不是宿主机。通过配置/profile 接入，禁止硬编码开发域名/宿主机 IP。
- 默认配置建议：15 秒抓取、5 秒超时、15 天保留；均可配置，属于起始参数，不是容量保证。设置存储容量上限、磁盘水位、资源限制；结合活跃 series 和 ingest rate 调整。
- Prometheus/Grafana 独立持久卷，配置只读挂载，凭据使用受限文件/secret；Grafana 可单实例本地持久存储，不借用业务数据库。
- 健康检查、容器自动重启、数据目录权限、备份/恢复和升级回退文档齐全。停止监控栈不停止业务栈，停止不能删除卷。
- 预置看板：服务总览、HTTP/路由、进程/主机、PG/pool、Redis/pool、任务、监控自身。统一单位、时区、环境/实例变量和数据新鲜度；请求率从 counter rate 计算，p95/p99 从 histogram 聚合，不平均各实例百分位。
- histogram buckets 根据现有接口目标和实测分布确定；估算 route × method × status × buckets × instances 的上界。
- Grafana Alerting 作为唯一默认告警执行/通知中心；Prometheus 提供指标与 recording rules。不重复部署第二套相同规则的 Alertmanager 通知链路。
- 预置规则：target down、5xx 比例（加最小流量门槛）、p95、高内存/磁盘水位、连接池压力、Redis 压力、任务失败、采集陈旧；分别设置恢复、持续时间、No Data/Error 行为，阈值集中配置。
- 联系点、分组、去重、静默、通知模板纳入交付；真实邮箱/webhook 收件人与凭据部署前提供。未提供时可验证规则状态，但不能宣称通知送达。
- 预置看板/规则由文件管理，UI 明确只读；用户自定义看板/规则在 Grafana 管理。需要改预置资源则改源文件并受控加载，不能承诺所有 provisioned 资源都能在 UI 修改。

依据：[Prometheus instrumentation](https://prometheus.io/docs/practices/instrumentation/) 支持低基数指标设计；[Grafana 文件告警 provisioning](https://grafana.com/docs/grafana/latest/alerting/set-up/provision-alerting-resources/file-provisioning/) 定义配置文件所有权与更新方式。

## 7. Web 与数据库变更边界

- 新路由 `_admin.tools.grafana.tsx`、`_admin.tools.prometheus.tsx` 保持薄层；共用 `features/observability` 的状态 API/controller 和不同页面视图，不引入 feature 间交叉依赖。
- TanStack Query 管状态请求、缓存、刷新和失败；路由惰性加载，非活动页面不持续轮询。中英 messages、菜单标题、SpinnerOverlay 延迟加载、空态/错误态齐全。
- 优先消费现有 shadcn/topui 组件，不新建只有单处使用的 shared 抽象。`ui/reui/tremor` 禁止手工修改；确需新组件仅运行允许的 shadcn add 命令。
- 菜单和 API 权限通过新的 basemigrate 前向迁移添加。先核实菜单父级、code/path、软删除记录、角色模板和当前重复项；禁止改 `20260507180000` 或覆盖已有角色授权。
- 监控数据存在 Prometheus/Grafana，不新建业务指标表，不新增数据库约束/索引。若后来发现确有索引需求，单列实际 SQL/执行计划；唯一索引必须先检查历史重复并评估锁与迁移失败风险。
- 旧错误统计修复单独提交变更范围：先核对所有 system_logs 写入点和历史 result/status_code，确定成功/错误口径，再修复错误数、成功率、Top error 的一致性；不顺带重写其他统计、业务数据或日志保存流程。优先依据 HTTP status 的现有含义保持 4xx/5xx 定义一致。

## 8. 实施顺序与验收

每步只运行解决该步风险的检查；不把全工作区构建当固定门槛。

| 步骤 | 交付 | 必须验收 |
| --- | --- | --- |
| P1 配置与权限契约 | 指标清单、配置类型、运维授权方案、工具 API DTO、菜单迁移草案 | 低基数预算；部署拓扑；普通租户无授权；不含密钥 |
| P2 应用 instrumentation | registry、内部 scrape、HTTP metrics、共享快照/任务钩子 | exposition 格式；2xx/4xx/5xx/404/鉴权失败恰好一次；路由归一；SSE/WS 不缓冲；scrape 不执行日志/业务统计 SQL |
| P3 部署与 provisioning | Compose、exporter、看板、告警 | compose config；promtool check config/rules、规则样例测试；内部 targets up；持久卷重启后历史仍在 |
| P4 tools 页面与权限数据 | 两个页面、受控状态 API、菜单/权限前向迁移、中英文 | Web typecheck、boundaries、messages/routes；无权直接 API 拒绝、上游断连显示失败；原监控和其他 tools 保持行为 |
| P5 旧统计口径修复 | 只改已证实不一致的聚合 | success/failure、历史 error、2xx/4xx/5xx 组合用例；不改写历史数据 |
| P6 集成验收与交付 | 浏览器/采集/告警/恢复记录、操作文档 | 真实请求→指标→Prometheus→Grafana；触发/恢复/静默/去重；实际通知送达（有收件配置时）；未经授权/伪造头/服务直连不能绕过 |

性能验收：相同环境同一请求集，对比启用前后延迟/吞吐/CPU/内存和 SQL 次数；不扩大到未授权全站压力测试。建议目标为 HTTP p95 与吞吐退化不超过 5%，超出噪声范围则定位后调整；该数值是建议验收预算，不是已测结论。scrape 需明显低于配置超时，不随访问监控页面人数线性增加 PG 查询量。

故障验收：停 Prometheus/Grafana/exporter 不影响登录/CRUD；target down 正确显示；后端停止仍可观察基础设施；查询超时有界；恢复后数据恢复抓取，不伪装补齐缺失区间。监控栈自身全部宕机无法自行发送通知，需要外部存活监测时另行配置，不承诺单机高可用。

部署前需确定真实目标主机/资源、监控域名/TLS网关、平台运维角色与通知收件端。它们不阻塞本地代码和配置实现，但阻塞相应真实部署/通知验收。修改相邻 OpenResty、创建数据库监控账号、在线迁移、部署/重启必须在对应授权与环境确认后执行。

完成条件：P1–P6 授权范围完成，必需验收有证据，未测/缺配置项清楚标注。不能以“页面能打开”“类型检查通过”宣布全部接入完成，也不在完成后无期限追加新范围。

## 9. 实施结果与验收记录（2026-09-16）

### 已实现

- P1：可选后端 observability 配置、独立 platform operator 用户白名单（空列表拒绝所有用户），同时保留现有 URI 权限。新增状态 DTO/服务接口，未改现有鉴权策略。
- P2：prometheus 0.14 注册器（复用锁文件已有版本）、独立内部 listener、HTTP counter/histogram/in-flight、进程/pool 快照、notification_rule_fire 任务计数。任务标签使用 task，避免与 scrape job 冲突。未添加无可靠来源的队列深度。
- P3：独立 Compose、5 个固定版本/digest 镜像、可选 host/postgres/redis profiles、私有/loopback 访问、secret 文件、持久卷、资源限制、7 组看板、4 条 recording rules、11 条 Grafana 告警。
- P4：Grafana/Prometheus 两个 tools 页面，中英消息、38 条路由清单、TanStack Query 状态读取、刷新、目标表、原生管理入口。新前向迁移只登记菜单/权限，不自动给角色授权。
- P5：错误统计兼容 `error` 和 `failure`；成功率排除两者，不改历史数据，不改变其他统计定义。
- 操作说明：`deploy/observability/README.md`，覆盖两种部署拓扑、账号/secret、通知配置、持久化、升级/回退及未验收边界。

### 已验证

- `cargo check -p app --offline` 通过；未启动真实 backend（避免启动时自动迁移/worker）。
- Rust focused tests：HTTP 路由模板归一、200/401/403/404/500 恰好一次计数；无限流式 body 不等待；独立 registry/指标格式；URL 安全约束；operator allowlist 默认拒绝。
- Web typecheck、messages、38 条 routes、workspace boundaries、新增 feature ESLint 通过。route 检查原固定 36 调整为 38，缺失/重复/意外路由断言均保留。
- Playwright Chromium，`http://127.0.0.1:18606/signin` 中加载实际 feature 测试组件，Desktop Chrome 默认 1280×720：健康/刷新/安全外链、未配置、上游故障、前端无权限、服务端拒绝共 5 项通过。全部 API 使用真实加密响应格式的 mock；不是线上登录、角色授权或后端联调证据。
- Compose config 通过；固定 Prometheus 3.13.3 promtool config/rules 通过，recording rule 样例通过；7 看板 + 11 告警共 47 条查询表达式通过 PromQL 语法解析。
- 固定 Grafana 13.2.2 无网络/无公开端口/临时内存卷实例健康；实际 API 确认 7 个看板、11 条 file-provisioned 告警加载。无 Prometheus 上游，因此不是告警触发/通知链路证据。
- 临时无网络 PostgreSQL 18.6：使用仓库 menus/perms schema，执行新迁移两次，验证 2 菜单 + 1 权限且无重复。直接从 Rust repository 提取三段实际聚合 SQL，输入 success/failure/legacy error 与 25 小时旧数据，验证总数、错误数、成功数与 Top errors 正确。
- `git diff --check` 通过；受保护 ui/reui/tremor 目录无 diff；历史迁移未修改。隔离验证容器已停止，仅丢弃临时测试数据；没有操作真实数据库或业务容器。

### 限制、既有问题与剩余步骤

- P6 真实采集、业务→Prometheus→Grafana、数据库/Redis监控权限、通知发出/恢复/静默去重、持久卷重启恢复、实际性能对比、TLS/直接端口隔离尚未执行。不能宣布已上线或全链路完成。
- 等待用户确定部署主机/资源、浏览器访问域名、平台运维用户 ID、告警收件端；真实 secret 在部署主机受限文件准备，不写聊天/Git/VITE。已有异步问题已发出，不影响上述本地实现。
- Grafana 独立认证；原生 contact points/policies/silences 由运维配置并保存在 Grafana 卷，不预置虚假收件地址或把文件规则宣称 UI 可改。
- optional GPU/container privileged collector、高可用与日志/链路追踪仍不在默认范围。
- 当前 Node 为 26.0.0，仓库要求 24.14.0；上述 Web 检查在当前 Node 通过，指定版本的 CI/发布验收未运行。
- `cargo fmt --all -- --check` 发现既有文件格式差异，未批量改无关模块；本次新增 Rust 和 app 修改已定向格式化。前端已有 prettier Tailwind 配置指向不存在的 `frontend/app/globals.css`，本次使用 `--no-config --no-semi` 定向格式化新增文件，未改公共格式配置。
- Cargo 提示既有 neocrates 本地 patch 版本不匹配和 apalis-redis future-incompat；未升级依赖或改公共库。

下一步仅是已列明的环境接通与验收，不扩充新功能范围。获得具体环境后先核对目标、授权、网络和 secret，再进行独立监控部署、显式迁移/角色授权与 P6 真数据验证。

## 10. 权限层级修正（2026-09-16）

现状：新权限未设置 `parent_id`，因此落在根级；编码误用了菜单常见的双冒号。历史权限种子以 `SYSTEM:模块:操作` 为主，`SYSTEM:AWS:STS`、`SYSTEM:CAPTCHA:SLIDER` 通过模块父节点连接 SYSTEM。旧 MONITOR 存在不一致编码，本次不顺带修复。

用户明确要求直接修改 `20260916000000_seed_observability_tools.sql`，本轮不新增修正迁移；此授权仅限该文件。真实数据库是否执行过该文件未验证。已执行版本不能通过再次启动或修改 checksum 自动修复，本轮不操作真实库。

1. 修改指定种子：按全局 code 查询 SYSTEM，新增 `SYSTEM:OBSERVABILITY` 模块，再添加 `SYSTEM:OBSERVABILITY:READ` 叶子并设置两级 `parent_id`。保留 READ 的预留 ID、原 API action/method 和运维白名单，不自动授权角色；已有冲突/软删除记录不覆盖。
   - 验收：隔离 PostgreSQL 验证实际三级父子关系、重复执行无重复、租户同名节点不被误用、既有角色绑定保留、缺父级/冲突时原子失败。
2. 同步 Web exact-match 权限码、E2E fixture 和部署说明；菜单 code 与 API URL 不变。
   - 验收：针对实际 feature 的允许/拒绝场景；旧错误编码不得继续授权。
3. AGENTS 增加规则入口，在 backend SQLx 技能规则记录命名、父节点、作用域、角色绑定和缓存核查要求；同步 discovery 镜像。
   - 验收：技能元数据校验、引用存在、镜像一致、diff whitespace；不修改其他迁移及受保护 UI。

状态：本轮权限修正完成。采用 backend/frontend 技能；技能规则更新遵循 skill-creator 的最小改动原则。

验证结果：

- PostgreSQL 18.6 独立容器（无网络/无公开端口/tmpfs）：加载实际 menus/perms/role_perms schema，直接提取初始种子的 SYSTEM/TOOLS 行，执行修改后的文件。实际 JOIN 验证 `SYSTEM → SYSTEM:OBSERVABILITY → SYSTEM:OBSERVABILITY:READ`、模块 action/method 为 NULL、READ URI/POST 不变。
- 重复执行后逐行 JSON 快照一致：ID、status、菜单与已存在 role_perms 不变。租户同名权限未误用/修改；已有有效模块用自身 ID 复用。不自动写任何角色授权。
- 缺 SYSTEM/TOOLS、SYSTEM 软删除/错误父级、模块软删除/错误父级/错误 action、叶子冲突、ID 占用和之前错误种子残留共 10 个失败场景，均失败且全部表/绑定快照保持原状。
- Web typecheck、定向 ESLint 通过。复用已有 `http://127.0.0.1:8606/signin` 服务，Playwright Desktop Chrome（默认 1280×720），加载真实 feature，拦截全部 apiv1 请求：READ 允许且能刷新，无权限/仅模块/旧双冒号码不发状态请求，4/4 通过。不代表真实后端角色或在线迁移已验收。
- 技能元数据校验通过；source/discovery 两个修改文件逐字一致，新增引用存在，`git diff --check` 通过。未改其他迁移及受保护 UI。
- 指定迁移文件按用户本轮明确要求原地修改；旧版若已在真实库执行，仍需要单独兼容发布方案，不能绕过 checksum。未启动/重启 backend，未执行在线迁移、缓存删除或角色授权；现有 Web 服务保持运行。

## 11. 已执行迁移的 checksum 冲突修复（2026-09-16）

新证据：用户启动报 `VersionMismatch(20260916000000)`。只读查询配置指向的 `localhost:5432/stackloom`：该版本 success=true，SHA-384 与修正前原文完全一致，与修正后文件不同。旧 READ 仍位于根级，ID 为 650000000000000103，当前无角色绑定。第 10 节的原地改文件方案不适用于此已执行环境，本节取代该发布方式。

1. 精确恢复 `20260916000000_seed_observability_tools.sql` 到数据库已执行原文；验收：本地 SHA-384 与只读取得的数据库 checksum 完全相等，不改 `_sqlx_migrations`。
2. 新增 `20260916000100_fix_observability_permission_hierarchy.sql`，创建/复用 SYSTEM 下模块，原位修正 READ 的 code/parent_id/sort，保留 ID、状态、软删除状态、角色绑定和 API 契约。冲突不自动合并或覆盖。验收：旧数据升级、新装顺序、幂等、绑定保留、冲突原子回滚；不修改无关迁移或前端已修正代码。
3. 更新部署说明和记录。隔离数据库运行实际 SQLx 迁移器，确认原 checksum 可验证、新修正可执行，随后清理测试容器。真实库只读核对迁移状态；本轮不运行真实迁移、不启动 worker、不重启服务。

边界：恢复原文件解决历史校验和冲突；实际库权限树在下一次明确执行新迁移后更新。若已有角色缓存旧 code，应通过现有授权保存刷新缓存并重载 Web 权限上下文；不盲目清空 Redis。

状态：仓库修复与隔离验证完成，真实库新迁移待执行。沿用 `.agent/plan/`，因为 `.codex` 是既有普通文件。

验证记录：

- 原种子 SHA-384 为 `12a8e1c0b111ac68fe56f816eb6eb9f5252ff13a33ea30df5b0a6ba15ae5bcc66344688f2747a81a91fcd8a3ca01f2e3`，与配置业务库的已执行记录完全一致。
- 只读检查业务库 26 条迁移记录：没有失败记录，与本地同时存在的 23 个版本全部 checksum 匹配；3 个既有历史版本本地缺失，由原有 `ignore_missing(true)` 处理，本轮不清理记录。唯一待执行文件为 `20260916000100_fix_observability_permission_hierarchy.sql`；模块预留 ID 未占用。
- PostgreSQL 18.6 临时容器 + SQLx CLI 0.8.6，使用仓库真实完整迁移目录：先执行到旧版，再添加测试角色绑定/禁用状态并升级；树 JOIN、ID/状态/endpoint/绑定不变、旧 checksum 不变均通过。全新库完整安装同样通过，未自动授权。
- SQLx 重跑和修正 SQL 直接重跑均无变化。缺根、模块删除/错父级、叶子 URI 冲突、两个新旧叶子并存、叶子缺失均原子失败；禁用/软删除叶子保持生命周期，租户同名节点不修改。
- `cargo check -p app --offline`、`git diff --check` 通过。保留既有 neocrates patch 和 apalis-redis 警告，未改依赖。
- 测试容器已停止自动移除，仅丢弃临时测试数据。真实库仅只读连接，没有修改 `_sqlx_migrations`、执行新迁移、清 Redis、重启后端或触发 worker。

下一步：用户重新运行 `make server`，重新编译内嵌迁移并应用唯一待执行修正。上线运行成功尚未验证；若由代理代执行，应先取得当前在线迁移/启动授权并确认端口归属。

## 12. 三份迁移合并（2026-09-16）

用户明确要求合并 `20260810000000_seed_sign_keys.sql`、`20260916000000_seed_observability_tools.sql`、`20260916000100_fix_observability_permission_hierarchy.sql` 并测试。本节取代第 11 节的文件组织方式，仅限这三份迁移；不变更其他历史迁移。

决策：采用新版本 `20260916000200_seed_tools_and_observability.sql`，从活动目录移除上述三份。已执行记录原样保留，利用 app 两个 migrator 和 `make migrate-run` 原有的 ignore-missing 设置兼容被合并版本；新版本执行幂等注册/修正。不是修改既有版本内容后绕过 checksum，不改 `_sqlx_migrations`，不修改运行器策略。旧部署回滚必须使用完整旧迁移链，不能混用新旧文件。

1. 保存三份原文与 SHA-384 到 `.agent/backups/tools-migrations-before-merge.json`（恢复/测试资料，非活动迁移），只读检查配置库状态。在隔离 PostgreSQL 用原 SQLx 迁移链建立三种旧库：仅签名工具、含旧监控权限、已完成层级修正。
   - 验收：实际记录成功且 checksum 匹配；不读取/输出凭据，不执行真实库 mutation。
2. 合并到单一新版本。保持三菜单元数据与既有跳过策略；直接建立 SYSTEM 模块和标准 READ，新旧叶子兼容、原位修正、保留 ID/生命周期/角色绑定，冲突原子失败。
   - 验收：三种旧库逐一运行真实 SQLx 升级，全新库完整安装；旧迁移记录不变，三菜单/二权限无重复，既有业务行不变，无自动角色授权。
3. 覆盖重复 SQLx/原始 SQL 执行、租户同名节点、禁用/删除状态、冲突回滚；检查 app 内嵌迁移编译，更新 README 和本计划，清理任务容器。
   - 验收：实际数据库状态断言、`cargo check -p app --offline`、`git diff --check`；无线上迁移/服务重启。真实环境需要重编译后通过原迁移流程应用新版本。

状态：合并与测试完成，真实库新版本未执行；`.codex` 为普通文件，继续使用 `.agent/plan/`。

验证记录：

- 真实库只读核验：三份旧版本均 success=true，checksum 与合并前原文全部匹配；READ 已为标准编码且在模块下。未改写其记录或业务数据。
- 活动迁移目录只保留新文件 `20260916000200_seed_tools_and_observability.sql`；三份旧文件移除，完整原文和 SHA-384 存于 `.agent/backups/tools-migrations-before-merge.json`，逐份重算一致，可据此恢复原文。
- 临时 PostgreSQL 18.6 + SQLx CLI 0.8.6：三种旧库先由原完整链实际生成，再运行合并链（`--ignore-missing`）。逐行 JSONB 快照验证旧 `_sqlx_migrations`、所有既有菜单、无关权限、role_menus/role_perms 均不变；旧 READ 仅允许 code/parent_id/sort/updated_at 修正。
- 全新库完整安装通过，三个旧版本没有被重新登记。新旧链最终菜单/权限业务字段一致，签名工具全部元数据（含固定时间戳）一致，无自动角色授权。每种库的 SQLx 重跑和合并 SQL 原文重跑都完全无变更。
- 缺 TOOLS、缺 SYSTEM、模块软删除、模块错父级、模块错误 endpoint、READ 错误 endpoint、新旧 READ 并存、模块 ID 占用、READ ID 占用共 9 场景均原子失败，菜单/权限/绑定/迁移记录快照一致。
- 禁用/软删除菜单和 READ 不被恢复，定制菜单文案保留；同名租户节点不修改；非预留 ID 的既有模块/READ 复用原 ID 并保留角色绑定。
- `cargo check -p app --offline` 通过，app 编译依赖文件实际包含新合并 SQL；`git diff --check` 通过。只有既有 neocrates patch/apalis-redis 警告，没有变更依赖、鉴权运行器、业务模块或受保护 UI。

交付边界：测试容器清理后不保留测试数据库；原文备份保留。真实库迁移、backend 启动/重启均未执行。下一次 `make server` 会重新编译并自动应用新版本；也可在授权环境中显式 `make migrate-run MIGRATE_TARGET=base`。旧记录必须保留，不需要改 checksum 或清库。

## 13. 移除观测访问用户白名单：最小修复方案（2026-09-17）

状态：限定代码修改、本地隔离验证及目标域名 403 修复验收完成，见 13.8。Grafana/Prometheus 服务接入未执行。此节取代此前要求 `operator_user_ids` 的设计，前文实施记录保留为历史，不代表当前目标。

### 13.1 目标与已核实证据

目标：已登录且通过现有角色接口权限校验的用户，可以读取 `/apiv1/sys/observability/status`，不再额外要求配置用户 ID。没有会话或没有对应权限的请求仍由现有中间件拒绝。角色名称为“超级管理员”本身不构成新的绕过规则。

已核实的当前链路：

- Web `frontend/apps/web/src/features/observability/model/use-observability.ts` 精确匹配 `SYSTEM:OBSERVABILITY:READ`，控制状态查询；本轮不修改。
- `backend/crates/api-http/src/system/mod.rs` 将 `/observability` 放在现有 `session_interceptor` 保护下，非公开路由。
- `backend/crates/api-http/src/auth/session_interceptor.rs` 将客户端会话命名空间交给现有 neocrates 拦截器。当前锁定依赖的后端权限判断读取角色缓存中的 API action/URI，不是直接比较前端 permission code；本轮保留其算法和契约。
- `backend/crates/api-http/src/system/observability/handlers.rs` 在上述校验之后，再用 `observability.allows(auth.uid)` 检查用户白名单，失败返回 `AppError::Forbidden`。
- `backend/crates/common/src/config/observability.rs` 的 `operator_user_ids` 默认空，`allows` 要求 uid 为正且在列表内。缺配置时，即使中间件已通过，也会被此额外条件拒绝。
- 现有 READ 权限映射 `/sys/observability/status`，父子层级和迁移无须变化；角色权限保存流程会刷新 code/action 两种缓存。不能以删除白名单为由改缓存结构或添加每请求查库。

证据边界：确认了代码内的确定性拒绝条件，不等于已取得远端这一次 403 的实际返回层级。远端仍可能有角色 URI 缓存、旧部署或网关拒绝；本轮不把这些未验证因素当作扩大改动的理由。

### 13.2 精确改动清单

| 文件 | 拟改动 | 必须保持 |
| --- | --- | --- |
| `backend/crates/api-http/src/system/observability/handlers.rs` | 删除 `allows(auth.uid)` 拒绝分支及因此无用的 `AppError` 导入；保留 `Extension<AuthModel>`，按项目同类 handler 使用 `_auth_user` | 路由、会话提取、既有中间件、service 调用、DTO/响应格式不变；不改成公开接口 |
| `backend/crates/common/src/config/observability.rs` | 删除 `operator_user_ids`、`allows()` 和描述用户身份配置的注释；按已变更需求调整该文件的旧白名单测试 | `metrics_bind`、grafana/prometheus 地址配置、默认不启用指标监听及端点类型不变 |
| `deploy/observability/backend-config.example.yml` | 删除示例中的 `operator_user_ids` 一项 | 所有监听地址、端点参数和网络安全说明不变 |
| `deploy/observability/README.md` | 仅修正白名单授权/撤权说明与要求填写用户 ID 的步骤；说明授权走现有 RBAC | Grafana 独立登录、Prometheus 网络隔离、部署方式、看板告警、迁移操作说明不变 |
| 观测模块内的 Rust 测试（优先同文件 `#[cfg(test)]`，确需独立文件只限该模块） | 针对删白名单后的允许/拒绝契约补充聚焦验证 | 复用现有 cargo test、Axum、内存 TokenStore；不新建通用测试框架，不为测试重构共享状态 |

只允许上述业务改动及本计划的结果更新。发现其他必改消费者，应先报告具体调用关系和原因，不静默扩大文件范围。

### 13.3 明确不做

- 不在 `backend/config.yml`、`backend/config.yml.prod`、环境变量、数据库或前端另建用户白名单；不增加开关、硬编码管理员 ID/角色名、超级管理员免检分支或新权限模型。
- 不修改 `system/mod.rs` 的鉴权挂载、`ignore_urls`、`pms_ignore_urls`、全局认证开关、neocrates 中间件或 URI 匹配算法；不以关闭鉴权消除 403。
- 不改角色/权限 CRUD、租户/平台管理体系、角色分配策略、Redis key、缓存刷新逻辑或 token 结构；不清 Redis、不自动补授权。
- 不改前端页面、H5、路由、permission code、API URL、响应 DTO、查询轮询、UI 组件或 packages。
- 不改 Grafana/Prometheus 客户端、超时、采集器、指标端口、Compose、网关、TLS、独立产品登录方式。
- 不改任何迁移、checksum、权限 ID、parent_id、数据库结构/索引/约束或现存数据；不重复合并迁移。
- 合并迁移中仍有旧白名单说明文字：保留历史 SQL 字节，防止再次产生 VersionMismatch。本轮 README 注明该要求已废弃；不为清理历史描述额外新增迁移或写数据库。
- 本方案不授权启动/重启、发布或在线数据库/角色变更。未获对应运行授权时，只交付局部代码与隔离验证，不声称远端 403 已消失。

### 13.4 授权边界与已发现风险

移除白名单是明确的授权策略变化：过去“角色接口授权 + 用户白名单”同时满足，之后只要求现有登录态和角色接口授权。任何按现有体系获得该接口权限的角色用户都会具有观测访问权；不会暗中保留只针对某些用户名、角色名或租户 ID 的第二道限制。

只读跟踪发现：`base/roles/handlers.rs::assign_perms` 未使用提取的 AuthModel 做归属校验；`AssignRolePermsCmd::validate` 当前直接返回成功；service 将 role_id/perm_ids 交给 repository 替换绑定。所查链路未体现平台权限不可由普通租户授予的专门限制。它证明了代码边界缺口，不证明线上所有租户都拥有调用角色分配接口的权限。

本轮不扩成全局 RBAC 修复，也不宣称移除白名单同时解决了租户自授权风险。部署前需只读核实角色权限分配入口的实际授予范围：若普通租户能自行授予该全局监控权限，则暂停上线，报告具体可达链路并另行申请最小范围修复；不自行重构、不加新白名单，也不向真实租户授予权限来做探测。

### 13.5 实施顺序和针对性验收

1. **删除局部重复授权与配置字段。** 只按 13.2 清单编辑，保留 `Extension<AuthModel>` 和原路由挂载。配置中无 observability 段或仅有运行参数时仍能正常反序列化；如旧部署遗留 `operator_user_ids`，沿用现有 serde 未知字段规则，不新增兼容字段，验证其不再影响授权。
2. **对齐局部说明和测试。** 修改旧白名单测试是用户明确变更授权需求，不删除或弱化会话/角色拒绝测试。文档不再要求填写用户 ID；历史迁移/备份/旧计划中的旧文字不做全局替换。
3. **验证以下契约。** 优先用已有 Rust HTTP/中间件测试能力和受控状态服务，不要求真实 Grafana/Prometheus；至少验证真实会话/权限拦截器，不能仅手工塞入 AuthModel 就宣称鉴权通过。

| 场景 | 预期 |
| --- | --- |
| 有效会话 + 对应接口角色授权 + 无用户白名单字段 | 通过授权，返回现有 status 响应；以两个不同正数 UID 验证不存在残留用户 ID 特判 |
| 有效会话但无该接口权限 | 403，状态服务不被调用 |
| 只有模块/菜单权限，无 READ 对应 action | 403，前端是否隐藏不能作为后端证据 |
| 无会话或过期会话 | 保留现有认证失败语义，不进入状态服务 |
| 有权限，但 Grafana/Prometheus 未配置 | 返回现有未配置状态，不因缺部署地址变成授权 403 |
| 替换测试角色缓存移除该 URI，使用同一测试会话再请求 | 拒绝，证明授权仍受现有角色缓存控制；不清真实 Redis |
| 保留的运行配置字段 | 默认值和地址反序列化行为不变；不引入额外 SQL/I/O |

执行阶段最小检查：从 `backend/` 运行 `cargo test -p common observability`、`cargo test -p api-http observability`（测试命名保持可按此筛选）、`cargo check -p app --offline`；审查 diff 并运行 `git diff --check`。测试使用现有依赖，不运行全工作区测试、全站浏览器回归、压力测试或监控部署验收。若具体测试需要改变共享业务架构/依赖才能构造，先报告，不以测试为由扩大范围。

4. **远端确认单列。** 在明确获准且确认运行环境后，复用用户现有账号/已分配权限请求目标接口，核验该部署版本、实际响应及必要日志；不索要或输出 token，不提交新角色授权。若仍为 403，区分中间件/缓存/网关拒绝，报告证据，不继续删其他安全检查。没有运行条件则明确标记远端未验证，不混同于局部测试通过。

### 13.6 完成与停止条件

- 代码完成：运行时不再存在 `operator_user_ids` 或 `allows` 授权依赖，观测 API 仍被现有会话和角色权限拦截器保护；其余功能与配置语义不变。
- 验证完成：上述允许/拒绝和配置用例通过，影响文件严格在清单内，无数据库和迁移变更；未运行的远端验收独立列明。
- 发布条件：目标部署的角色分配范围符合可信授权前提；遇可达的租户自授权风险暂停发布并报告，不自行扩修。
- 本轮停止点：完成限定文件修改及隔离验证后交付；不执行服务操作或线上写入，不持续追加修复范围。

### 13.7 执行结果（2026-09-17）

- 已删除 handler 的用户白名单拒绝分支、配置字段与 `allows()`；保留 `Extension<AuthModel>`、原 service/DTO 与原鉴权路由。示例与 README 已同步，不再要求配置授权用户 ID。
- `cargo test -p common observability --offline`：3/3 通过，覆盖默认禁用、运行地址解析、遗留未知白名单字段忽略。
- `cargo test -p api-http observability --offline`：1/1 通过，覆盖两个 UID 的有效会话授权、无 URI/仅模块菜单权限拒绝、缺失/未知/过期会话拒绝、角色缓存撤权、未配置监控端点的原响应。拒绝场景均未调用状态服务。
- 测试边界：使用当前锁定 neocrates 的真实会话/URI 权限拦截器、内存 TokenStore、真实 MonitoringClient 和 StatusResp；测试路由使用局部探针 handler，不覆盖项目客户端命名空间包装器或完整 SysHttpState/生产 handler HTTP 装配。没有为夹具改共享状态、引入依赖或连接数据库/Redis/监控上游。首次测试的 tokio 导入及代理 IP 头夹具缺失已修正，最终测试通过。
- `cargo check -p app --offline`、两个变更 Rust 文件的 `rustfmt --check --edition 2024`、`git diff --check` 均通过。既有 neocrates patch 未使用和 apalis-redis future-incompatibility 警告保留，未改依赖。
- 差异审查仅含 13.2 四个约定文件（测试内嵌 handler/config）及本计划。未改应用 config、前端、迁移、角色权限链路或真实数据；未重启、部署、提交。
- 远端未验证：不能据本地验证宣称目标域名 403 已消失。后续仅剩获准后的运行验收：先核实真实角色分配范围满足 13.4，再部署/重启目标后端并请求状态接口；普通租户可自授予全局权限时暂停发布，不扩修。

### 13.8 运行验收续行（2026-09-17）

用户要求继续。本轮先只读核实当前进程、域名代理、实际数据目标、角色分配范围和迁移状态；仅当目标明确、没有待审查迁移或可达租户自授权风险时更新当前后端并复验观测接口。复用现有会话或既有测试账号，不改权限、不写业务数据、不改网关。遇发布前置风险即停止服务变更，报告具体证据与最小下一步；不扩展为全局 RBAC 修复。

验收结果：

- 运行目标：旧 PID 1932896 的 cwd/exe 属于本仓库 backend，监听 6620；实际加载 `backend/config.yml`，无 ENV 覆盖，base 数据库为本机 `stackloom`。既有 OpenResty 5230 代理的后端目标为 `host.docker.internal:6620`。
- 只读数据库核查：READ 权限启用、未删除，action 为 `/sys/observability/status`，SUPERADMIN 已获绑定。角色分配入口当前授予 SUPERADMIN/DEV/TEST/OPS 系统角色，后三者活跃成员为 0；有该入口的活跃账号共 2 个，均绑定 SUPERADMIN。未发现活跃普通角色获该入口。Redis 定向 GET 角色 URI 缓存与之相符；未清理、伪造会话或修改缓存。该证据仅说明当前授予状态，不替代未来角色分配治理或消除 13.4 代码边界风险。
- 当前 base/web 两套共 22 个 SQL 文件均在真实库成功记录中，SHA-384 全部匹配，无待执行迁移；原有已移除版本记录保留。只读事务检查，不修 checksum、不执行新迁移。
- 先在目标域名用既有管理员账号复现观测 POST 403（浏览器 reqid 923），同页 profile/header_context 等请求 200。`cargo build -p monolith --offline` 通过后，仅向已确认旧 PID 发送 SIGTERM，再运行 `make server`；新 PID 2029317 监听 6620，`/ping` 返回 200。没有修改应用配置、网关或部署监控容器。
- 重启窗口触发一次 refresh_token 502，浏览器回登录页；服务恢复后重新通过正常登录/组织选择流程验收，因此不是同一旧会话复验。未改会话逻辑。启动和登录按原路径初始化缓存、更新登录记录及产生日志；未执行人工业务数据或权限变更。
- 实际浏览器验收：viewport 1489×1495；`https://stackloom.digidoug.tech/tools/grafana` 的状态 POST 返回 200（reqid 1841），页面由读取失败变为“未配置”；`https://stackloom.digidoug.tech/tools/prometheus` 的状态 POST 返回 200（reqid 2287），显示“未配置”和无法获取采集目标。后一页面 console error 为 0。当前配置无 observability 段，此状态符合原有未配置响应契约，不是授权失败。
- 反向验收：向本机完整生产路由 POST `/sys/observability/status`，携带正常客户端标识但不带会话，返回 401。真实无权限账号、真实缓存撤权未操作；这些拒绝场景仍仅由 13.7 隔离测试覆盖。
- 本次仅更新计划证据，未追加业务代码范围；`git diff --check` 通过。403 修复到此收尾，后端保持运行。监控服务部署、采集目标连通及告警投递不属于此次修复，未执行、不宣称完成。
