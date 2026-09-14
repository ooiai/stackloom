# 图片能力与 shadcn 组件一致性修复方案

日期：2026-09-14。状态：目录纠正与官方 Dialog 安装均完成，新版验证通过，最终结果见第 11 节。第 10 节保留此前暂停与调查记录；前文 P2 去重及手写 ui/Dialog 的方案作废。

## 1. 目标与明确边界

针对上轮 Image/fallback 与 shadcn 混用问题，以及新增的 Web shared 可复用能力提取需求制定方案。不是重做全站 UI，也不是延续网关、后端稳定性或 TanStack 会话改造。当前只维护本计划文件，业务代码、依赖、数据库和运行服务均不改。

- 图片目标：正常、慢加载、失败、换源都有明确行为；保持尺寸、比例、alt、原生事件和相关交互。
- UI 目标：相同基础能力只有一份维护实现，业务复用已有组件；不是要求所有原生标签消失，也不是以 shadcn 使用率作为验收指标。
- 保留现有布局、密度、主题、按钮顺序、可见性、表单草稿、默认值、禁用条件、权限、API 载荷、会话边界、TanStack 导航/查询行为。
- 不升级 Base UI/React/TanStack，不切换 base-nova/mist，不引入 Radix，不全量运行 shadcn add/overwrite，不顺带修主题颜色和全仓格式。
- 本需求没有 SQL 查询或持久化结构变化：后端、SQL、约束、索引、迁移全部不动。不能为了“SQL 优化”制造无依据的数据库任务；未来独立新增唯一索引仍须先查历史重复及评估上线影响。
- 保护现有工作区所有已暂存/未暂存变化；实施仅增量编辑，不 reset、checkout 回滚，不自动提交/部署。

已读取 AGENTS.md、frontend 技能与 architecture/monorepo/shadcn/H5/UI/reui/topui 规则，以及 shadcn 技能/组件组合规则。项目保留行为优先于外部样例的风格偏好。`.codex` 是普通文件，保持原样，计划使用 `.agent/plan/`。

## 2. 当前证据与问题分类

以下均为当前源码检查；未进行本轮浏览器复现，不能据此宣称现网视觉缺陷已复现。路径简写：W=`frontend/apps/web/src`，H=`frontend/apps/h5/src`，U=`frontend/packages/ui/src/components`。

| 编号 | 已核实实现 | 判断 / 处理 |
| --- | --- | --- |
| I1 | W/shared/ui/image.tsx 仅转发 ImgHTMLAttributes 到 img | 没有加载/失败状态；不是 Next Image 等价实现。补最小共享展示能力 |
| I2 | Image 的调用在 base-header、auth-page-shell、signin-tenant-dialog；auth-page-shell 两张图 width/height 都为 0 | SVG 实际比例可查，不应以 0 声称完成尺寸占位。保留 CSS 展示大小，补可靠比例 |
| I3 | U/topui/error-state.tsx 使用普通 img | 多个错误页的共享消费者；可接入共享图片失败兜底，不能让图片失败遮住错误文本和返回动作 |
| I4 | storage-image-preview-dialog.tsx 已有 loadError、自定义本地化错误、key=signedUrl 和 StorageImageZoom | 已有有效 fallback；保留，不因使用 img 判错。动态签名 URL 不交给第三方图片服务 |
| I5 | account-settings-dialog.tsx 的 ReactCrop 子 img 有 cropImageRef，onLoad 用真实宽高计算裁剪 | 保留原生图片/ref/onLoad/裁剪生命周期；不替换为改变 DOM 的通用 Image |
| I6 | Web 用户/租户/头部/会员头像及 H5 account 都使用 AvatarImage + AvatarFallback | 已有共享能力；默认不重写，不强制换普通 Image |
| U1 | U/ui 与 U/reui 的 button、input、select、separator、skeleton、spinner 六对文件字节完全一致 | 已确认维护冗余，可通过旧路径转发消除，而非批量改全仓导入 |
| U2 | UI 包有 alert-dialog，没有普通 dialog；Web 有 13 个直接导入 @base-ui/react/dialog 的文件 | 直接用 Base UI 本身不是错误；重复 Portal/Backdrop/Popup 才是收敛对象。补共享普通 Dialog，不混用 AlertDialog |
| U3 | members-invite-dialog 用 h2/p 而不是 Dialog.Title/Description；账户/邀请关闭按钮仅图标 | 可访问性风险已在源码定位；补标题关联和本地化可访问名称，浏览器验收焦点/关闭行为 |
| U4 | notifications-send/template 两处手写 textarea，notifications-user-picker 使用原生 checkbox | U/reui 已有 Textarea/Checkbox，优先复用，不重复安装组件 |
| U5 | signin-form-fields、members-invite-dialog、account-settings-dialog、perm-mutate-form-fields、notification-bell-popover 有手写操作按钮 | 按实际行为逐点替换或保留；多行卡片/树节点不能套默认定高按钮造成截断 |
| U6 | Web 三处隐藏文件 input；H5 captcha-slider 用 range，具有在途锁和完成后复位 | 正当原生控件，明确保留。验证码换 Slider 属于独立协议/触摸行为变更，不纳入本次 |

