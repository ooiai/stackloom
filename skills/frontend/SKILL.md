---
name: frontend
description: Develop or review StackLoom Web, H5 and shared frontend packages, including TanStack Start routes, app state, UI, i18n and frontend runtime configuration.
---

# StackLoom frontend

Use repository AGENTS.md for scope, plans, permissions and verification. Both applications use TanStack Start/Vite, React, TypeScript and Tailwind. Read the current package manifests and owning implementation; old Next.js guides are not the architecture.

## Load by concern

| Concern | Reference |
| --- | --- |
| App/package ownership and exports | [monorepo](rules/monorepo.md) |
| Layers, public APIs, routes and controllers | [architecture](rules/architecture.md) |
| Mobile flow, session verification and SSR | [H5](rules/h5.md) |
| HTTP APIs, query state, error handling | [stores and APIs](rules/stores.md) |
| DTOs, IDs and form types | [types](rules/types.md) |
| App messages, locale loading and errors | [i18n](rules/i18n.md) |
| Signin/captcha/tenant-selection changes | [signin](rules/signin.md) |
| Utilities, navigation and permissions | [utilities](rules/lib-utils.md) |
| UI structure and interaction | [UI guidance](UI-SKILL.md) |
| Shared primitives / wrappers / presentation | [shadcn](rules/shadcn.md), [reui](rules/reui.md), [topui](rules/topui.md), only as affected |
| Log explorer pages | [logging pages](rules/logging-pages.md) |
| Vite env, Docker, proxy and production server | [runtime](rules/runtime.md) |

## Current source anchors

- Web CRUD: `frontend/apps/web/src/features/user-management/`; tree/detail: `dictionary-management/` under the same feature root.
- Web auth: `frontend/apps/web/src/features/authentication/`; shells: `frontend/apps/web/src/widgets/`.
- Web configured transport: `frontend/apps/web/src/shared/api/http/client.ts`.
- H5 auth/account/inbox: `frontend/apps/h5/src/features/`; session: `frontend/apps/h5/src/entities/session/`; runtime factory: `frontend/apps/h5/src/shared/api/h5-runtime.ts`.
- Shared contracts: `frontend/packages/auth/`, `http/`, `i18n/`, `object-storage/`; shared UI: `frontend/packages/ui/`.
- Enforced import rules: `frontend/scripts/check-app-boundaries.mjs` and each app's architecture checks.

Keep routes thin, APIs and contracts in their owning slices, orchestration in model/controller code and UI in views. Do not require a fixed number of hooks/components or reintroduce global stores/types directories. Web and H5 share mechanics, not runtime instances, messages or application policy.

Web CRUD uses TanStack Form; current H5 signin uses controlled state and Zod. Preserve the owning form mechanism unless changing it is part of the task. Use app-specific verification from AGENTS.md; shared package changes require considering both consumers.
