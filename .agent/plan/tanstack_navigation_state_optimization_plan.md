# StackLoom TanStack 导航与状态全局优化方案

> 后续执行以 [统一收尾计划](tanstack_final_acceptance_plan.md) 为唯一入口。本文件保留原范围和历史证据，以下旧状态不代表当前运行状态。

日期：2026-09-13。状态：用户已批准实施；主要代码已落地，本地/模拟验证通过，真实账号验收被远端验证码 API 的 HTTP 502 阻塞。详见第 10 节；不代表已部署或全链路验收完成。

## 1. 目标、解释与范围

用户目标：消除切页像整页重载的问题，让 TanStack 已负责的路由、URL、服务端状态和加载生命周期完整接管对应行为，同时保留其他正常功能。

本方案将“没有用 TanStack 的实现都换成 TanStack”解释为：消除绕过 Router 的站内导航，收敛重复实现的路由/search/远端数据生命周期。不是将所有 React state/effect、Axios、Zod、CSS、浏览器文件能力都换库。已有 TanStack Form/Table/Query 保留；受控输入、弹窗、验证码交互与本地状态保留。全量表单换库没有切页性能证据，列为本次排除项。

范围：全局扫描 Web、H5、被两端引用的 UI/auth/http；Web 为主要修复对象。共享机制可复用，应用路由、鉴权策略和消息仍各端自有。后端 HTTP、SQL、数据库 schema 不在本次导航改造中修改。

约束：按 AGENTS.md 与 frontend skill 的分层执行；只修改与下列发现对应的文件。保留已暂存的 Spinner/SSR 修复，后续在其基础上验收，不覆盖现有改动。`.codex` 是文件，按仓库要求使用 `.agent/plan/`。

## 2. 证据与风险

下列路径均相对仓库根目录。W = `frontend/apps/web/src`，H = `frontend/apps/h5/src`，P = `frontend/packages`。

| 编号 | 当前代码 / 已有证据 | 后果与定性 |
| --- | --- | --- |
| F1 | `W/shared/routing/link.tsx` 直接返回 `<a href>`；8 个 UI 文件引用，清单见第 4 节 | 上一轮真实 Chromium 点击 `/signup` → `/signin` 发出新 document 请求，页面内存标记丢失。整页刷新已证实；后台菜单同用该实现，后台点击尚未单独录制 |
| F2 | `W/shared/routing/navigation.ts` 的 push/replace 已调用 TanStack navigate，但忽略 `scroll`；refresh 调用 reload；redirect 调用 location.replace | 滚动契约未落实；refresh/redirect 当前扫描未发现调用者，不能把未调用代码当成当前延迟来源 |
| F3 | `W/widgets/{admin-shell,member-shell}` 与通知、改密使用 location；H5 登录/退出/失效也有 location.replace | 站内流程触发新文档；其中退出、租户切换承担了隐式清理内存的作用，不能只替换跳转 API |
| F4 | `P/auth/src/token-store.ts` 优先读命名空间 key；只在其缺失时迁移旧 Web key。`W/shared/config/enums.ts` 中 TOKEN 仍为 `token`，6 个调用点直接写/删旧键 | 新旧 token 并存时写入/清理不一致，按代码可推导；本轮未执行真实账号/租户切换。优先修复后再迁移相关客户端跳转 |
| F5 | Web `use-auth-verification.ts` 每次挂载直接请求 profile；账户设置已有同接口 Query，但 key 在 UI 文件内 | profile 无法共享去重；不能直接拿 headerContext 代替 profile，二者 DTO 和语义不同 |
| F6 | 两端已有浏览器 QueryClient 单例、服务端每请求实例；Web header/currentMenus 有 60 秒策略；许多业务 query key 无账号/租户维度 | 现有结构可保留；去掉整页刷新后必须明确身份边界与旧请求清理。不能盲目提高全局 staleTime |
| F7 | Web 16 个 feature controller 使用兼容 useSearchParams；users 等本地 state 初始化一次，再 effect 单向 replace URL；路由多数无 validateSearch | 客户端导航后前进/后退、同路由新参数可能与 state 脱节。属于代码风险，不能将所有 16 个文件一概判为同样 bug |
| F8 | `W/features/business-analytics/ui/stats-{overview,growth,retention,behavior,funnel}-container.tsx` 用 effect/state/cancelled 管理请求 | cancelled 只挡 setState，不取消请求；切页无法复用 Query；失败可能返回 null，或沿用上个 days 的数据 |
| F9 | `W/features/log-explorer/ui/log-retention-settings-sheet.tsx` 在打开回调手写读取与保存状态 | 服务端状态未交 Query；外部直接改变 open 时读取路径需验证；草稿 selectedDays 不应随后台刷新覆盖 |
| F10 | Web/H5 Router 都未配置预加载；H5 底栏已经使用 TanStack Link | 可在前面正确性完成后按 intent 预加载；不能声称仅开启 preload 就会预取所有 effect/useQuery 数据 |
| F11 | Web returnTo 只检查 startsWith('/')，signin 又重复该判断；H5 有更完整的 scheme-relative/反斜杠/编码校验 | 全局导航改造需统一安全本地路径判定，保留各端默认落点；不能将 API action_url 直接传给浏览器 |
| F12 | 已暂存首屏 CSS Spinner、root shellComponent、pending 与浏览器回归 | 应保留并纳入回归。加载提示不是速度优化本身 |

