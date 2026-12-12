# Frontend 依赖升级方案

2026-12-12 核对。范围覆盖 frontend 根、Web、H5 和 8 个共享包。下表把 66 个外部直接依赖去重，版本来自各 importer 的 pnpm 锁文件，升级目标来自 npm 官方 registry 的 latest 元数据。内部 workspace 包随源码一起验证。本次按用户确认的新范围执行实际升级、锁文件解析及双端回归。

## 实施与验收

| 范围 | 实施 | 验收 |
| --- | --- | --- |
| 运行环境 | Node 26.15.0 LTS、pnpm 12.29.0。Web 和 H5 的 builder 继承各自 deps 阶段，继承共享包的 pnpm 链接。 | 严格 peer 冻结离线安装通过。两个独立生产镜像均在禁用外网的容器内启动，登录页及静态资源返回 HTTP 200。 |
| 路由与编译 | React/DOM 19.3.1、Start 1.170.1、Router 1.171.0、生成器 1.169.1、Vite 8.4.2。两个应用各自维护目录路由和生成树，共用隔离的路由检查。 | 两端类型、路由、消息、架构和生产构建通过。H5 生产处理器 3 项通过。桌面 Chrome 32 条和手机 Chrome 9 条回归通过。 |
| 共享协议 | pako 3 自带类型，使用 `toText: true` 解压文本。Axios 在响应拦截器解包后对外提供原有泛型接口。 | 共享 HTTP、认证和对象存储测试通过。pako 与 Node zlib 双向解压 UTF-8 数据通过。 |
| UI | 用 shadcn 安装 ReUI 的 Table v9 组件和 Day Picker v10 日历。保留旧表格模块的公共路径，迁移 Web 表格的 feature、列类型和受控分页。Lucide 使用公开的单图标入口。 | UI 组件测试、图标体积门槛、日历选日及切月通过。用户管理页验证了行操作、翻页后的 URL、请求偏移和上一页。 |
| 静态工具 | 应用与共享库使用 TypeScript 7.0.2。typescript-eslint 8.75.0 要求 TypeScript <6.1，仅 ESLint 配置包使用 6.0.3。ESLint 10.17.0 通过官方 @eslint/compat 2.1.1 加载 React 插件，pnpm 的 peer 例外仅限该插件及已验证的 ESLint 版本。 | 有 typecheck 和 test 命令的 8 个 workspace 均通过。Web、H5 和其余定义 lint 的包通过；共享 UI 官方表格源码有 37 个 lint 错误、12 个警告，按约定保留源码与规则。 |
| 工具与其他依赖 | 其余直接依赖版本见下表。crypto-js 4.2.0 仍为 latest，发布者已标为 deprecated。 | 两端使用现有测试框架，Prettier 的 Tailwind 样式路径和 Web 格式检查已核对。 |

