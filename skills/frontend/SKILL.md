---
name: frontend
description: Use for StackLoom Web, H5 and shared pnpm package changes or reviews, including TanStack Start routing, React features, UI composition and app serving.
---

# StackLoom frontend

Identify the owning app or package before editing. Follow the matching reference below. For shared behavior, inspect both apps' actual imports, mounted providers and adapters.

## Load by concern

| Concern | Reference |
| --- | --- |
| Toolchain, dependency changes, peer compatibility and package checks | [dependencies](rules/dependencies.md) |
| App/package ownership and exports | [monorepo](rules/monorepo.md) |
| Layers, public APIs, routes and controllers | [architecture](rules/architecture.md) |
| File routes, auth layouts, URL state, scaffolding and SSR | [routing](rules/routing.md) |
| Mobile flow, session verification and SSR | [H5](rules/h5.md) |
| HTTP APIs, query state, error handling | [stores and APIs](rules/stores.md) |
| DTOs, IDs and form types | [types](rules/types.md) |
| App messages, locale loading and errors | [i18n](rules/i18n.md) |
| Signin/captcha/tenant-selection changes | [signin](rules/signin.md) |
| Utilities, navigation and permissions | [utilities](rules/lib-utils.md) |
| UI structure and interaction | [UI guidance](UI-SKILL.md) |
| Shared primitives / wrappers / presentation | [shadcn](rules/shadcn.md), [reui](rules/reui.md), [topui](rules/topui.md), only as affected |
| Storage browser, STS, uploader and object references | [storage](rules/storage.md) |
| Monitor, cluster and observability pages | [monitoring](../backend/rules/monitoring.md) |
| Log explorer, retention settings and read-back | [logging pages](rules/logging-pages.md) |
| Vite env, Docker, proxy and production server | [runtime](rules/runtime.md) |

## Follow the affected behavior

- **Web** — From `frontend/apps/web/src/routes/_admin/upms/users.tsx` follow `UsersPage` through `features/user-management/` to the query, API and view. Separate URL state, Query data, TanStack Form values and transient UI. Check [pagination](rules/routing.md) and [grid behavior](rules/reui.md) together when either changes.
- **H5** — Start at `frontend/apps/h5/src/routes/_authenticated/route.tsx` for a protected link. Follow `entities/session/` and `shared/api/h5-runtime.ts`. Keep controlled signin and Zod validation local. Test [return paths and mobile interaction](rules/h5.md) using the H5 target.
- **Transport** — Compare Web `frontend/apps/web/src/shared/api/http/client.ts` with H5's runtime before changing shared packages. Trace [Axum groups and DTOs](../backend/rules/api-http.md) for wire changes. Keep app messages, redirects and session instances separate.
- **UI** — Inspect [installed components](UI-SKILL.md) first. Root AGENTS.md protects `ui`, `reui` and `tremor`. Only the [permitted shadcn add command](rules/shadcn.md) can write there. Compose feature changes in the owning slice.

Use the affected package's declared checks. For import changes distinguish the app checker from [workspace architecture checks](rules/monorepo.md). For runtime changes distinguish dev, built server and gateway behavior.