运行基线：frontend manifest 固定 Node 24.14.0、pnpm 11.17.0。本机先前检查为 Node 26，需区分。当前现有 Web 服务是 Vite 开发服务；此前开发域名解析失败，浏览器证据来自 `http://127.0.0.1:8606`。尚无同条件 Next.js/生产性能对照，不承诺百分比提速。

## 3. 分层与接口决策

- `shared/routing`：站内地址适配、安全 URL 纯函数与框架导航薄封装，不导入 features 或 router 实例。优先修现有 Link 的 `href` 契约，避免全量无收益改名。
- `entities/account`：profile query key/options、原始 DTO。账户设置对 avatar 的显示归一化用 select/视图派生，不能把归一化后的数据反向污染共享缓存。
- Web 若缺会话 owner，新增最小 `entities/session`，只封装现有 token runtime 和会话状态通知；不重新创建 HTTP 客户端，不复制 token 算法。H5 复用既有 `entities/session`。
- `app/providers`：注册 HTTP auth-loss 回调、协调当前应用 QueryClient 与 Router。底层 client 只接受回调，不能反向 import app/router。清理订阅支持卸载，避免 StrictMode/HMR 重复注册。
- `features/*/model`：业务 queryOptions、mutation 成功后精确失效、search 契约及局部草稿。共享解析只抽真实重复的有限逻辑，不造通用 CRUD 引擎。
- `routes`：声明 validateSearch、loader/beforeLoad 与页面组合；从 feature 公共 index 引入纯 schema/契约，或将解析结果传给 controller。features 不反向 import Route。
- `packages/ui`：保持框架无关。ErrorState 等通过可选 action/render slot 接收应用 Link；保留原 href 行为供其他消费者使用，不加入 Web 路由依赖。
- 不引入 TanStack DB/Store 或新增依赖来替代已有 React/Zustand/HTTP。没有相应问题证据。

## 4. 修复单元与文件清单

### A. P0：token 与身份切换边界

现有入口：

1. `W/features/authentication/model/use-signin-controller.ts`：登录成功。
2. `W/routes/_auth.oauth.callback.tsx`：OAuth 换票完成。
3. `W/widgets/member-shell/ui/team-switcher.tsx`：切租户。
4. `W/widgets/member-shell/ui/nav-user.tsx`：退出。
5. `W/widgets/admin-shell/ui/header-user-menu.tsx`：退出。
6. `W/features/account-management/ui/change-password-dialog.tsx`：改密后退出。
7. `W/shared/api/http/client.ts`、`W/shared/routing/return-to.ts`：refresh 失败后的失效回调。
8. `H/features/authentication/model/use-signin-controller.ts`、`H/features/account/model/use-account-controller.ts`、`H/entities/session/model/h5-session.ts`：H5 对应流程。

修改设计：

- 对外提供当前应用的 set/clear/get 会话操作，全部复用 createBrowserTokenStore。Web 停止直接写删 legacy TOKEN；迁移旧 token 的兼容读取仍由共享 token-store 独占。
- 会话转换先进入不可读旧受保护内容的状态、停止旧页面请求，再取消/清除当前应用旧身份 Query 和 Router 已缓存的受保护数据；保存或清除 token 后重新计算鉴权，再用 TanStack replace 进入目标页。
- 同一 QueryClient 不放跨账号缓存。优先使用身份转换时重置该应用缓存的最小方案；如果已引入可并存身份缓存，再要求 query key 含 scope。不能一边保留旧缓存一边省略身份维度。
- 仅 cancelQueries 不足以保护非 Query 请求和旧 refresh 回写。审查 `P/http/src/client.ts`、refresh coordinator 的旧响应行为；使用现有取消信号，必要时添加最小会话代次校验，保证旧身份响应/refresh 不能重新写入新 token 或清除新会话。
- 修改共享 http 仅在上述竞态被复现时进行，配同一竞态测试；不重写签名、重试和 refresh 协议。常规 token 刷新不等于换身份，不清全部缓存。
- 退出远端请求失败仍本地清理；租户切换失败保留原会话。成功后菜单、权限、tenant/profile 和列表都属于新身份。
- OAuth 外部授权跳转保留完整文档导航；回调换票是一次性副作用，不能放进可预加载 loader 或带自动重试的 query。