[Node 发布记录](https://nodejs.org/dist/index.json) · [ReUI Data Grid](https://reui.io/docs/components/base/data-grid) · [ESLint 兼容工具](https://www.npmjs.com/package/@eslint/compat)

## 直接依赖清单

“声明位置”均相对 frontend。相同包在多处直接声明时共用一行。latest 为核对时的发布标签。每个包名链接到 npm 官方固定版本。

| 依赖 | 当前锁定 | npm latest | 声明位置 |
| --- | --- | --- | --- |
| [@aws-sdk/client-s3](https://registry.npmjs.org/@aws-sdk%2Fclient-s3/3.1189.0) | 3.1030.0 | 3.1189.0 | packages/object-storage |
| [@aws-sdk/lib-storage](https://registry.npmjs.org/@aws-sdk%2Flib-storage/3.1189.0) | 3.1043.0 | 3.1189.0 | packages/object-storage |
| [@base-ui/react](https://registry.npmjs.org/@base-ui%2Freact/1.9.0) | 1.4.0 | 1.9.0 | apps/web, packages/ui |
| [@dnd-kit/core](https://registry.npmjs.org/@dnd-kit%2Fcore/6.3.1) | 6.3.1 | 6.3.1 | packages/ui |
| [@dnd-kit/modifiers](https://registry.npmjs.org/@dnd-kit%2Fmodifiers/9.0.0) | 9.0.0 | 9.0.0 | packages/ui |
| [@dnd-kit/sortable](https://registry.npmjs.org/@dnd-kit%2Fsortable/10.0.0) | 10.0.0 | 10.0.0 | packages/ui |
| [@dnd-kit/utilities](https://registry.npmjs.org/@dnd-kit%2Futilities/3.2.2) | 3.2.2 | 3.2.2 | packages/ui |
| [@eslint/js](https://registry.npmjs.org/@eslint%2Fjs/10.0.1) | 9.39.4 | 10.0.1 | packages/eslint-config |
| [@fingerprintjs/fingerprintjs](https://registry.npmjs.org/@fingerprintjs%2Ffingerprintjs/5.3.0) | 5.2.0 | 5.3.0 | apps/web |
| [@number-flow/react](https://registry.npmjs.org/@number-flow%2Freact/0.6.2) | 0.6.0 | 0.6.2 | apps/web |
| [@playwright/test](https://registry.npmjs.org/@playwright%2Ftest/1.66.0) | 1.62.1 | 1.66.0 | apps/h5, apps/web |
| [@tabler/icons-react](https://registry.npmjs.org/@tabler%2Ficons-react/3.57.0) | 3.41.1 | 3.57.0 | apps/web |
| [@tailwindcss/vite](https://registry.npmjs.org/@tailwindcss%2Fvite/4.3.5) | 4.2.2 | 4.3.5 | apps/h5, apps/web |
| [@tanstack/react-form](https://registry.npmjs.org/@tanstack%2Freact-form/1.33.6) | 1.29.0 | 1.33.6 | apps/web |
| [@tanstack/react-query](https://registry.npmjs.org/@tanstack%2Freact-query/5.108.7) | 5.99.2 | 5.108.7 | apps/h5, apps/web |
| [@tanstack/react-router](https://registry.npmjs.org/@tanstack%2Freact-router/1.171.0) | 1.170.24 | 1.171.0 | apps/h5, apps/web |
| [@tanstack/react-start](https://registry.npmjs.org/@tanstack%2Freact-start/1.170.1) | 1.168.41 | 1.170.1 | apps/h5, apps/web |
| [@tanstack/react-table](https://registry.npmjs.org/@tanstack%2Freact-table/9.3.1) | 8.21.3 | 9.3.1 | apps/web, packages/ui |
| [@tanstack/react-virtual](https://registry.npmjs.org/@tanstack%2Freact-virtual/3.14.34) | 3.13.24 | 3.14.34 | packages/ui |
| [@tanstack/router-plugin](https://registry.npmjs.org/@tanstack%2Frouter-plugin/1.170.1) | 1.168.28 | 1.170.1 | apps/h5, apps/web |
| [@testing-library/jest-dom](https://registry.npmjs.org/@testing-library%2Fjest-dom/8.0.0) | 7.0.0 | 8.0.0 | packages/ui |
| [@testing-library/react](https://registry.npmjs.org/@testing-library%2Freact/16.3.3) | 16.3.2 | 16.3.3 | packages/ui |
| [@types/crypto-js](https://registry.npmjs.org/@types%2Fcrypto-js/4.2.2) | 4.2.2 | 4.2.2 | packages/auth, packages/http, packages/object-storage, packages/toolkit |
| [@types/node](https://registry.npmjs.org/@types%2Fnode/26.6.12) | 25.6.0 | 26.6.12 | apps/h5, apps/web, packages/auth, packages/http, packages/i18n, packages/object-storage, packages/toolkit |
| [@types/pako](https://registry.npmjs.org/@types%2Fpako/3.0.0) | 2.0.4 | 删除，pako 3 自带类型 | packages/http |
| [@types/react](https://registry.npmjs.org/@types%2Freact/19.3.3) | 19.2.14 | 19.3.3 | apps/h5, apps/web, packages/i18n, packages/toolkit, packages/ui |
| [@types/react-dom](https://registry.npmjs.org/@types%2Freact-dom/19.3.0) | 19.2.3 | 19.3.0 | apps/h5, apps/web, packages/i18n, packages/ui |
| [@vitejs/plugin-react](https://registry.npmjs.org/@vitejs%2Fplugin-react/6.3.1) | 6.0.5 | 6.3.1 | apps/h5, apps/web |
| [axios](https://registry.npmjs.org/axios/1.22.0) | 1.15.1 | 1.22.0 | apps/web, packages/http |
| [class-variance-authority](https://registry.npmjs.org/class-variance-authority/0.7.1) | 0.7.1 | 0.7.1 | packages/ui |
| [clsx](https://registry.npmjs.org/clsx/2.1.1) | 2.1.1 | 2.1.1 | packages/ui |
| [cn](https://registry.npmjs.org/cn/0.5.2) | 0.3.0 | 0.5.2 | packages/ui |
| [crypto-js](https://registry.npmjs.org/crypto-js/4.2.0) | 4.2.0 | 4.2.0 | apps/web, packages/auth, packages/http, packages/object-storage, packages/toolkit |
| [date-fns](https://registry.npmjs.org/date-fns/4.4.0) | 4.1.0 | 4.4.0 | apps/web |
| [dayjs](https://registry.npmjs.org/dayjs/1.11.23) | 1.11.20 | 1.11.23 | apps/web, packages/toolkit |
| [esbuild](https://registry.npmjs.org/esbuild/0.28.2) | 0.28.2 | 0.28.2 | packages/ui |
| [eslint](https://registry.npmjs.org/eslint/10.17.0) | 9.39.4 | 10.17.0 | apps/h5, apps/web, packages/eslint-config, packages/http, packages/i18n, packages/object-storage, packages/toolkit, packages/ui |
| [eslint-plugin-react](https://registry.npmjs.org/eslint-plugin-react/7.37.5) | 7.37.5 | 7.37.5 | packages/eslint-config |
| [eslint-plugin-react-hooks](https://registry.npmjs.org/eslint-plugin-react-hooks/7.1.1) | 7.1.1 | 7.1.1 | packages/eslint-config |
| [globals](https://registry.npmjs.org/globals/17.15.0) | 16.5.0 | 17.15.0 | packages/eslint-config |
| [jsdom](https://registry.npmjs.org/jsdom/31.2.0) | 30.0.1 | 31.2.0 | apps/h5, packages/ui |
| [lodash-es](https://registry.npmjs.org/lodash-es/4.18.1) | 4.18.1 | 4.18.1 | apps/web |
| [lucide-react](https://registry.npmjs.org/lucide-react/1.91.0) | 1.8.0 | 1.91.0 | apps/web, packages/ui |
| [pako](https://registry.npmjs.org/pako/3.0.3) | 2.1.0 | 3.0.3 | apps/web, packages/http |
| [pinyin-pro](https://registry.npmjs.org/pinyin-pro/3.29.5) | 3.28.1 | 3.29.5 | apps/web |
| [prettier](https://registry.npmjs.org/prettier/3.10.2) | 3.8.3 | 3.10.2 | apps/h5, apps/web |
| [prettier-plugin-tailwindcss](https://registry.npmjs.org/prettier-plugin-tailwindcss/0.8.1) | 0.7.2 | 0.8.1 | apps/h5, apps/web |
| [rc-slider-captcha](https://registry.npmjs.org/rc-slider-captcha/1.9.0) | 1.9.0 | 1.9.0 | apps/web |
| [react](https://registry.npmjs.org/react/19.3.1) | 19.2.5 | 19.3.1 | apps/h5, apps/web, packages/i18n, packages/toolkit, packages/ui |
| [react-day-picker](https://registry.npmjs.org/react-day-picker/10.0.2) | 9.14.0 | 10.0.2 | apps/web, packages/ui |
| [react-dom](https://registry.npmjs.org/react-dom/19.3.1) | 19.2.5 | 19.3.1 | apps/h5, apps/web, packages/ui |
| [react-image-crop](https://registry.npmjs.org/react-image-crop/11.1.2) | 11.0.10 | 11.1.2 | apps/web |
| [react-medium-image-zoom](https://registry.npmjs.org/react-medium-image-zoom/5.4.9) | 5.4.5 | 5.4.9 | apps/web |
| [recharts](https://registry.npmjs.org/recharts/3.11.3) | 3.8.0 | 3.11.3 | apps/web, packages/ui |
| [shadcn](https://registry.npmjs.org/shadcn/4.24.1) | 4.3.0 | 4.24.1 | packages/ui |
| [sonner](https://registry.npmjs.org/sonner/2.0.8) | 2.0.7 | 2.0.8 | apps/web, packages/ui |
| [tailwind-merge](https://registry.npmjs.org/tailwind-merge/3.7.3) | 3.5.0 | 3.7.3 | packages/ui |
| [tailwindcss](https://registry.npmjs.org/tailwindcss/4.3.5) | 4.2.2 | 4.3.5 | apps/h5, apps/web, packages/ui |
| [turbo](https://registry.npmjs.org/turbo/2.11.14) | 2.10.9 | 2.11.14 | . |
| [tw-animate-css](https://registry.npmjs.org/tw-animate-css/1.4.0) | 1.4.0 | 1.4.0 | packages/ui |
| [typescript](https://registry.npmjs.org/typescript/7.0.2) | 5.9.3 | 7.0.2 | apps/h5, apps/web, packages/auth, packages/http, packages/i18n, packages/object-storage, packages/toolkit, packages/ui |
| [typescript-eslint](https://registry.npmjs.org/typescript-eslint/8.75.0) | 8.58.2 | 8.75.0 | packages/eslint-config |
| [vite](https://registry.npmjs.org/vite/8.4.2) | 8.2.1 | 8.4.2 | apps/h5, apps/web |
| [vitest](https://registry.npmjs.org/vitest/5.1.2) | 4.1.10 | 5.1.2 | apps/h5, packages/ui |
| [zod](https://registry.npmjs.org/zod/4.6.7) | 4.3.6 | 4.6.7 | apps/h5, apps/web |
| [zustand](https://registry.npmjs.org/zustand/5.1.0) | 5.0.12 | 5.1.0 | apps/web |

## 新增直接依赖与验收边界

- 根 workspace 新增 `@tanstack/router-generator@1.169.1`，两端使用同一生成器核对路径。
- ESLint 配置包新增 `@eslint/compat@2.1.1` 与解析器专用 `typescript@6.0.3`。工作区编译器为 7.0.2。
- 浏览器回归使用隔离的测试接口。真实业务后端、真实对象存储写入及生产部署未验证。
