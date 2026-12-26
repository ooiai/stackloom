# StackLoom 接入 Meridian

## 三种开发方式

| 方式 | 启动与适用范围 |
| --- | --- |
| 文件模式 | 未绑定的工作目录沿用 neocrates 加载器。显式设置 `STACKLOOM_CONFIG_SOURCE=file` 可选择文件模式，无需中心 |
| 本地中心 | 在独立 Meridian 仓库按 README 初始化、启动管理和机器 API。使用下文的一次性导入和本机档案。不依赖外网配置中心 |
| 共享中心 | 受信部署端为开发者签发独立的非生产集群档案和凭据，确认其中的本机路径、端口、机器 HTTPS 入口、授权范围。开发机不需要中心数据库、根密钥或整份 YAML |

启动会执行数据库迁移、Worker 和定时任务。先核对所有下游资源。团队共享配置会影响同集群其他开发者，个人测试优先使用隔离环境。正式环境与测试环境分开部署。热更新只影响后续邮件，已经开始的发送仍使用之前的快照。

当 v2 契约与启动时相同时，按本构建的字段清单对照已校验的启动快照。除邮件标题前缀和发件人显示名外，其余已知字段全部相同时，只校验这两个邮件字段。其他情况仍执行完整配置校验，并与启动快照比较。有重启项变更时，整版等待重启，邮件字段也不提前生效。否则只在 `messaging.from_name` 或 `messaging.subject_prefix` 与当前生效值不同时更新邮件快照。重复值和本构建未消费的动态字段只确认版本。回滚和清空字段遵循相同规则。

## 绑定名称与 ID

`backend/.meridian/local-1.json` 中的部署、四级作用域 ID 和实例标识决定绑定。集群 ID 对应一套配置和发布历史，实例标识在集群内区分副本。改目录名或环境变量 `MERIDIAN_PROJECT` 不会切换已有绑定。

同目录的 `local-1.identity` 保存签发时的项目、环境、应用和集群代码。启动时核对部署、四级 ID 和实例后才记录名称。文件缺失、格式无效或不匹配时，静态档案仍按原 ID 加载。旧档案可在已配置运维环境的 Meridian 仓库执行 `python3 deploy/binding_identity.py --login developer /绝对路径/backend/.meridian/local-1.json` 补齐名称。无需重新导入、发布或签发凭据。

## 本机开发配置首次迁移

Meridian 已按 README 初始化。默认查找相邻的 Meridian 仓库，其他位置通过 `MERIDIAN_HOME` 指定可信仓库的绝对路径。仅导入受信开发机配置。先确认数据库、Redis、Apalis、云存储和通知凭据都属于开发环境。禁止把生产配置导入本地中心。首次绑定需要 Meridian 运维权限，业务实例日常运行不需要。