验收：旧键单独存在/新旧键并存的登录、切换和退出；A→B 后旧数据不可见；旧延迟响应与刷新不会覆盖 B；logout 失败仍清理；改密后不可返回旧受保护页；Web/H5 namespace 相互独立。模拟测试与真实授权操作分别记录，不把前者当后者。

### B. P0：站内 Link 与程序导航

主文件：`W/shared/routing/link.tsx`、`navigation.ts`、`return-to.ts`。

共享 Link 的已确认消费者（保持 DOM/样式/回调契约）：

- `W/widgets/admin-shell/ui/base-header.tsx`
- `W/widgets/member-shell/ui/nav-main.tsx`
- `W/widgets/legal-document/legal-document.tsx`
- `W/features/pricing/ui/pricing-plan-card.tsx`
- `W/features/authentication/ui/auth-page-shell.tsx`
- `W/features/authentication/ui/signin/signin-page-view.tsx`
- `W/features/authentication/ui/signup/signup-page-view.tsx`
- `W/features/authentication/ui/signup/signup-success-state.tsx`

其他调用点：

- `W/features/notifications/ui/inbox/notifications-page-view.tsx`
- `W/features/notifications/ui/admin/notification-bell-popover.tsx`
- `W/features/notifications/ui/admin/notification-inbox-page-container.tsx`
- 第 A 单元的登录/退出/改密/租户/失效入口。
- `W/routes/__root.tsx` 的 ErrorState 和 `H/routes/__root.tsx` 的返回首页；如扩展 action slot，对应 `P/ui/src/components/topui/error-state.tsx`。

修改设计：

- 普通同应用链接使用 TanStack Link；支持 query/hash、相对路径与同源绝对地址。动态菜单路径仍来自后端，不硬编码一份前端菜单目录。
- URL 分类区分本站应用路由、跨应用地址、外部 http(s)、hash、下载及 mailto/tel；拒绝不可信 javascript/data 等执行型跳转。Web→H5 是跨应用导航，即使部署在同一站点也不能进入 Web route tree。
- 保留 Ctrl/Cmd/Shift、中键、新窗口、download、rel、ref、preventDefault、onClick 与 Base UI render 组合语义；SSR 输出保持可用 href。
- navigation.push/replace 使用结构化 search/hash，`scroll:false` 映射 resetScroll:false；不丢重复参数和编码。现有 typed/static route 使用类型检查；动态后端路径只在边界做必要适配，不散布 any。
- refresh 的使用若仅为数据刷新，应在拥有者精确 invalidate/refetch；Router invalidate 只影响 router loaders，并不自动刷新任意 useQuery。当前无调用的兼容 refresh/redirect 不作为性能修复必要改动，可保留到契约迁移结束再评估。
- returnTo 收敛为经校验的本地 URL；Web/H5 共用纯校验机制可放已有 toolkit，fallback、signin 循环策略仍归应用。保留 query/hash，覆盖 `//`、反斜杠、控制字符、多重编码、畸形编码和重定向循环。

验收：Hydration 后站内菜单 A→B→A 零 document 请求，window 标记保持；同路由 search/hash 正确；共享布局不重挂载；修饰点击/外链/下载不被劫持；未知路由正常 404。绝不将 OAuth 外跳纳入“零 document”指标。

### C. P1：鉴权请求与 profile 去重

文件：`W/features/authentication/model/use-auth-verification.ts`、`W/entities/account/model/` 与 `index.ts`、`W/features/account-management/ui/account-settings-dialog.tsx`、`W/features/authentication/ui/protected-page-wrapper.tsx`；如需 router context，修改 app provider/router factory。

- 抽出 account profile queryOptions 和已有 profile key，鉴权与账户设置共用 queryFn；组件差异通过 select 派生。继续使用真实 profile 校验，不将 token 存在当成 Web 校验成功。
- 保留挂载前遮罩和 SSR 边界，避免无 token 时发业务请求。鉴权结果随会话代次更新，不能在模块全局共享服务端用户状态。
- 选择方案：先保留现有 ProtectedPageWrapper，替换其重复请求机制，风险最小。只有路由 loader 需要鉴权时，再把相同验证函数注入 beforeLoad；不能让 hook 和 beforeLoad 各发一次 profile。
- staleTime 依据当前 header 60 秒策略及授权时效讨论后设为同 owner 常量，不按页面分散 magic number；认证失败不重复 toast，不在鉴权重试期间清掉有效页面。
- H5 当前仅本地 token guard，已有 beforeLoad；本次不偷偷升级成每页远端 profile 校验。

验收：同一身份并发消费者 profile 请求去重；正常同布局导航不重复鉴权；缓存失效能刷新；401/refresh 失败回登录；头像更新后 profile/header 同步；跨身份不共享数据。

### D. P1：URL search 成为可持久页面状态的权威来源

逐项读取现有 parser、默认值、queryKey、UI 更新回调，再配套修改 controller + 对应 route 的 validateSearch。不能只改路由声明。