项目 components.json 为 base-nova、mist、Base UI；ui/reui/topui 都是合法既有层，不因目录名不同就重建。UI 包已声明三类通配导出，新文件无需另造包或全量 barrel。

图片资产已核实：public/images/logo.png 为 512×512；public/svg/logo.svg 为 192×192；public/svg/auth.svg 的 viewBox 为 500×500。它们可以提供比例依据，不意味着展示大小应扩大到源图尺寸。

## 3. I：共享图片最小闭环

### I-A. 所有权与接口

- 在 U/topui/image.tsx 实现应用无关 Image；W/shared/ui/image.tsx 保留默认导出兼容入口，只转发共享实现，不保留第二套状态。
- 先只接入三处已使用 Image 的文件及共享 ErrorState。头像继续用现有 Avatar；存储缩放、裁剪继续走原逻辑。不为了让 H5 “也用新组件”制造没有真实用途的引用。
- 保留原生 src/srcSet/sizes/width/height/loading/decoding/ref/onLoad/onError/alt 等契约，不伪装支持 Next 专属 loader/fill/priority/blurDataURL。
- 新增最小展示输入：placeholder、fallback（ReactNode），以及必要的容器 className。原 className 仍表示 img 样式，不能静默改成容器样式。只在提供状态展示时使用必要的容器；每个接入点核对 flex/grid 布局及最终尺寸。
- 不加入图片全局 store、Query 缓存、事件总线、可配置重试系统。状态是本地展示状态，不属于 TanStack Query。
- 图片 URL、品牌文案、应用图片路径和翻译由调用方提供。共享包不写 /images/logo.png、Stackloom 或 Web/H5 业务翻译 key。品牌静态资产及其固有比例若需多处引用，收敛到 Web 的一个实际共享配置 owner；不另造品牌配置框架。

### I-B. 状态与兼容行为

- 合法源初始为 loading；load 后 loaded；error 后显示传入 fallback。空源不发无意义请求，直接走空/失败展示。fallback 使用节点，不自动切换到另一网络 URL，避免兜底图再失败形成循环。
- src/srcSet 改变时清除旧失败/成功状态；旧图片的晚到事件不能污染新源。不要通过定时轮询判断图片加载。
- 覆盖浏览器缓存命中：挂载后检查实际 img.complete/naturalWidth，处理 hydration 之前已经完成或失败的图片；服务端不访问 window/Image 构造器。
- SSR 必须输出可工作的原生图片和尺寸信息；不能让成功图片在禁用 JS 时永久透明，不能因为客户端占位导致 hydration mismatch。调用方事件照常触发，不被内部处理吞掉。
- placeholder 可组合已有 Skeleton；保留空间并尊重 reduced-motion，不给每个图片加全屏 SpinnerOverlay。失败节点不闪烁、不重复请求；非装饰图片保留可访问名称，装饰图片避免多余朗读。
- 静态 Logo 和首屏可见插画不全局改为 lazy；浏览器已有 loading 默认不强行覆盖。非首屏图片只有实际消费者需要时才启用 lazy。既有图片错误不刷新令牌、不重新签名、不触发全页重载。

### I-C. 调用方适配与性能边界

- base-header 的 48×48 与 signin-tenant-dialog 的 28×28 保持；fallback 的占位不挤压品牌文字/租户选项。
- auth-page-shell 将 0×0 替换为经资产核实的比例/固有尺寸，保留 w-10、w-xl、h-auto 及断点隐藏行为。若调用方覆盖 logo/hero，不能把默认资产比例硬套给任意外部资源，应允许调用方提供对应尺寸。
- ErrorState 保留当前文本、按钮和路由动作；图片加载失败只降级插画，不阻塞恢复页面。图片相关调整之外不顺带改其主题颜色/布局。
- 不默认引入 Unpic、sharp、CDN 或图片代理。Next 的图片优化服务不由 TanStack 自动提供；加载占位/失败回退与图片压缩是不同需求。若后续请求实际图片优化，再基于原图字节、显示尺寸、srcset、授权 URL、缓存和图片服务成本提出独立方案。
- 验收：慢加载、404/损坏资源、空源、缓存命中、失败后换有效源、有效源切失败源、alt/ref/events、SSR 无 JS 与 hydration；尺寸不跳变、不新增重复图片请求、不额外下载隐藏重型模块。

## 4. U：组件实现与业务调用收敛

### U-A. 六组重复实现去重（低风险优先）

- ui/{button,input,select,separator,skeleton,spinner}.tsx 为规范实现；reui 同名文件改为明确的命名导出转发，包括 buttonVariants 和 Select 的完整既有导出。
- 旧 reui 路径继续有效；本次不批量修改所有消费者、不删除对外路径、不改默认 variant/尺寸/props/data-slot/ref。
- 其他同名或相似组件未经逐文件证明等价不得合并。Textarea/Checkbox 只有现有 reui 实现，继续复用，不为了目录对齐复制到 ui。
- 验收：两条路径导出指向同一实现，既有 props 和样式不变；Button 的 render/表单 type，Input ref，Select 键盘/弹层正常；Web/H5 类型和包边界通过。