1. 在 Meridian 根目录执行 `make docker`，已启动时复用。修改控制台或服务代码后执行 `make docker`。首次绑定还需要在该目录执行 `cargo build --locked` 构建本机 CLI。不要重复运行初始化脚本。
2. 在项目根目录执行一次 `make meridian-bind`。入口要求 `backend/config.yml` 开启开发调试，数据库、Redis 和 Apalis 连接均在回环地址。它通过 Meridian 的 `.lab/env` 和 `deploy/bind.py` 建立 `<项目代码> / development / monolith / default`。项目代码默认取项目根目录名，也可在首次绑定时设置 `MERIDIAN_PROJECT`。脚本保留原监听地址与端口。临时导入包仅供本次操作使用。命令用机器身份读回全部配置集，比对实例参数、资源摘要、契约和作用域，不输出配置值。
3. 核对验证成功后，将原 YAML 转入受限备份目录，文件权限 0600。停止旧服务，再在 StackLoom 根目录执行 `make server` 或进入 `backend/` 执行 `cargo run --locked -p monolith`。不要同时启动两个相同身份的进程。导入命令本身不会停止旧服务或移动原文件。若导入中断，先核对控制台项目和已签发的身份，避免重复创建。
4. 检查 `curl -fsS http://127.0.0.1:6620/ready`，在 [Meridian 控制台](http://meridian.localhost:8608) 选择目标集群的“运行实例”。确认 `local-1` 状态为 `active`，`observed` 和 `applied` 均等于发布版本。快速重启时旧心跳可能在 30 秒内显示身份冲突，90 秒内过期。持续冲突需排查重复使用身份的进程。

## Docker 生产部署与自动注册

生产容器显式使用 Meridian。开发机的 `make server`、`backend/.meridian/` 和文件模式保持原样。不要复制开发档案、凭据或状态目录到生产，也不要在生产执行 `make meridian-bind`。

### 首次部署

1. 在生产 Meridian 准备已发布的 v2 集群，核对部署标识、项目、环境、应用、集群及生产资源。首次发布由受信运维端完成。业务 HTTP 在容器内监听 `0.0.0.0:6620`，数据库、会话 Redis、Apalis 队列和机器 HTTPS 入口均须从容器可达。网关需允许机器 API，包括 `POST /internal/v1/config/enroll` 和长轮询。
2. 在「接入凭据 → 自动注册」填写机器 HTTPS 源地址，下载 `meridian.json`，按新增副本数签发短期 `meridian.secret`。下例使用单副本。由部署系统将两个文件放到受保护的主机目录，目录默认是 `/opt/stackloom/meridian`。更改路径时向每次 Make 调用传递相同的绝对路径 `STACKLOOM_MERIDIAN_DIR`。
3. 宿主机提前创建 `instance-state/`。默认镜像进程为 UID/GID `10001:10001`，需能读取两个文件并独占读写该目录。以下命令在仓库根目录执行，假设下载文件已置于受保护的 `$HOME/secure`。使用现有镜像时跳过构建。

```sh
export STACKLOOM_MERIDIAN_DIR=/opt/stackloom/meridian
sudo install -d -m 0711 "$STACKLOOM_MERIDIAN_DIR"
sudo install -d -m 0700 -o 10001 -g 10001 "$STACKLOOM_MERIDIAN_DIR/instance-state"
sudo install -m 0600 -o 10001 -g 10001 "$HOME/secure/meridian.json" "$HOME/secure/meridian.secret" "$STACKLOOM_MERIDIAN_DIR/"
make docker-build-backend
make docker-up-backend
```

`make docker-up` 也使用同一后端入口。Make 在宿主机检测到令牌文件时叠加 `backend/compose.enroll.yml`。直接运行 Compose 时首次需同时指定 `-f backend/compose.yml -f backend/compose.enroll.yml`。挂载源不存在时不会自动创建。容器不会回退到 YAML。

| 宿主机目录中的路径 | 容器路径 | 用途 |
| --- | --- | --- |
| `meridian.json` | `/run/meridian/profile.json` | 只读，指定机器入口、部署和集群作用域 |
| `meridian.secret` | `/run/secrets/meridian.secret` | 只读短期令牌，仅首次注册需要 |
| `instance-state/` | `/var/lib/meridian` | 独立持久化实例身份、凭据和绑定锚点，权限 0700 |

### 验收与重启

在后端启动日志中查找 `Connected to Meridian and validated initial configuration`。核对机器入口、部署、项目、环境、应用、集群的名称与 ID，以及 SDK 分配的实例名。名称来自控制台下载时的 `meridian.json`，仅用于显示。旧档案没有名称或名称对应的部署、ID 不一致时，只记录对应 ID。需要刷新名称时，重新下载同一集群的 JSON，保留自定义路径、CA、覆盖项和原状态目录，重建容器即可，无需重新签发令牌。

默认仅发布宿主机回环地址。网关转发到该地址，若本机 6620 已占用，先设置 `STACKLOOM_BACKEND_PORT` 选择空闲端口。Make 最多等待 150 秒确认健康，超时后应检查容器状态和日志。

```sh
curl -fsS "http://127.0.0.1:${STACKLOOM_BACKEND_PORT:-6620}/ready"
curl -fsS "http://127.0.0.1:${STACKLOOM_BACKEND_PORT:-6620}/ready/config-watch"
```

确认「运行实例」中自动生成的实例为 `active`，已观测和已应用版本与目标发布一致。记录实例名，撤销令牌剩余名额，从部署目录移走短期令牌并再次执行 `make docker-up-backend`。容器重建后应复用原实例名，两个探针仍返回 200。重建后旧心跳可能在 30 秒内短暂显示身份冲突。

后续更新保留档案和状态目录。每个副本使用独立状态目录，禁止克隆或共享。实例凭据过期或撤销后不会自动重新注册，按需在控制台开启自动续期。若集群、部署或机器入口与持久化身份不一致，先核对目标及原档案，不要清空状态目录重试。

## 日常启动与凭据

- 未指定来源时，SDK 自动识别本机 `.meridian/local-1.json` 或容器 `/run/meridian/profile.json`。两个目录都存在时须显式选择档案。两个目录都不存在时使用文件模式。档案缺失、凭据无效或冷启动拉取失败都会退出。绑定后无需重复导入。显式部署时同时传入 `STACKLOOM_CONFIG_SOURCE=meridian` 和 `STACKLOOM_CLIENT_BOOTSTRAP=/绝对路径/实例.json`。
- 本机首次凭据有效期 720 小时。到期前从控制台“接入凭据”检查时间，点击“自动轮换”。monolith 在下一次心跳接收任务，生成新密钥，验证读取后更新凭据文件和公开 ID。中心确认新凭据心跳后撤销旧凭据。要求实例在线、身份唯一，Unix 运行账号可写私有凭据目录和 0600 的凭据文件。旧版 SDK 或只读挂载请先升级或按 Meridian 的 `docs/operations.md` 手动轮换。过期后用 `credential issue` 重新签发。不要把机器凭据、根密钥或口令放进 Git、镜像、日志或前端环境变量。
- `.meridian/template.json` 仅保存部署参数与资源摘要。新增副本使用 Meridian 的 `deploy/bind.py`，传入该模板、单独目录、`--existing <集群ID>`、`--instance extra`、`--port 6623` 和 `--login developer`。不要复制已有凭据。新增本机副本默认监听回环地址，`--preserve-server` 只用于单机原端口交接。
- 回退时先停止受管实例，确认备份仍适用于当前数据库和队列，恢复 `backend/config.yml` 后在 `backend/` 执行 `STACKLOOM_CONFIG_SOURCE=file cargo run --locked -p monolith`。显式回退不会自动改写中心发布记录。
- 如需预签发独立档案，仍可按 Meridian 运维手册使用 `deploy/compose_slots.py` 生成专用 Compose。本机绑定目录已从 Git 和 Docker 上下文排除。

## 配置归属与发布

[EnvConfig](crates/common/src/config/env_config.rs) 和嵌套结构体派生 v2 字段规则，monolith 随导入包提供。控制台的“运行配置”支持 16 个业务组。内部 binding.anchor 只用于校验绑定，不允许控制台修改。原始配置、导入包和机器快照均含敏感数据，禁止提交。

| 原配置 | 控制台 | 生效方式 |
| --- | --- | --- |
| base-database、pg-database | url、max_size。授权平台管理员在当前配置表单中可查看和编辑完整 URL（含密码） | 连接切换需协调，池大小需重启。SQLx 业务池、迁移及日志清理用 base-database。pg-database 仅保留兼容配置 |
| redis、apalis | 授权平台管理员在当前配置表单中可查看和编辑完整 URL（含密码） | 连接切换需协调，并发需重启 |
| aws-cos | 阿里云、RustFS、MinIO 的供应商、桶、域名、区域和凭据 | 协调切换。先核对实际存储权限和已有对象 |
| email、sms | email、sms 以及 messaging 中的 from_name、subject_prefix | 两个邮件字段热更新，短信签名与模板重启，其他字段协调切换 |
| auth、captcha-slider、oauth-providers、auth-clients、ignore-urls、pms-ignore-urls | 前三个同名，后三个在 access。列表每行一个值。认证密钥按 client_id 保留，新增或改名需提供新密钥 | 协调切换，核对 Web、H5 的来源、会话及授权 |
| server、rust-log、cluster_monitor、observability | cluster-monitor 对应 cluster_monitor，其他同名。监控地址使用服务名与双下划线区分子项 | 日志、监听、节点和指标端口重启。前缀、调试和监控上游协调切换 |

使用具备 read、publish、import 的集群身份预览、发布受管字段，activate 用于协调切换，rollback 用于恢复同契约历史。只写项留空保留，显式清空可选字段用“设为空值”。Redis 和 Apalis 变更仍输入完整 URL。先核对目标可达性和权限，排空旧服务与 Worker，再激活候选并重启。中心不会自动搬迁业务数据、队列或文件。确认所有实例 active 且 observed、applied 均等于发布版本。若跳过重启，后续热更新仍会检测整份差异。

本机保留原端口绑定时使用中心提供的 host 和 port。显式指定槽位时，实例 overrides 可覆盖监听地址、端口、监控实例标识和指标端口。旧档案 deployment 继续供 v1 和签发模板使用。v1 验证旧资源摘要，v2 验证 SDK 作用域、受信契约和初始绑定锚点，允许同集群经授权的资源变更。锚点不证明新资源的实际归属，仍需隔离下游账号和网络。

已有 v1 只能由受信部署端升级。用新版 `monolith meridian-upgrade <profile> <新建私有文件>` 读取当前发布和实例参数，完成还原比对。通过 Meridian 运维 CLI 登记同一集群的 v2 schema，向兼容实例下发含两版 supported 和显式 overrides 的档案，登记 inventory 并检查在线报告。以导出包 base 为预期发布 ID，预览并发布 sets，排空后激活。读回核对完毕及时清理临时文件。生产构建清单须保持有效。

- `GET /ping` 只探测 HTTP。`GET /ready` 检查业务 SQL 池、会话 Redis 和通知 Worker 任务是否存活。中心失联时继续使用已验证内存配置。冷启动 30 秒预算内取不到有效配置即退出，不自动回退。检查控制台实际生效版本和业务调用，不能只看就绪接口。
- Meridian 模式单独提供 `GET /ready/config-watch`。首次成功心跳后，监听任务存活、配置已应用且同步健康时返回 200。任务退出、项目冻结、校验失败、待重启或应用失败时返回 503。同步与上报分别跟踪，连续两次失败、同步成功距今达到 45 秒或心跳成功距今达到 30 秒也会导致 503。探针只读本地状态，不请求配置中心。该接口用于告警，不用作进程存活探针。项目冻结期间有效机器凭据收到 HTTP 423，运行中的实例保留上次配置并重试，解冻后自动拉取。凭据失效或被撤销时监听会退出，业务就绪检查保持独立。

## 新增配置字段

以可选的探测消息为例。在 `ServerConfig` 增加 `pub ping_message: Option<String>,`，业务在请求时读取最新值。

```rust
use common::config::env_config::LiveConfig;
use neocrates::axum::Extension;

async fn example(Extension(live): Extension<LiveConfig>) -> String {
    live.borrow().server.ping_message.clone().unwrap_or_else(|| "ok".into())
}
```

1. 普通字符串、整数和布尔字段默认可编辑、热更新。新字段用 `Option<T>` 或 `#[serde(default)]` 兼容缺少该字段的旧配置。显式策略沿用原规则，允许缺失需标记 `optional`。只在启动时读取的参数用 `restart`，需要协调切换的用 `managed`，敏感值用 `secret`。
2. 在 backend 目录运行 `cargo test --locked -p monolith`，部署能读取该字段的新程序。新集群导入时自动生成规则。已有集群在控制台「配置管理」新增字段，配置集填 `server`，字段名填 `ping_message`，选字符串、热更新、可选、允许空值，预览后发布。受管或敏感字段仍通过受信结构升级。
3. 验证业务响应、清空、回滚和 `/ready/config-watch`。业务代码应在每次使用时从 `LiveConfig` 取值。启动时取得的 `Arc<EnvConfig>` 保持原值。旧程序会忽略未消费字段。

### 声明与回调

普通字段只需在对应配置结构体声明，业务代码按需读取。无需修改 `bin/monolith/src/meridian/`。SDK 通过 `application!(EnvConfig, EnvConfig::validate)` 为启动、YAML 导入和旧档案升级生成同一套处理逻辑。跨字段业务校验放在 `EnvConfig::validate`。认证客户端的公开列、私密列及标识由 `AuthClientConfig` 声明。敏感字段默认用 `#[meridian(secret)]`，仅明确允许管理员查看的字段使用 `#[meridian(secret, revealable)]`。记录组只有在所有私密列都显式允许时才生成可查看规则。

`deployment` 标记部署参数。实例档案只可覆盖标记为 `overridable` 或 `instance_id` 的字段，后者还会在自动注册时使用实例标识。历史资源摘要的顺序、分组、扁平字段和短信别名由 `v1_hash`、`v1_group`、`v1_flat`、`v1_key` 保留。新增普通字段无需这些标记。

数据库的当前字段由 `DatabaseConfig` 定义。`legacy = super::database::DatabaseFields` 仅用于识别旧输入，保留原部署绑定。连接转换由该类型的反序列化实现负责。对象存储通过 `target` 自动转换，`skip_target` 标记只供应用自身使用的字段。

立刻生效的字段通过 `watch.spawn_config` 接收校验后的完整快照。邮件用 `hot_type` 与 `target` 生成转换，只有对应字段变化才通知邮件服务。一次发布包含需要重启的变更时，整批等待重启。

## Rust SDK 版本

StackLoom 锁定 crates.io 上的 `meridian-config-client`、`meridian-config-protocol` 和 `meridian-config-client-derive` 0.1.15。SDK 负责档案加载、字段映射、规则校验和变更监听。支持集群令牌自动注册。本地和 Docker 构建均无需 Meridian 源码。长轮询在配置变更时直接接收完整快照，连接旧服务端时按版本通知单独拉取。凭据轮换导致旧长轮询被拒绝时，SDK 通过机器接口 `/internal/v1/config/version` 立即核对版本。首次心跳和状态变更立即上报，周期心跳随机间隔 9～11 秒。工作区别名为 `meridian-client`。先升级配置中心，再滚动更新 monolith。已运行的旧进程须切换到新构建后才能接受自动轮换。

升级时先确认三个目标版本已发布，在 `backend/` 修改工作区版本约束，执行 `cargo update -p meridian-config-client --precise <版本>`。检查 `Cargo.lock` 中三个包的 registry 来源、版本和校验和。运行 `cargo tree --locked -p monolith -i meridian-config-protocol`、`cargo test --locked -p monolith` 和 `cargo build --locked -p monolith`。用隔离档案验证启动、热更新和邮件行为。回退时同时恢复工作区版本和锁文件。SDK 版本与业务配置契约、配置发布序号分别管理。

## Web 和 H5

在 frontend 目录各开一个终端，选用下列命令。默认不设置本地开关时保留原有远程开发配置。切换目标需重启 Vite。代理仅在本机模式补齐转发 IP 并去掉一层 /apiv1，不修改生产网关。需要其他本机端口时同时设置 `STACKLOOM_LOCAL_PORT`。

```sh
STACKLOOM_LOCAL_API=1 VITE_STACKLOOM_BASE_URL='' pnpm --filter @ooiai/stackloom-web dev
STACKLOOM_LOCAL_API=1 VITE_STACKLOOM_BASE_URL='' pnpm --filter @ooiai/stackloom-h5 dev
```

Web 8606、H5 8607、Meridian Console 使用独立主机 meridian.localhost:8608。不要在 VITE 变量或业务 Web/H5 中放机器凭据。生产管理端使用独立 HTTPS 主机。

## PostgreSQL 连接配置

`base-database` 和 `pg-database` 都使用 `url` 和 `max_size`。URL 按 PostgreSQL 连接串填写，用户名和密码中的保留字符需百分号编码。直接提供的 URL 原样保留，包括 SSL 等查询参数。文件模式和机器快照仍兼容旧分字段输入，同一组不能混用两种格式。新导入和 v1 升级统一输出完整 URL。

**连接串含密码。** PostgreSQL 使用 `postgres_plaintext`，Redis 和 Apalis 使用 `redis_plaintext`。平台管理员还需目标集群的 read、import、publish 权限，才能在当前配置表单直接查看完整 URL。不要在共享屏幕、截图或日志中暴露连接串。配置源码、普通导出、预览响应和历史对比不返回完整 URL。

受权管理员可在当前配置中逐项查看和编辑 aws-cos、email、oauth-providers、sms 中已声明的密钥，以及 access.auth-clients 每条记录的三个私有字段。默认遮挡，点击眼睛按当前版本和 client_id 读取，隐藏后清除读取的原值。仅查看不会提交变更。

已有分字段集群切换时从当前机器快照合成连接串，核对解码后的用户名、密码、主机、端口、数据库名和池大小。仅替换这两个数据库组的连接字段，保留 binding.anchor 和其他配置。按 Meridian 运维手册“v2 受保护字段拆分与合并”完成预览、发布、排空和激活。重启后核对 observed 和 applied。不要用旧 YAML 覆盖当前发布。