| controller（均在 W/features） | 对应路由或页面范围 |
| --- | --- |
| `user-management/model/use-users-controller.ts` | `_admin.upms.users.tsx` |
| `role-management/model/use-roles-controller.ts` | `_admin.upms.roles.tsx` |
| `permission-management/model/use-perms-controller.ts` | `_admin.upms.perms.tsx` |
| `menu-management/model/use-menus-controller.ts` | `_admin.upms.menus.tsx` |
| `tenant-management/model/use-tenants-controller.ts` | `_admin.upms.tenants.tsx` |
| `dictionary-management/model/use-dicts-controller.ts` | `_admin.tools.dicts.tsx` |
| `oauth-client-management/model/use-oauth-clients-controller.ts` | `_admin.oauth.clients.tsx` |
| `tenant-application-review/model/use-tenant-apply-controller.ts` | `_admin.biz.apply.tsx` |
| `log-explorer/model/use-system-logs-controller.ts` | `_admin.tools.system-logs.tsx` |
| `log-explorer/model/use-audit-logs-controller.ts` | `_admin.tools.audit-logs.tsx` |
| `log-explorer/model/use-operation-logs-controller.ts` | `_admin.tools.operation-logs.tsx` |
| `storage-browser/model/use-storage-controller.ts` | `_admin.tools.storage.tsx` |
| `notifications/model/use-notifications-controller.ts` | `_admin.tools.notifications.tsx` |
| `business-analytics/model/use-stats-controller.ts` | stats 子路由，保留 days 默认 30 的现有契约 |
| `tenant-membership/model/use-join-controller.ts` | `join.tsx`，保留邀请码及 returnTo |
| `authentication/model/use-signup-controller.ts` | signup 两路由，保留 inviteCode/returnTo |

另查 signin returnTo 和 `_auth.oauth.callback.tsx` code/state/provider，读值走 Router search；换票执行仍属于一次性认证流程。

- 使用 useSearch/导航 search updater。草稿输入、打开的弹窗、未保存编辑继续是局部状态；已提交筛选、页码、树节点等现有 URL 字段由 Router 持有。
- 保留原有默认值、分页基数、分页重置、防抖和 replace 历史语义。只在值变化时导航；不能 effect 每次渲染都 replace。
- 不直接将当前字符串 query 全改成 JSON 编码格式。先验证旧书签/复制链接/重复参数兼容；保留必要的字符串序列化，避免 URL 和 API 参数契约改变。
- 树节点、哈希 ID 均保持字符串。校验非法 page/size/days，但上限来自已有业务约束；无依据不发明限制。
- 分三批交付：users 试点 → 其他管理列表与树 → 日志/存储/通知/邀请/auth。每批前进后退回归通过才扩展。

验收：刷新、复制 URL、新标签、浏览器前进后退、同路由新参数均复原一致页面；筛选防抖不增加请求；表格操作后原有精确失效仍有效；输入不跳光标、滚动不回顶。

### E. P1：手写远端状态迁入 TanStack Query

必改：business-analytics 的 5 个 stats container、`api/stats.api.ts`，以及 `log-explorer/ui/log-retention-settings-sheet.tsx`；新增内容放各自 model，不建立全局业务 query 桶。

- stats 分别定义有类型的 queryOptions，key 包含统计类型和 days，并服从第 A 单元身份隔离策略。queryFn 经现有 post，不直接 fetch 绕过鉴权/签名。
- 数据请求从 UI 移至 feature model，视图只消费数据/加载/失败。取消信号通过 HttpRequestConfig 传给现有 Axios；只取消查询，不自动取消已提交 mutation。
- 初次无数据时显示 loading；后台刷新保留可用数据。不同 days 的旧图不能无标识冒充新结果；默认切换 key 进入加载，只有明确展示旧数据状态时才使用 placeholderData。
- 失败显示已有 error/retry 样式与 i18n，保留 HTTP 全局错误 owner，不额外重复 toast。不再用 null 掩盖失败。
- log retention 用 enabled:open 的 query，key 含 logType；保存用 mutation，成功更新/失效对应 policy。selectedDays 是草稿，query 刷新不覆盖正在编辑的值。
- account settings 已用 Query，不重写整个大型 UI 文件；只迁移 profile key/options。其他已用 Query 的 CRUD 不为了统一而重写。
- 对剩余非 Query 请求按“远端可缓存读取 / 一次性命令 / stream / 纯 UI effect”分类；OAuth code exchange、验证码证明、上传、SSE 不机械改成可重试 query。

验收：统计相同 key 并发只发一次；days 连切旧响应不覆盖新数据；离页取消；失败可重试；logType 切换数据不串；保存 pending、防重复提交与确认行为保持。

### F. P2：预加载与缓存策略

文件：两端 `router.tsx`、确有 loader 接入需求的 route、对应 queryOptions、必要的 query provider factory。