### U-B. 复用已有表单/动作组件

| 文件（相对 W/features） | 最小变更 | 必须保留/验证 |
| --- | --- | --- |
| authentication/ui/signin/signin-form-fields.tsx | 忘记密码用现有 Button 的 link 变体 | type=button，只开原弹窗，不提交登录；文字尺寸和位置不变 |
| tenant-membership/ui/members/members-invite-dialog.tsx | 关闭/复制用 Button，标题/描述正确关联 | 复制一次、copied 状态、空链接禁用、原关闭规则；补 Input 与 label 关联 |
| account-management/ui/account-settings-dialog.tsx | 图标关闭按钮复用并补可访问名称 | isProfileBusy 禁用、原表单和裁剪草稿生命周期不动 |
| notifications/ui/admin/notifications-send-dialog.tsx | 原 textarea → 现有 Textarea | value/onChange/id/disabled/文案/错误/提交载荷不变；aria-invalid 来自真实错误 |
| notifications/ui/admin/notifications-template-dialog.tsx | 同上 | 模板语法和参数不变；原最小高度、resize、溢出行为保留，不能默许 field-sizing-content 改变输入体验 |
| notifications/ui/admin/notifications-user-picker.tsx | 原 checkbox → 现有 Checkbox | Base UI onCheckedChange 适配原 onToggle；点 label/控件都只切换一次，Space、disabled、selectedIds 不变 |
| permission-management/ui/perm-mutate-form-fields.tsx | 父节点/root 动作用现有 Button 组合 | 选择/展开不串联，onChange→close→onBlur 顺序保留；不换整棵树或改变可选范围 |
| notifications/ui/admin/notification-bell-popover.tsx | 多行通知操作评估 Button ghost 适配 | 必须保留先 await 标已读再导航、无 URL 只标已读；多行宽高不截断，不引入嵌套按钮。若默认包装破坏语义，保留原生并写明例外 |

已有 Button 默认高度、padding、图标尺寸可能不同；不能只换标签就声称保持布局。优先既有 variant/size，必要的局部布局适配仅用于恢复原合同，不修改全局 Button。导航仍使用 TanStack Link；不能为了 Button 化把链接改为按钮语义或普通整页跳转。

隐藏文件 input 与 H5 range 保留；不安装新表单库、不改状态 owner、不将本地输入改为远端 Query。i18n 新增仅限必要的图片/关闭可访问文案，先查应用既有 key；两种语言成对维护，UI 包只接收文案。

### U-C. 缺失普通 Dialog 的收敛（行为风险最高，后做）

先复用项目配置的官方 @shadcn Base UI Dialog 来源，实施时在 UI 包内使用 CLI docs / add --dry-run 检查变更；只新增缺失组件，不覆盖已有 Button 等依赖文件，也不升级安装版本。若生成物要求当前 Base UI 1.4.0 不支持的 API，停用该新增特性，基于当前已有 primitive 组合兼容实现，不靠升级全仓解决。

- U/ui/dialog.tsx 负责通用 Root/Trigger/Portal/Backdrop/Popup/Title/Description/Close 的组合与可访问性，不接业务 API/翻译/store。
- 复用来源不等于照搬官方默认样式。保留当前圆角、遮罩、宽高、内容滚动和关闭按钮数量；支持现有必要的分离 Portal/Backdrop/Popup 组合，不强制每个消费者套同一个定宽 Content。
- 普通弹窗先迁移，嵌套裁剪和带缩放层的预览最后处理。保留现有受控 open/onOpenChange、loading/saving 关闭限制、mount/unmount 及重置 key；不把函数/状态搬入通用 Dialog，不统一不同表单的重置策略。
- account-settings 的父/子裁剪弹窗已有 z-[70]/z-[80]；不能直接抹成默认 z-50。先验证既有嵌套层级、ESC 仅关顶层、焦点回父层、滚动锁，再选择等价的共享组合；无法证明等价时保留该特殊底层组合，记录明确例外，不强制改造。
- 原 Title/Description 保留关联；邀请弹窗补真正 DialogTitle/Description；图标关闭控件必须有本地化名称。不要给原本没有独立关闭按钮的弹窗新增默认 X。

完整候选清单（W/features 下 13 个文件，不表示 13 个均已证明可无差异替换）：

1. authentication/ui/signin/signin-tenant-dialog.tsx
2. authentication/ui/signin/forgot-password-dialog.tsx
3. account-management/ui/change-password-dialog.tsx
4. account-management/ui/account-settings-dialog.tsx（含嵌套裁剪）
5. tenant-membership/ui/members/members-invite-dialog.tsx
6. user-management/ui/user-assign-roles-dialog.tsx
7. role-management/ui/role-assign-menus-dialog.tsx
8. role-management/ui/role-assign-perms-dialog.tsx
9. oauth-client-management/ui/oauth-client-secret-dialog.tsx
10. notifications/ui/admin/notifications-send-dialog.tsx
11. notifications/ui/admin/notifications-template-dialog.tsx
12. notifications/ui/admin/notifications-rule-dialog.tsx
13. storage-browser/ui/storage-image-preview-dialog.tsx