- 前置 A–E 的核心正确性通过后，启用 `defaultPreload: 'intent'`；认证副作用/一次性链接显式不预加载。
- 先测代码 chunk 预加载。组件中的 useQuery 不会因为 Router intent 自动预取；需要数据预取时，route loader 调相同 queryOptions 的 ensureQueryData/prefetchQuery，QueryClient 从 app composition 注入。
- loader 与组件只能有一份数据 key/queryFn。采用外部 Query cache 时再设置适当 Router preloadStaleTime，避免两层 freshness 决策重复。浏览器 QueryClient 仍单例，SSR 仍按请求隔离。
- 不全量 viewport/render 预加载菜单；隐藏/无权限页面不能提前发业务请求，悬停不能执行退出/切租户/验证码消费/OAuth exchange。
- 不把所有缓存设为 Infinity 或一律 refetchOnMount:false。按 profile、菜单、列表、统计的实际失效路径选择；已有 60 秒 header 常量复用，新增数值必须说明依据。
- 检查实际构建 chunk 图后再考虑拆分，不因看到 barrel import 就判定全量打包；无产物证据不修改 bundler。

验收：悬停目标后点击复用 chunk/同一 Query 数据，无重复接口；权限和身份转换仍有效；生产条件下记录冷启/热切页耗时、document 数、API 次数和传输量。

### G. P1：加载、SSR 与错误边界回归

保留已暂存的 Web root shellComponent、300ms CSS Spinner、登录/注册占位和 protected redirect gap；不添加第二个全局 Axios loading 计数器。

- 页面初始加载、路由 pending、页面数据 pending 各用其真实状态；后台无感刷新不全屏遮罩。
- 同布局导航布局不重挂载；未知路由与根 loader 失败时，错误页不能依赖已经失败/未挂载的 i18n provider。实施时对 root provider 位置与 error fallback 做专门回归，必要时参照 H5 已有 root shell 的 fallback messages 机制。
- 保持 SSR HTML/CSS 在 JS 延迟时显示 Spinner；Hydration 后移除，无 mismatch。JS/CSS/HTML 本身无法到达时无法保证显示，不能承诺网络层空白完全消失。

## 5. 执行依赖与分批交付

1. **批次 1：A + B 基础与 G 回归。** 先完成统一 token/失效回调/缓存转换，再接入 Link 和内部导航。不要单独上线只替换 location 的半成品。
2. **批次 2：C + D users 试点。** 验证 profile 去重、URL 回退、布局保存，再按 D 的清单逐批扩展。
3. **批次 3：E。** stats 与 retention 分开提交审查范围，保留正常图表/表单呈现。
4. **批次 4：F。** 在前述回归稳定后加入 intent 和有依据的数据预取，完成生产条件性能对照。
5. 每批审阅 diff、记录实际证据、暂存本批文件；不自动 commit/push/deploy。阶段回退只撤自身改动；会话修复作为一组，不能独立撤掉隔离而保留客户端身份跳转。

## 6. 验证矩阵与成功标准

| 范围 | 检查 | 完成条件 |
| --- | --- | --- |
| 本轮文档 | 路径核对、diff 空白、暂存范围 | 只新增本方案，不修改业务代码 |
| Link | focused 测试 + Chromium 桌面菜单/侧栏/公开页 | 站内普通切页零 document、内存标记保持；外链及修饰操作保持 |
| 会话 | token 单元测试、延迟响应竞态、授权的真实登录/退出/切租户 | token 唯一来源；旧请求不污染新身份；UI 不闪旧权限/数据 |
| URL | users 试点与每种树/日志/邀请形态回归 | URL/UI/API 参数一致；前后退恢复；书签兼容 |
| Query | profile 并发、统计 key/取消、policy 草稿与保存 | 无重复同 key 请求/过期覆盖/错误空白；mutation 失效正确 |
| SSR/loading | 现有 `e2e/loading-overlay.spec.ts` + 错误/404 | 延迟前隐藏、之后显示、hydration 消失、无 mismatch/provider error |
| 跨端 | 受影响 Web/H5/UI/auth/http 包类型及现有 focused tests | 独立 token/profile/路由边界保持；H5 移动底栏正常 |
| 架构 | `pnpm check:boundaries`，受影响应用 check:architecture/routes | 无反向 import、无手改生成树、无静态权限兜底 |
| 性能 | 同账号/路由/数据/网络，生产 build+start 独立端口；每组重复取中位数 | 热切页 document=0；布局不重建；同 key 不重复；报告实际耗时，不虚构目标百分比 |

性能对照至少覆盖公开 signin/signup、管理员 users/roles、列表 search 变化和 stats days 变化。保留现有服务，只有验收明确需要时启动独立生产实例。加载条出现不等于性能达标。

## 7. 后端与 SQL 边界

当前证据定位在导航与前端生命周期，无执行计划/慢 SQL 证据。本轮不新增数据库约束、索引或迁移，不声称已优化 SQL。减少整页重载/profile 重复请求能减少请求量，但实际数据库收益须另测。

若修复前端后仍有慢接口：记录具体 endpoint、调用频次和耗时 → 读 backend skill/database-design → 追踪 infra SQL → 获取执行计划与真实数据分布 → 再制定独立 SQL 优化。能在代码解决的不增加约束；确需唯一索引，先查历史重复、处理方案、锁表/并发创建和迁移回滚影响，未满足条件不落迁移。

## 8. 明确保留项

- Rust/Axum API、POST 契约、opaque session、客户端 Basic/Scope、密码算法、SQLx 迁移历史。
- OAuth 第三方授权文档跳转；download/blob、外部链接、mailto/tel 与浏览器历史操作的必要原生部分。
- 已有 TanStack Form/Table/Virtual；普通受控输入、Zod、图表 Recharts、文件上传和 SSE。
- 现有 UI 密度、按钮可见性、菜单数据源、弹窗顺序、权限代码、文案/i18n 所有权。
- Next 风格命名不自动等于错误：push/replace 已代理 TanStack；原生 Image 包装、CSS 等没有对应迁移必要。

## 9. 官方依据与验证边界

- [TanStack Router Navigation](https://tanstack.com/router/latest/docs/guide/navigation)：站内 Link 与程序导航采用 Router；浏览器原生导航语义仍要保留。
- [Search 参数导航](https://tanstack.com/router/latest/docs/how-to/navigate-with-search-params)：通过 Link/navigate 的 search 管理 URL 状态。
- [Preloading](https://tanstack.com/router/latest/docs/guide/preloading)：intent 及外部 Query cache 的 freshness 协作。

官方 latest 文档用于设计参考，实施 API 必须再对照当前 lockfile/安装版本，不能借机升级依赖。Query cancellation 官方网页本轮超时，具体取消语义实施时核对安装版类型/源码与测试，不将网页读取失败当成已验证。

本轮完成的是静态全局审计与可执行方案。上一轮 Link 整页刷新浏览器证据可复用，未新增登录/写数据库/部署操作；全局功能与生产性能验收尚未执行。

## 10. 实施记录与剩余验收

本节更新前面方案阶段的状态，不覆盖当时证据。

### 已实施

- A：共享 session-store 增加身份代次及通知；Web 全部登录/退出/切租户/改密和 HTTP 错误清理接入同一 owner；H5 保持独立 namespace。身份变化清除并替换 QueryClient、清 Router cache，受保护内容随身份重挂载。常规 refresh 不换代次。旧 HTTP 响应/refresh、延迟 logout 不得清除新身份。Web session owner 放在既有 HTTP shared runtime 下，避免 shared client 反向导入 entity。
- B：共享 Link 接 TanStack Router；保留外链、下载、hash、ref、修饰点击契约，拒绝执行型协议。站内程序导航通过应用注入的 Router callback；scroll:false 生效。安全 returnTo 纯函数放 toolkit，登录循环策略仍在各应用。OAuth code exchange 留在组件单次 effect，不进入预加载 loader。
- C：account owner 提供 profile queryOptions；鉴权/设置共用 key、原始 DTO 和请求；正常挂载按现有 60 秒策略判断 freshness，更新头像等原有失效保留。
- D：users、OAuth clients、租户申请、三类日志、五类树形管理与存储已去除单向 effect 写 URL。分页/节点直接读 Router；筛选输入保留必要草稿，外部 search 导航覆盖草稿。分页与树形 codec 真实复用；保留字符串/重复参数/opaque ID。防抖未稳定时不发送旧筛选+新页码的中间请求；存储跨 provider/prefix/size 重置 cursor。通知 panel 直接用 Router state；stats days、signup/join/signin 读 Router search。
- E：五个 stats 读取迁至 feature model 的 Query options/hooks，key 含类型/days、透传 AbortSignal、失败可重试；回访 stale 数据后台刷新。日志保留期迁至 Query/mutation；编辑器按 open/logType 生命周期挂载，用户草稿不被后台 policy 更新覆盖。
- F：两端开启 intent 代码预加载。未添加无依据的业务 loader/prefetch、全局 staleTime 或额外依赖；组件 Query 不宣称已自动数据预取。
- G：保留首屏 CSS Spinner 和 pending；Web Providers 移入 root shell，root loader 失败/404 保持 Provider。修正 stats 父路由缺 Outlet、notifications 父路由遮住 inbox 子路由的问题。

### 构建发现导致的局部方案调整

路由静态 import feature barrel 中的 search 校验器，会把图表/通知 UI 提前纳入首屏依赖。已移除这条 eager 依赖：root 和相应路由验证字符串 wire contract；业务合法值由 feature 同一份 codec 延迟解析。分页/树形的纯共享校验器仍由 route 直接使用。未修改架构检查器、package sideEffects 或 bundler 配置。

中间构建入口 JS 373,049 字节，拆除 eager 依赖后 315,149 字节；最终 hash/大小可随后续代码和环境变化。静态入口已不再 import chart、notifications、data-grid chunks。这是本轮中间方案比较，不是与原版本或 Next.js 的速度对比。

### 已验证

- Web/H5 类型检查；auth/http/UI 受影响包类型检查。
- Web/H5/http lint；workspace boundaries；Web architecture/messages/routes；H5 routes。
- Web 7 个 Node test 文件；H5 15 个 Node test 文件及 captcha slider Vitest；auth/http 各 3 个 Node test 文件。新增覆盖旧身份响应、refresh、logout、session namespace、profile 去重、stats 取消和 URL codec。
- Dev Chromium：loading-overlay 2 项、routing 3 项。routing 使用真实 users controller + API 替身，验证防抖、历史恢复、普通导航不重挂载、模拟身份变化清缓存并重挂载。不是远端账号验收。
- Web/H5 生产 build；H5 production-handler test。
- 独立 Web 生产实例 http://127.0.0.1:18606，1440×1000 Chromium：首屏 JS 延迟 Spinner、未登录保护、公开页导航/404 共 3 项通过。
- 同生产实例公开 signup→signin，3 个全新 browser context，悬停 150ms 后点击：首屏到表单可见 170/115/175ms；点击到登录表单可见 66/67/66ms；中位数 170/66ms；切页 document 均 0，window 标记均保留。每轮累计 resource transferSize 1,294,917 字节，未按 gzip/业务 API 拆分；测量仅说明本机公开流程，不包含远端认证等待，不能外推后台或公网速度。

### 环境与明确未完成项

- 用户本轮确认 Web/H5 后端统一为 https://stackloom.digidoug.tech；两端 .env 本来已是此地址，未改 .env。
- localhost 直连该 API 的浏览器预检被 CORS 拦截。为验收，本地生产构建使用临时 VITE_STACKLOOM_BASE_URL 空值，独立 server 使用现有 STACKLOOM_START_API_PROXY 指向确认域名；未改 CORS/远端部署/原有服务。
- 验证码配置 /apiv1/sys/captcha/slider/config：浏览器同源代理请求两次 HTTP 502；2026-09-14 05:24 UTC 直连只读请求同为 Cloudflare HTTP/2 502。域名根页面 HTTP 200 不代表 API 健康。未提交管理员密码。
- 真实登录、A→B 租户切换、改密、退出、后台 users/roles/stats 生产性能及数据库持久化验收未完成。需要远端 API 恢复后补验；本次不通过修改远端基础设施掩盖问题。
- Node：shell node 为 24.14.0；pnpm 所启动工具报告 26.0.0，与 manifest 固定版本不同。保留原工具配置并记录，不把 warning 当通过 pinned-runtime 验收。
- 既有 Prettier Tailwind 配置引用不存在的 frontend/app/globals.css；新文件使用 --no-config 格式化，未扩大范围修改旧配置。
- 无 Rust/SQL/schema/index/迁移修改；无 commit、push 或部署。

下一步：恢复或定位确认域名的验证码/API 502，再用原账号完成登录→用户列表/角色/统计→历史恢复→退出，并验证真实租户缓存隔离；随后才能标记完整验收。

### 502 继续定位（2026-09-14 UTC）

- 已确认直接原因：宿主机 6620 无监听，GET http://127.0.0.1:6620/ping 连接拒绝；本地 OpenResty 5230/apiv1/ping 与公开域名 /apiv1/ping 均返回 502。
- OpenResty 日志明确记录公开域名验证码 OPTIONS 请求连接 http://172.17.0.1:6620/sys/captcha/slider/config 失败，错误为 connect() failed (111: Connection refused)。缺失 CORS 响应头不能据此认定为 CORS 配置错误。
- Docker 无 StackLoom 后端容器；当前进程列表无 StackLoom/cargo 后端。现有配置及 Makefile 均指向后端 6620，未改动已确认的 5230→8606 前端映射。
- 未确定后端此前为何退出；没有当前启动失败日志，不能把历史 VersionMismatch 当作本次停机原因。
- 后续需要启动 StackLoom 后端。启动会运行 base/web SQLx 迁移并启动任务 worker；本轮只读诊断未执行启动、迁移或修改基础设施。确认启动权限后，先核对配置目标及迁移状态，再启动并检查 /ping、验证码和真实登录。

### 用户指定 Makefile 启动后

- 按用户命令运行 `make server`、`make h5`；Web 8606 已有服务，未执行会强杀原进程的 `make web`。后端启动目标为本机 PostgreSQL stackloom 库及 Redis，日志到达 6620 启动成功，无迁移 panic。
- 已验证后端 /ping 200、公开域名 /apiv1/ping 200、Web /signin 200；H5 根路径在浏览器跳转 /signin?returnTo=%2F 并显示表单。
- localhost 两端登录表单均出现，但验证码配置请求 net::ERR_FAILED，不能宣称完整登录恢复。公开域名浏览器本次短等待未出现表单或验证码请求，结果不足以验收；未提交账号密码。
- 三个开发服务保持运行。下一步检查公开域名客户端加载、两端验证码跨域响应并完成真实登录验收。

### 关闭验证码并重启后的真实验收

- 用户关闭验证码并明确允许重启，已运行 `make server`，后端启动成功。Web/H5 原服务保留。
- 使用浏览器映射现有开发域名到本机 OpenResty：Web http://admindev.ooiai.com（1440×1000）、H5 http://h5dev.ooiai.com（390×844）；实际 API 均请求 https://stackloom.digidoug.tech。未放宽 CORS。localhost 不在后端 allowed_origins 内，不能作为直连远端 API 的验收入口。
- Web 真实管理员登录：验证码配置、组织查询、账号登录、profile、用户列表、角色树、统计 overview 均 HTTP 200，页面呈现真实数据。用户→角色→统计及历史返回经实际 Router API，document 请求 0、window 标记保留；这部分不是导航菜单点击验收。
- H5 同账号登录成功，账号页 profile 200，退出接口 200，返回 signin，本地存储清空。未修改业务数据、密码或租户成员关系。
- 发现后端既有跨端会话冲突：H5 登录/退出流程后 Web 后续请求与 refresh 401，刷新回 signin。初步仅根据 Web 缓存页面仍在推断隔离成功是不充分的，已撤回。
- 源码定位：issue_auth_token 使用同一 self.prefix；neocrates 0.1.55 AuthHelper::generate_auth_token 首先按 prefix+uid delete_token，新登录会撤销旧会话；logout handler 仅传 uid，service 同样按 prefix+uid 删除。登录端未纳入键隔离，不能仅归因于 H5 退出，更不能靠前端 cache 修复。
- 下一步需另行批准后端认证契约修复：追踪 client profile→HTTP auth context→service→Redis key→refresh/logout/OAuth/改密吊销全链路，保留改密全端撤销策略并评估旧会话兼容。当前不擅自改变后端单会话策略，不标记跨端隔离或全局验收完成。

### 后端登录端隔离后续

用户“继续 下一步”后，已按 `.agent/plan/backend_client_session_isolation_plan.md` 实施。Web/H5 真实双端登录、独立刷新/退出、错误端 Bearer 拒绝及退出清理回归通过。全端吊销通过隔离 Redis 测试；真实管理员密码未修改。旧无登录端会话需重新登录，旧 OAuth 未完成流程需重启。仍未执行真实多租户切换、真实 OAuth 第三方回调、真实改密/重置，不把这些项目记为通过。

### 后续独立验收步骤

1. 在已有真实登录 E2E 中补实际菜单点击用户→角色，以及浏览器后退/前进 → 验证真实数据可见、document 请求为零、window 标记保留，不调用 Router API 代替点击。
2. 补退出后的历史返回与直接访问受保护用户页 → 验证回到登录页、旧用户列表不可见、不能恢复退出前会话。
3. 复用现有 Web/H5/后端服务和限定 API 目的地的测试。仅新增验收断言；若失败，先区分测试定位、环境问题与代码回归。更新结果，不以这些结果替代多租户/OAuth 验收。

### 实际菜单和退出保护验收结果（2026-09-14）

- 在现有 opt-in live E2E 补充真实“用权管理”菜单点击：用户→角色→后退用户→前进角色→菜单返回用户。角色接口 200、真实用户数据可见、window 标记保留、document 请求计数 0。没有调用 Router API 代替菜单点击。
- Web 退出后浏览器后退、直接访问 /upms/users 均回到 /signin，页面不出现用户表格。原双端登录/刷新/独立退出/错误端 token 拒绝断言仍通过。
- 运行入口仍为本机映射的 admindev/h5dev，API 目的地限制仍为 https://stackloom.digidoug.tech；Desktop Chrome 默认 viewport 1280×720，H5 390×844 touch。整项 live E2E 21.1 秒通过。仅修改测试和验收记录，无业务代码或组织权限改动。
- 首次运行在验证码响应等待处超时。后续无凭据请求诊断证实网络失败及公开 OPTIONS 502，不是 SSR/缓存命中，也未删除或放宽配置响应断言。测试动作超时设为 20 秒，导航 30 秒，便于失败及时反馈。
- 同时发现后端运行风险：旧任务进程 make 退出 132，内核记录 02:11:27 tokio-rt-worker 在 monolith 内 trap invalid opcode（SIGILL）。本机 6620 无监听、OpenResty 连接拒绝，形成 502。未找到对应 apport core；仅凭内核 IP 与当前二进制无法建立完整调用栈或根因。
- 按已有启动授权运行 make server 后两组迁移成功、健康恢复 200、上述回归通过。SIGILL 尚未定位或修复，后续需捕获完整崩溃栈；不能将恢复运行等同稳定性问题已解决。未更改编译 CPU 选项或任意猜改业务代码。