每项都在实施前读取完整 owning 文件及直接调用处，记录状态重置、关闭与提交差异；本轮对全部文件做入口/primitive 扫描，对典型弹窗做深入读取，不把扫描冒充全部业务合同验证。最初只迁移登录租户与邀请弹窗验证公共接口，再处理普通管理弹窗，最后处理裁剪/缩放例外。

## 5. 新增：Web shared 的包归属与提取范围

用户追加要求：检查 frontend/apps/web/src/shared，把有实际复用价值、无应用策略依赖的能力归入已有 packages。不是把 shared 整体搬空，也不新增笼统的 shared 包。以下为当前实现和引用检查后的分类。

| 当前文件/目录（相对 W/shared） | 归属与本次处理 | 保留合同 / 验收 |
| --- | --- | --- |
| ui/image.tsx | 按 I-A 提取至 U/topui/image.tsx，旧路径转发 | 不另建第二份 Image；保留原生事件、尺寸、SSR 和 fallback 合同 |
| ui/alert-dialog-provider.tsx | 通用 Provider/useAlertDialog 提取至 packages/ui/src/providers/alert-dialog-provider.tsx；Web 保留默认文案适配和原导入入口 | 当前多个 CRUD 和账户菜单共用；Provider 与 hook 必须使用同一个 Context。保留 show/close、loading/disabled、size、异步确认/取消和 autoCloseOnConfirm；不能在迁移时顺便改变失败后的关闭行为。通用包接收默认文案，Web 适配保留原默认值；既有调用方翻译不动 |
| ui/client-mounted.tsx | 当前只服务 Web 的 admin/member shell，本次保留应用内 | 含明确的 SpinnerOverlay visible delay={300} 应用加载策略；不为假想 H5 用途新增通用 hydration 框架，不改变此前要求的加载反馈 |
| lib/image/image.ts | 通用 Canvas 裁剪/压缩机制提取至 packages/toolkit/src/image/image.ts，通过独立 ./image 子路径导出；Web 文件保留头像策略与兼容包装 | 当前账户裁剪、用户和租户上传均在使用。AVATAR_IMAGE_COMPRESSION_OPTIONS 留 Web；包装显式注入现有默认值和覆盖规则。保持尺寸取整、不放大、文件名/MIME/质量、坐标缩放、Blob 失败及 object URL 释放；不要在 UI 展示组件中耦合压缩上传 |
| lib/date、text、debounce、clipboard、persisted-state | 已是 toolkit 的转发入口，视为已共享；本次保留 | 不再搬迁，不复制实现，不为了去掉一行转发批量修改调用方 |
| api/http、api/object-storage、i18n | 底层机制已在对应 packages，保留 Web 的配置/实例/翻译适配 | HTTP client 注入 Web profile、session、错误处理和跳转；object-ref 注入 PUBLIC_OSS_URL；object-storage.api 注入 Web HTTP；i18n 注入消息和 Cookie 策略。不能把这些实例一起提升为跨应用单例 |
| lib/permission/permissions.ts | 当前服务 Web 权限访问层，本次保留 | 即使函数纯粹，也没有本轮核实的跨应用共同消费者；保留精确匹配和空集合语义，不制造新 permission 包 |
| lib/crypto/crypt.ts | 不整体提取到公共包，本次保留并记录独立审计候选 | 当前含密码、设备信息、压缩与多种加密辅助，多个调用方；必须逐方法核实协议及与 auth/http/toolkit 的重叠，不能把历史工具整体提升为推荐公共 API。本次不改密码编码、历史密文格式或密钥策略 |
| config、routing、i18n/messages 与应用服务端 locale 适配 | 留应用内 | 路由类型、跳转目标、env、消息和应用 Cookie 策略不是包级通用能力；已有 toolkit/return-to 纯解析继续复用 |

新增提取的实施约束：

- 先迁移内部机制，再让原 Web 入口转发或注入原默认策略；不同时全仓改导入。新消费者通过声明的包导出使用，禁止 packages 导入 Web 的 @/ 路径。
- Image 展示属于 topui；Provider 属于 ui/providers；无 React 展示的图像处理属于 toolkit，不能为了“都与图片有关”塞入 UI 组件目录。
- Canvas/Image/File 仅在浏览器函数执行时使用；模块导入不得触发 DOM 操作。图像处理用独立子路径，不从 toolkit 根入口引入无关首屏/服务端依赖。
- 不改压缩算法、不修正已有格式策略、不顺带扩大上传范围。若发现既有 MIME 或浏览器兼容问题，记录证据，作为单独行为修复评估。
- 提取验收：旧 Web 入口与新包入口行为一致；默认值与显式覆盖、异步回调次数和关闭状态不变；图像输出实际尺寸与文件属性、object URL 释放均检查。Canvas 像素/格式结果用浏览器验证，不能仅靠 jsdom mock 证明。
- 检查 ui/toolkit 的 exports、依赖声明和边界，执行受影响包及 Web/H5 类型检查。H5 不强行新增使用点，但共享包改动不得破坏其现有消费。

## 6. 执行顺序、验证与停止条件

| 阶段 | 交付 | 有界验收 |
| --- | --- | --- |
| P1 图片 | I-A～I-C 共享实现与已列调用点 | UI 包现有 Vitest/jsdom/Testing Library 新增聚焦 Image 测试；Web 慢图/坏图/换源和错误页浏览器检查；头像/H5、原生裁剪与签名缩放作为保留性回归 |
| P2 基础去重 | 六个 reui 转发，不改调用路径 | 聚焦导出一致性/关键 primitive 测试，UI/Web/H5 typecheck 与边界；不做无关组件升级 |
| P3 简单控件 | U-B 明确候选 | 点击/键盘/禁用/错误/回调次数与载荷；不提交真实通知、不改真实权限/密码；请求替身可验载荷，必须标明不是持久化验收 |
| P4 Dialog | 通用组件 + 三批消费者/例外记录 | 每批相关现有测试，浏览器开关/ESC/遮罩/焦点恢复/提交禁用；嵌套裁剪/缩放单独验证，不据单个弹窗推广全体 |
| P4-S shared 提取 | 第 5 节 AlertDialogProvider 与 Canvas 机制迁移；Image 已由 P1 完成 | Provider 异步确认/取消/失败、默认文案及 Context 一致性；三个图像处理消费者的输出与资源释放；包导出/边界与双端类型检查 |
| P5 收尾 | 同文件逐项记录通过/失败/保留项 | 审查 diff、应用类型、必要包边界；仅打包/SSR 风险实际变化时补对应构建。给出完成项、未完成项、原因与下一步，不重复要求“继续” |

验证基线：先记录受影响页面当前尺寸、交互和相关既有测试结果，保留原测试；失败须区分既有问题与本次回归，不删/跳过断言。浏览器复用已有服务和登录；Desktop 1280×720、H5 390×844，按涉及控件增加必要窄屏检查。图像错误用可控 404/延迟响应，不破坏真实资源，不向新图片服务发送签名 URL。

候选命令，按阶段使用而非每批全量执行：

- frontend 下 `pnpm --filter @ooiai/stackloom-ui test -- <实际测试文件>`、`pnpm --filter @ooiai/stackloom-ui typecheck`。
- frontend 下 Web/H5 各自 typecheck，`pnpm check:boundaries` 与 UI 的 check:boundaries；新增消息时跑对应 check:messages。
- 选取现有 Playwright 框架补图片/组件聚焦场景，不重建测试框架；图片缓存/SSR 用真实浏览器或 SSR 专项证明，不能只靠 fireEvent。
- 依赖去重不承诺包体缩小百分比；只有实际构建数据才能报告收益。图片成功加载默认不得新增 HTTP 请求，失败不自动无限重试；表单/查询 API 次数不得因包装组件增加。

实施结束标准：列出的图片问题解决；六组重复基础能力单源；明确可替换控件与普通 Dialog 完成且回归通过；特殊原生/嵌套保留项逐个有原因。不是“所有 HTML 标签都消失”。如需要改变正常布局、业务关闭规则、数据合同、安装图片服务或升级依赖，停止该扩展并列清授权事项，继续独立可完成项。

只在用户批准本方案后实施 P1→P2→P3→P4→P4-S→P5；P5 同时核对第 5 节各提取项与保留项。不在计划轮启动构建、服务、数据库测试或外部部署。时间不能用来跳过验收，也不承诺未经测量的性能提升。

## 7. 官方依据与本轮验证状态

- [TanStack Start 迁移说明](https://tanstack.com/start/latest/docs/framework/react/migrate-from-next-js)：图片处理服务须独立决策，不能将普通 img 包装当 Next optimizer。
- [Next Image](https://nextjs.org/docs/app/api-reference/components/image)：placeholder 与 onError 是不同能力，本方案不将加载占位误称自动失败替代图。
- [Base UI 版 Avatar](https://ui.shadcn.com/docs/components/base/avatar)、[Dialog](https://ui.shadcn.com/docs/components/base/dialog)、[Button](https://ui.shadcn.com/docs/components/base/button)、[Textarea](https://ui.shadcn.com/docs/components/base/textarea)、[Checkbox](https://ui.shadcn.com/docs/components/base/checkbox)、[Skeleton](https://ui.shadcn.com/docs/components/base/skeleton)：复用现有体系，匹配 Base UI 而非 Radix API。
- 本轮已通过 CLI docs 查询官方链接，未 add/apply/overwrite 项目组件。读取源码、资产元信息、组件配置/导出；六组重复由文件内容直接比较确认。
- 本轮未运行应用构建、业务测试、浏览器或数据库操作。计划文件完成后仅做文档路径及 whitespace 校验；任何方案中的验收均为未来实施门槛，不是当前已完成结果。

## 8. 批准后的实施记录

以上“本轮”指方案制定轮；本节记录随后获批的实施，不将计划检查冒充执行结果。

### 已实施

- P1：共享 Image 位于 packages/ui/src/components/topui/image.tsx，Web 原入口转发。加载 Skeleton、错误图标/自定义 fallback、空源、换源隔离、缓存检查、原生事件/ref、SSR 初始原图已实现。登录 SVG 补实际比例并保留 40px/576px 展示尺寸；ErrorState 接入共享能力。实际浏览器发现 inline-grid + w-auto 加载前宽度为 0，修正为由尺寸参数确定默认容器宽度/比例，响应式容器 class 可覆盖；复测通过。
- P2：button/input/select/separator/skeleton/spinner 六组 reui 实现转发 ui，全量命名导出和函数引用一致性测试通过。
- P3：忘记密码、邀请关闭/复制、账户关闭、权限父节点/root、通知条目操作使用现有 Button；两处通知正文使用 Textarea，显式保留固定 field-sizing；收件人 Checkbox 复用已有实现。邀请标题/描述关联和输入 label 关联已补齐，关闭控件复用既有 cancel 文案。
- P4：新增共享 Dialog 分离组合；迁移 11 个普通弹窗。相同遮罩及定位/边框/背景/阴影归共享层，原尺寸、圆角、内容排版、关闭控件、受控状态和 reset key 留业务层。官方 CLI dry-run 提示会覆盖 Button 并新增 cn 依赖，因此只参考已读取的 Base UI 源码组合，经 apply_patch 增加必要组件；未安装、覆盖或升级依赖。
- P4-S：AlertDialogProvider/useAlertDialog 位于 ui/providers，Web 保留默认文案适配；Canvas 裁剪/压缩位于 toolkit 的独立 ./image 子路径，Web 保留头像参数与兼容包装。不把浏览器处理引入 toolkit 根导出，不改现有格式算法和上传流程。
- P5：变更检查、聚焦验证及保留项记录完成；无自动提交、部署或数据库操作。

### 明确保留，不算漏改

- account-settings-dialog 的 DialogPrimitive 组合：父/子弹窗存在独立状态、z-[70]/z-[80] 及 ReactCrop 原生 img/ref；本次只改关闭 Button 和图像机制的导入链，保留嵌套与裁剪展示。没有宣称真实头像上传持久化已验证。
- storage-image-preview-dialog 的 DialogPrimitive/原生 img：既有 signedUrl key、错误提示、缩放层保持原样，未将签名 URL 发给第三方服务，也未引入新图片代理。
- AvatarImage/AvatarFallback、ClientMounted 的 300ms SpinnerOverlay、隐藏文件 input、H5 验证码 range、Web 配置/会话实例/路由/消息、权限和历史 crypto 工具均保留。

### 已验证证据

- 复用当前真实工作区 Web 服务 http://127.0.0.1:8606；已有 H5 服务工作目录也核对为本仓库 apps/h5，未停止或重启服务。
- Web Playwright：e2e/shared-ui.spec.ts + e2e/loading-overlay.spec.ts，共 18 项通过。包含实际登录 Logo/插画尺寸、错误页图片失败后恢复入口、慢图占位/失败/换源、11 个弹窗标题/宽度/ESC/焦点恢复、通知正文输入/忙碌禁用/草稿保留、收件人 label/Space 单次切换、确认 Provider 默认文案/回调、Canvas 实际输出及原 300ms 首屏遮罩。
- 浏览器使用项目 Desktop Chrome 默认视口；实际登录尺寸检查固定 1280×720。弹窗在测试 fixture 中挂载真实组件，数据与提交回调用替身；没有据此声称远端通知、密码、角色或权限持久化验收通过。
- UI Vitest：8 个测试文件、22 项通过，包括 Image 缓存/ref/events/换源/服务端原图输出、六组导出兼容；toolkit Node 测试 4 个文件通过，新增解码失败后 object URL 释放检查。Canvas 浏览器确认默认压缩 512×256 WebP、显式覆盖 100×50 PNG、裁剪 200×200 WebP 及文件名。
- UI/toolkit/Web/H5 typecheck 通过；应用与 UI 包边界通过；Web 消息目录校验通过；git diff --check 通过。
- Web 客户端及服务端生产构建通过。未启动生产服务或部署；H5 生产构建和真实登录后流程未运行。
- 上述 pnpm 检查日志报告 Node 26.0.0，仓库要求 24.14.0，出现 engine 警告；本次没有切换用户工具链。发布环境仍应按仓库锁定版本执行发布门槛。

新增测试和实现均在真实仓库内，未以 /tmp 代码代替项目代码。后续无需继续机械迁移特殊组件；若单独要求统一裁剪/缩放弹层，须另行验证其嵌套行为。

## 9. 当前纠正方案：受保护目录仅允许 shadcn add

依据当前 AGENTS.md 与用户明确要求，ui/reui/tremor 内仅允许 `pnpm dlx shadcn@latest add xxx` 写入。禁止手写、脚本、格式化工具改写，也不能把手写内容包装成临时 registry 借安装命令绕过限制。本节覆盖前文冲突方案，不修改用户的 AGENTS.md。

### R0：清理本任务既有越界改动（需要明确的一次性恢复授权）

当前限定目标：reui/button.tsx、input.tsx、select.tsx、separator.tsx、skeleton.tsx、spinner.tsx 六个任务修改，以及 ui/dialog.tsx、ui/compatibility.test.tsx 两个任务新增。tremor 没有任务改动。

- 恢复六个文件至任务开始时的内容，而非下载 latest 冒充恢复。操作前逐个核对基线与当前差异；存在用户并发修改时仅撤销本任务部分，不覆盖用户内容，不使用整目录回滚。
- 先把自定义 Dialog 组合及测试的适用部分放到允许的 topui/与包测试目录并修正应用引用，再清理本任务新增的两个受保护文件，避免留下悬空导入。
- 六组实现不再做函数引用单一化；其 identity 测试目标随去重需求取消而作废，保留必要的公开导出/行为检查。取消依据是用户改变了修改边界，不是测试失败。
- 上述恢复/清理本身也属于受保护目录写操作，不能假装 `add` 能安全删除测试文件或精确恢复历史字节。只有用户明确同意“仅撤销上述八个文件中的本任务改动”后才执行这一例外。未取得该授权时不改这些文件，也不宣称纠正完成；目录外独立工作可继续。
- 验收：六个原文件不再含本任务手写差异；两个越界新增文件已按授权处置；用户原有改动完整保留。

### R1：基础组件使用官方安装入口，禁止再手工定制

- 工作目录固定为 frontend/packages/ui，沿用现有 components.json 的 base-nova/mist/Base UI 与别名，不重建项目、不切换 preset。
- 只对任务真正缺少的官方 Dialog 使用 `pnpm dlx shadcn@latest add @shadcn/dialog --dry-run` 预览，再使用同一 add 命令安装。现有 Button/Input/Select 等不重新安装、不去重。
- 上一轮预览曾出现覆盖 Button、引入 cn 的提示；执行时重新核实，不能假定 CLI 版本或输出未变。已有文件覆盖提示选择保留；不使用全局 --overwrite、不升级无关依赖。如果无法单独添加 Dialog 而保持现有依赖文件，停止该安装并报告具体差异，不手修受保护生成文件绕过。
- 安装后的组件作为供应方代码只消费。不要手写修生成文件的 import、样式、类型，也不要让格式化工具扫描到它们。安装配置兼容问题先在允许的配置层查因，涉及扩大配置/依赖范围时单独说明。
- 验收：受保护目录后续写入只来自批准的 add 命令；生成差异仅含任务需要的组件及事先核实的必要内容。

### R2：定制组合放目录外，保留已完成的需求

- packages/ui/src/components/topui/image.tsx、providers/alert-dialog-provider.tsx、toolkit 图像处理及 Web 适配保留，不因目录纠正撤销这些功能。
- 新增/迁移 topui/dialog.tsx 负责本项目布局、遮罩、尺寸和原 DialogPopup 兼容组合。优先使用已安装组件的公开 API；官方组件没有独立 Popup 等必要组合点时，在 topui 内直接组合现有 Base UI primitive，不改官方源码，也不复制整套官方组件。
- 11 个普通弹窗改用 topui 对外入口；维持 Root 受控状态、标题描述、关闭按钮数量、焦点与草稿生命周期。裁剪/签名缩放两个特殊弹窗继续保留，不扩大改造。
- 自有测试放 topui/、ui 包 src/test/或应用 e2e，不能在受保护目录新增测试。ui/reui/tremor 的原有测试也不删除或修改。
- 验收：应用不再依赖本任务手写的 ui/Dialog；原 Image/fallback、表单控件、Provider、Canvas 提取需求仍有效，未引入跨应用依赖。

### R3：有界验收与交付

- 审查所有受保护路径 diff 与安装记录，区分一次性授权恢复和 CLI 安装；确认没有无关基础组件、主题或依赖变更。
- 运行受影响的 UI/Web/H5 类型和边界检查，以及纠正后仍适用的 Image、Dialog、Provider 与原加载遮罩测试。复测 11 个弹窗的开关/ESC/焦点/宽度、通知草稿和禁用；不提交真实通知、密码或权限变更。
- 原 18 项浏览器通过与生产构建记录不能直接作为新版本验收。包导出/构建解析变化时补 Web 构建；未改变的 Canvas 算法不重复做全量验证。
- 交付明确列出恢复文件、CLI 新增文件、目录外定制、通过项与未运行项。没有恢复授权或安装仍有冲突时明确标注未完成，不再报告全部完成。

执行顺序：R0 的引用安全适配与授权恢复 → R1 必要组件安装 → R2 完成目录外组合 → R3 验收。只需一次明确的纠正执行授权，不为各个普通步骤反复要求“继续”。本次修订轮仅改计划文档，未改业务代码或受保护目录。

## 10. 纠正执行结果

后续用户批准继续：仅排查并修正 CLI 配置兼容，重新预览后通过允许的 add 安装必要 Dialog；不覆盖现有 Button、不手改受保护生成文件。先核实 utils 别名对依赖解析的影响；预览仍引入异常依赖则不安装。配置及公开入口适配后执行类型、边界和直接回归。

调查纠正：官方 https://ui.shadcn.com/docs/changelog/2026-09-cn 明确最新 registry 使用 cn 包，add 会给旧项目安装该依赖；此前“错误 cn 依赖/别名问题”的判断撤回。临时 utils 别名试验无效，配置已恢复。继续执行的必要依赖范围仅包括 CLI 为 Dialog 添加的官方 cn，不迁移现有 clsx/tailwind-merge 或覆盖 Button，不使用 migrate 命令。

- R0 完成：逐个核对本任务转发文件内容后恢复六个 reui 文件；未使用目录级回滚。三个受保护目录的 `git diff --exit-code` 通过，限定目录 `git status --short` 无输出，包含未跟踪文件也无残留。用户 AGENTS.md 改动未触碰。
- 自定义 ui/dialog.tsx 移至 topui/dialog.tsx；ui/compatibility.test.tsx 移至 src/test/component-exports.test.tsx，内容可在新路径恢复查看，没有丢弃。取消不再成立的函数引用相等目标，保留两组公开导出的存在及函数类型检查。
- R2 完成：11 个 Web 弹窗引用改为 components/topui/dialog，应用不再引用被清理的 components/ui/dialog。Image、Provider、toolkit 和既有业务行为保持。
- R1 未执行安装：在 frontend/packages/ui 使用允许的 `pnpm dlx shadcn@latest add @shadcn/dialog --dry-run` 重新预览，结果仍为新增 Dialog、覆盖现有 Button、添加 cn 依赖。没有运行实际安装或 --overwrite，没有手改生成文件或修改配置掩盖此问题。topui 当前直接组合既有 Base UI primitive，不依赖尚未安装的官方 Dialog。继续官方安装需要先解决并核实 CLI 配置/依赖解析兼容问题。
- R3 已完成当前纠正版验收：UI 8 个测试文件/22 项通过；UI/Web/H5 typecheck、应用/UI 包边界、git diff --check 通过。Web 客户端/服务端生产构建通过。
- 重新运行 Web shared-ui 与 loading-overlay 两组 Playwright，共 18 项通过（19.1 秒），覆盖图片、11 个普通弹窗、焦点/ESC/尺寸、通知草稿/禁用、收件人切换、确认 Provider、Canvas 和加载遮罩。沿用本地服务及替身，不提交真实业务数据；不是重复引用旧版结果。
- 没有提交、部署、修改后端或数据库。没有新增依赖、没有改动 lockfile。官方组件安装仍是明确未完成项，不能把当前功能正常等同于官方安装完成。

## 11. 官方安装完成及最终验收

- 原因已核实：cn 是最新 shadcn 官方 registry 的必要依赖，不是本项目别名异常。依据为官方 [September 2026 - cn](https://ui.shadcn.com/docs/changelog/2026-09-cn)。此前将 cn 视为错误依赖的判断撤回；无效的 utils 别名试验已恢复，components.json 无最终差异。
- 在 frontend/packages/ui 仅使用 `pnpm dlx shadcn@latest add @shadcn/dialog` 实际安装。Button 覆盖提示明确选择 no；CLI 报告 Created 1 file / Skipped button.tsx。没有使用 --overwrite 或 migrate。
- 受保护目录内唯一新增为 CLI 生成的 ui/dialog.tsx；安装后没有手改或格式化，SHA-256 为 d6a35e7205769dc2e9688dd140fb9fa71e97bd6aca6e57036afa39583a9f47fd。reui、tremor 和既有 ui/Button 无差异。
- UI package.json 仅新增 cn（声明 ^0.3.0，lock 固定 0.3.0）；lockfile 仅保留对应 importer/package/snapshot，共 10 行。CLI 造成的无关 package.json 格式和 eslint 元数据变更已在非受保护文件内撤销，未升级其他依赖。
- topui/dialog 复用官方 Dialog/Trigger/Portal/Close 公开接口。原排版、遮罩、独立 Popup 仍在 topui 中组合 Base UI，避免官方默认 Title 行高和默认 Content 布局改变当前页面。业务仍走 topui 入口。
- 安装后重新验证：UI 8 个文件/22 项测试通过；UI/Web/H5 typecheck、应用/UI 包边界、git diff --check 通过；Web 客户端和服务端生产构建通过。
- 浏览器重新运行 shared-ui 与 loading-overlay，共 18 项通过（24.5 秒），不是沿用安装前证据。未提交真实通知、密码或权限变更；未部署或自动提交。
- 当前纠正及安装范围已完成，没有待安装阻塞；后续受保护源码变更继续仅允许规定的 shadcn add 命令。
