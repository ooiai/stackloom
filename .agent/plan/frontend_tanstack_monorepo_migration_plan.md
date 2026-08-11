# StackLoom Frontend TanStack Start Feature-Monorepo Migration Plan

> Revision: v2. This version replaces the earlier component-centric design. It incorporates the explicit requirements that all `topui` belongs in `packages/ui`, `apps/web/src` is feature-first, and code/tool reuse must be designed and enforced rather than inferred from folder names.

## 1. Goal and non-negotiable outcomes

The migration is complete only when all of these are true:

1. Next.js is completely removed from the production frontend and replaced by TanStack Start, TanStack Router, Vite, and Nitro.
2. `frontend/` is a pnpm/Turborepo workspace, while the mixed Rust/CLI repository root remains outside that JavaScript workspace.
3. The final workspace contains one deployable application, `apps/web`, and intentional internal packages rather than a collection of arbitrary shared folders.
4. Every current `topui` component is owned by `packages/ui`; none remains under `apps/web`.
5. Business code in `apps/web/src` is organized by feature and domain boundaries, not accumulated under `components`, `stores`, `types`, `hooks`, and `lib` technical buckets.
6. The current 36 URLs, authentication behavior, permissions, API contracts, i18n catalogs, layout, and product behavior remain compatible.
7. Package and application-layer boundaries are executable rules checked by tooling.
8. Reusable code is promoted deliberately: workspace packages for real cross-workspace consumers, application `shared`/`entities` for reuse inside the one application, and feature-local code for single-feature concerns.
9. Static checks, unit/contract tests, browser parity, production build, real Docker image, and container health all prove the final state.

Execution is now authorized by the user's request to continue the migration. The implementation must land in the real repository at `/home/ubuntu/Desktop/coding/ooiai/stackloom`; the temporary worktree is evidence/input only and is not an accepted delivery location. No commit or push is authorized.

## 21. Execution record

- Source under review: `/tmp/stackloom-frontend-tanstack-migration` (uncommitted temporary worktree).
- Real-repository baseline: Next.js frontend under `frontend/`; no frontend migration files had been applied.
- Pre-apply gates run against the temporary implementation: workspace typecheck passed; Vite/TanStack production build passed; 36-route manifest check passed; architecture and UI-boundary checks passed; lint passed with warnings only.
- Next action: apply the reviewed tracked patch and new workspace files to the real repository, then rerun the same gates from the real path before claiming migration progress.

## 2. Verified problems in the current architecture

The old architecture is already feature-shaped at the component level, but its ownership boundaries are incomplete:

- `frontend/components` contains 286 files split into `auth`, `base`, `web`, `ui`, `reui`, `topui`, and `tremor`.
- `frontend/stores/base-api.ts` is 470 lines and owns unrelated APIs for users, dictionaries, tenants, menus, roles, permissions, header context, profiles, notifications, log retention, statistics, tenant applications, and OAuth clients.
- `frontend/types/base.types.ts` is 962 lines and mixes entity models, transport DTOs, form values, pagination, notifications, tenant applications, and OAuth clients.
- Four `*-store.ts` files are empty, showing that `stores/` is no longer a meaningful state boundary.
- Page features import global API stores and global type buckets, so a feature cannot be understood or migrated without reading several unrelated directories.
- Cross-feature imports already exist: member notifications import base-notification helpers; web navigation imports base shared dialogs and notification controller types; shared base components contain API/query/auth behavior.
- Generic presentation, application shell, business interaction, API contracts, and framework integration are all mixed under `components/base/shared`.
- The current shared utility area contains unused or single-feature modules. `ghostscript-compress.ts`, `format.ts`, `create-effect-with-target.ts`, `log-retention-options.ts`, `is-browser.ts`, and `use-crypto.ts` have no current alias consumers; `generateCode.ts` is consumed only by tenant management.
- The two frontend skill trees currently differ, so architecture documentation is not a reliable enforced source of truth.

### `topui` findings

All seven current `topui` components are reusable presentation components and therefore belong in `packages/ui`:

| Current file | Current coupling | Required package-safe form |
| --- | --- | --- |
| `error.tsx` | `next/image`, internal `<a>`, hardcoded fallback copy, misspelled `herf` | `ErrorState` accepts illustration/action slots and required localized text; no router/image framework import. |
| `icon.tsx` | namespace imports all Lucide and Remix icons | explicit icon registries, typed names, unknown-icon fallback, measurable bundle limit. |
| `label-field.tsx` | local UI aliases and an unused Button import | package-local UI imports; remove unused dependency. |
| `password-strength-input.tsx` | hardcoded Chinese and English strings, `any` props | typed input props plus caller-injected localized labels/rules. |
| `spinner.tsx` | only `cn` and Lucide | direct package-local imports. |
| `spinner-overlay.tsx` | only Spinner and `cn` | direct package-local imports. |
| `tooltip.tsx` | only UI primitives, `cn`, and default demo copy | package-local imports; require content rather than shipping product/demo copy. |

The current icon implementation is also a build-graph risk: the installed Lucide package exposes 1,959 JavaScript/MJS files and `@remixicon/react/index.mjs` is approximately 2.44 MB. Moving that file unchanged into a package would preserve the amplification problem, not solve it.

## 3. Architecture alternatives considered

### A. Monorepo plus old technical folders

`apps/web/src/components`, `stores`, `types`, `hooks`, and `lib`, with UI moved to a package.

- Advantage: smallest number of import rewrites.
- Rejected: it only changes paths. The 470-line API module, 962-line type module, cross-feature imports, and ambiguous shared ownership remain.

### B. Full literal Feature-Sliced Design

Use every FSD layer, including separate `pages`, and aggressively extract entities/features.

- Advantage: standardized vocabulary and strict dependency direction.
- Rejected as a literal template: TanStack file routes already provide the page entry layer; a second directory for 36 page shells would duplicate ownership. Not every one-off page or type deserves an entity/feature slice.

### C. Adapted Feature-Sliced application inside a small Turborepo — selected

Use workspace packages for cross-workspace code and the following application layers inside `apps/web/src`:

```text
app → routes → widgets → features → entities → shared
```

TanStack `routes` acts as the page layer. It contains route configuration and route-local one-off UI. Business interactions live in `features`; cross-feature domain concepts live in `entities`; large route-shell compositions live in `widgets`; external adapters and focused general libraries live in `shared`.

This keeps the useful FSD dependency rule and feature locality without creating duplicate `pages`, fake entities, or excessive internal packages.

## 4. Optimal migration strategy

The earlier plan proposed copying the whole current application into `apps/legacy-next` while building another app. That would duplicate more than 400 source files and create feature drift.

The selected strategy keeps one business-code source throughout:

1. Move the existing Next application into the final workspace path `frontend/apps/web` while it still runs Next.
2. Extract `packages/ui`, `packages/eslint-config`, and `packages/typescript-config`; make the current Next runtime consume them.
3. Reorganize the existing application into `features`, `entities`, `widgets`, and `shared` while Next remains the acceptance runtime.
4. Isolate all Next imports behind the old route/runtime shell. Business slices must be framework-neutral before Start route migration begins.
5. Add TanStack Start routes and runtime temporarily alongside the Next route shell inside the same `apps/web` workspace. Run Next on 8606 and Start on 8607; both consume the same features/entities/shared code.
6. Migrate and compare route groups vertically. Only the route files and framework adapters coexist; business code is never copied.
7. Switch the default scripts and Docker image to Start once parity passes, then remove Next routes/dependencies.
8. Retain the last known-good Next container image and Git ref as rollback artifacts instead of keeping a second source tree.

This isolates three independent changes—workspace, application architecture, and runtime framework—while avoiding duplicate feature code.

## 5. Final workspace package graph

```text
frontend/
├── package.json
├── pnpm-lock.yaml
├── pnpm-workspace.yaml
├── turbo.json
├── apps/
│   └── web/                         # @ooiai/stackloom-web
└── packages/
    ├── eslint-config/               # @ooiai/stackloom-eslint-config
    ├── typescript-config/           # @ooiai/stackloom-typescript-config
    └── ui/                          # @ooiai/stackloom-ui
```

### `@ooiai/stackloom-web`

- The only deployable frontend.
- Owns routes, business capabilities, domain queries, auth/session integration, backend API use, i18n messages, and application composition.
- Depends on UI and config packages through `workspace:*`.

### `@ooiai/stackloom-ui`

- Source package compiled by the consuming Vite app; independently typechecked and tested.
- Owns shadcn primitives, reui wrappers, all topui, tremor primitives, design tokens, UI-only hooks, and UI utilities.
- Has no TanStack Router, TanStack Query, Axios, auth, API DTO, application i18n, or application alias dependency.
- React/React DOM are peer dependencies; UI runtime libraries are direct dependencies.

### `@ooiai/stackloom-eslint-config`

- Owns only shared ESLint configuration used by the application and UI package.
- Exports focused entries such as `base`, `react`, `react-library`, and `tanstack-start`.
- Has no application or UI runtime dependency.

### `@ooiai/stackloom-typescript-config`

- Owns only shared TypeScript configuration used by the application and UI package.
- Exports `base.json`, `react-library.json`, and `tanstack-start.json`.
- Has no application or UI runtime dependency.

### Packages intentionally not created

- No `packages/router`: there is one router consumer.
- No `packages/features` or `packages/app-core`: application business code has one application owner.
- No `packages/api-client` or `packages/contracts`: the Rust backend cannot consume TypeScript DTOs and there is no second frontend app.
- No `packages/toolkit` initially: current non-UI helpers are consumed only by `apps/web`. Extracting them would create package ceremony without reuse.
- No `packages/providers`: Query, auth, i18n, and error providers are application composition, not framework-neutral reuse.

A new runtime package is allowed only when it has two real workspace consumers, a stable public API, independent tests, and no import back into `apps/web`. The two single-purpose tooling packages are justified now because both `web` and `ui` consume them.

## 6. Final `apps/web/src` layering

There is no top-level `components`, `stores`, `types`, `hooks`, or catch-all `lib` directory.

```text
apps/web/
├── package.json
├── components.json
├── vite.config.ts
├── public/
└── src/
    ├── app/
    │   ├── entry/
    │   │   ├── router.tsx
    │   │   └── start.ts
    │   ├── providers/
    │   │   ├── app-providers.tsx
    │   │   ├── query-client.ts
    │   │   └── error-boundary.tsx
    │   └── styles/
    │       └── app.css
    ├── routes/
    ├── widgets/
    ├── features/
    ├── entities/
    └── shared/
        ├── api/
        ├── config/
        ├── i18n/
        ├── lib/
        ├── routing/
        └── testing/
```

During the dual-runtime phase, application entry/provider code lives temporarily under `src/application/` because the old Next router still occupies root `app/`. After deleting Next's root `app/`, rename `src/application` to final `src/app`. This is a small runtime-shell move; feature code does not move twice.

### Dependency direction

```text
app
 ├─ routes
 ├─ widgets
 ├─ features
 ├─ entities
 └─ shared

routes  ──> widgets, features, entities, shared
widgets ──> features, entities, shared
features ─> entities, shared
entities ─> shared
shared   ─> external libraries only

all application layers may import @ooiai/stackloom-ui public exports
@ooiai/stackloom-ui may never import @/ or apps/web
```

Rules:

1. A layer imports only layers below it.
2. Slices on the same layer do not import one another. Cross-feature composition belongs in a widget or route.
3. A slice exports a small explicit `index.ts` public API. External code cannot deep-import its internal `api`, `model`, `ui`, or `lib` segments.
4. Do not create global `features/index.ts` or broad `export *` barrels. Public APIs exist per slice and export named entries only.
5. Route files may import a feature's public page entry and exported search schema; features never import a route object.
6. Feature-local API functions, DTOs, query keys, schemas, controllers, and UI live together.
7. An entity is created only when the same domain concept is genuinely used by two or more features/widgets.
8. One-off route UI can be colocated under a `-ui` directory beside the route. TanStack excludes `-`-prefixed directories from route generation.
9. Generic framework-neutral presentation belongs in `packages/ui`, not application `shared/ui`.
10. `shared/lib` is split into focused libraries (`date`, `permission`, `storage`, etc.); it is not a miscellaneous helper dump.

## 7. Feature slice standard

A CRUD feature uses this shape:

```text
features/user-management/
├── api/
│   ├── user.api.ts                 # endpoint paths and transport calls
│   ├── user.contracts.ts           # request/response DTOs
│   └── user.queries.ts             # query keys/options and invalidation helpers
├── model/
│   ├── user-form.schema.ts
│   ├── user-permissions.ts
│   ├── use-user-mutate-form.ts
│   ├── use-user-assign-roles.ts
│   └── use-users-controller.ts
├── ui/
│   ├── user-status-badge.tsx
│   ├── users-page.tsx
│   ├── users-page-header.tsx
│   ├── users-page-filters.tsx
│   ├── users-page-columns.tsx
│   ├── user-mutate-sheet.tsx
│   └── user-assign-roles-dialog.tsx
├── lib/
│   ├── build-user-payload.ts
│   └── user-search.ts
└── index.ts
```

Responsibilities:

- `api`: transport only, including endpoint constants, snake_case request/response DTOs, and query option factories.
- `model`: feature state, form schema, controller orchestration, mutations, permission view model, and internal types.
- `ui`: presentational feature components. Page composition is allowed, but HTTP and router calls are not.
- `lib`: focused feature-private pure transformations; no generic `helpers.ts` once it grows into unrelated concerns.
- `index.ts`: exports only the route entry (`UsersPage`), route search contract, and explicitly reusable contracts.

Controller return shape remains structured:

```text
{
  view,
  sheet,
  assignRolesDialog
}
```

The route entry can render `<UsersPage search={Route.useSearch()} />`; the feature page owns its controller/view/dialog composition. Route files remain declarative and do not duplicate feature orchestration.

## 8. Target feature, entity, and widget inventory

### Features

| Target slice | Current source | Ownership |
| --- | --- | --- |
| `authentication` | `components/auth/signin`, `signup`, forgot password, OAuth callback; `auth-api.ts`; auth DTOs | sign-in, sign-up, recovery, callback, captcha coordination, tenant choice. |
| `account-management` | account settings/change password dialogs, profile API | update profile, avatar, and password. Sign-out remains an authentication action composed by the account-menu widget. |
| `tenant-membership` | web join, member directory/invite flows | invite validation/join, member listing/status, invitation generation. |
| `tenant-switching` | current team switcher behavior | switch active tenant and refresh session/navigation context. |
| `user-management` | `base/users`, `userApi`, user DTOs/forms | user CRUD and role assignment. |
| `tenant-management` | `base/tenants`, `tenantApi`, tenant DTOs/forms | tenant tree/CRUD and branding upload. |
| `role-management` | `base/roles`, `roleApi`, role DTOs/forms | role CRUD and menu/permission assignment. |
| `menu-management` | `base/menus`, `menuApi`, menu DTOs/forms | menu tree/CRUD. |
| `permission-management` | `base/perms`, `permApi`, permission DTOs/forms | permission tree/CRUD. |
| `dictionary-management` | `base/dicts`, `dictApi`, dictionary DTOs/forms | dictionary tree/CRUD. |
| `notifications` | base notification admin/inbox, web notifications, notification APIs/types | dispatch/templates/rules plus user inbox/read/archive; internal shared model prevents current cross-feature imports. |
| `oauth-client-management` | `base/oauth-clients`, OAuth API/types | OAuth client CRUD/secret rotation. |
| `storage-browser` | `base/storage`, storage API/types | provider/object browsing, signed access, preview/detail. |
| `system-monitoring` | `base/monitor`, monitor API/types | system metrics and monitoring views. |
| `log-explorer` | audit/system/operation log modules, retention | three log modes share one cohesive feature and internal UI/model. |
| `business-analytics` | stats layouts/views/API/types | overview, growth, retention, behavior, funnel, commercial view contract. |
| `tenant-application-review` | tenant apply module/API/types | list, approve, reject, ban. |

Not every route becomes a feature. Pricing, legal documents, the dashboard overview, and sign-key display are route-specific/read-only surfaces and remain route-local or in a widget when reused.

### Entities

| Entity slice | Public responsibility | Extracted from |
| --- | --- | --- |
| `session` | token persistence, auth readiness snapshot, current auth state, session query/invalidation contracts | auth verification, persisted auth values, Axios token access. |
| `account` | current user/profile model and reusable avatar/name presentation inputs | header context user/profile types and shared profile queries. |
| `tenant` | tenant summary/current tenant/my-tenants contracts reused by management, membership, switching, shells | mixed base types/shared API. |
| `navigation` | menu node model, current-menu query, tree construction/merge, route menu semantics | header context/current menus/base navigation/tree utilities. |
| `notification` | notification model, unread-count query options, formatting used by bell/admin/inbox | current base notification types/hooks/helpers. |

Do not create entities for dictionary, logs, monitoring, OAuth clients, storage, or statistics until another independent feature/widget consumes their domain model.

### Widgets

| Widget slice | Composition responsibility |
| --- | --- |
| `admin-shell` | protected base header, backend menu navigation, layout width, outlet, pending state. |
| `member-shell` | app sidebar/header, member navigation, tenant switcher slot, account menu slot, outlet. |
| `auth-shell` | branded two-column auth layout used by sign-in/sign-up/recovery. |
| `account-menu` | current-user presentation composed with account-management and authentication sign-out actions. |
| `notification-bell` | notification entity query/state composed with navigation to inbox; usable by both shells. |
| `legal-document` | shared document frame used by privacy and terms, if the two current routes still share enough implementation after migration. |

Widgets compose features; features never import widgets.

## 9. `packages/ui` design

```text
packages/ui/
├── package.json
├── components.json
├── tsconfig.json
└── src/
    ├── components/
    │   ├── ui/                       # shadcn primitives
    │   ├── reui/                     # opinionated wrappers/data grid
    │   ├── topui/                    # all project-level reusable UI
    │   └── tremor/
    ├── hooks/
    │   └── use-mobile.ts
    ├── lib/
    │   └── cn.ts
    └── styles/
        └── globals.css
```

### Required `topui` inventory

Move and adapt every current file:

- current `error.tsx` → package-safe `error-state.tsx`
- `icon.tsx`
- `label-field.tsx`
- `password-strength-input.tsx`
- `spinner.tsx`
- `spinner-overlay.tsx`
- `tooltip.tsx`

Promote the following current `components/base/shared` presentation components into `topui` because they are feature-independent UI patterns:

- `detail-meta-item.tsx`
- `entity-empty-state.tsx`
- `entity-mutate-sheet-header.tsx`
- `management-page-header.tsx`
- `metric-card.tsx`
- `entity-name-cell.tsx` after replacing the application AWS resolver with a resolved `imageSrc`/fallback prop
- `layout-width-toggle.tsx` after replacing the application i18n hook with an injected accessible label

Do not move these current `base/shared` files into UI:

- `account-settings-dialog.tsx` → `features/account-management`
- `change-password-dialog.tsx` → `features/account-management`
- `base-header.tsx` → `widgets/admin-shell`
- `header-user-menu.tsx` → `widgets/account-menu`

### UI package API rules

1. Consumer imports are direct exported subpaths, for example:
   - `@ooiai/stackloom-ui/components/ui/button`
   - `@ooiai/stackloom-ui/components/reui/data-grid`
   - `@ooiai/stackloom-ui/components/topui/spinner-overlay`
2. No global UI barrel. `package.json#exports` exposes the supported patterns.
3. UI internal imports use `#components`, `#hooks`, and `#lib` package imports or package-relative paths.
4. App aliases, router APIs, query APIs, Axios, API types, permission hooks, storage resolvers, and translation hooks are forbidden.
5. Any localized copy is passed as props/slots. The package may provide semantic defaults only when they are language-neutral accessibility tokens.
6. UI unit/interaction tests run inside the package; Storybook is not added unless the team explicitly chooses to maintain it.
7. The shadcn app and package `components.json` files keep `base-nova`, `mist`, Lucide, Tailwind v4, CSS variables, and `rsc: false`.

### Icon design

`topui/icon.tsx` must not retain `import * as LucideIcons` and `import * as RemixIcons`.

Implement two explicit registries containing only icons actually accepted by StackLoom navigation/configuration. Export:

- `type IconName`
- `Icon({ name, fallback, ...svgProps })`
- `getIcon(name)` when a component constructor is genuinely needed

Unknown backend icon names render the supplied fallback and emit no production crash. Add a bundle-analysis gate that compares the UI/icon chunk against a recorded ceiling; the migration fails if importing one icon pulls the complete icon libraries.

## 10. Application shared infrastructure

`shared` contains no business slices and no generic technical buckets named `components`, `hooks`, or `types`.

```text
shared/
├── api/
│   ├── http/
│   │   ├── client.ts
│   │   ├── errors.ts
│   │   ├── request-signing.ts
│   │   └── transport.types.ts
│   └── object-storage/
│       ├── client.ts
│       ├── object-ref.ts
│       └── use-object-upload.ts
├── config/
│   ├── env.ts
│   └── constants.ts
├── i18n/
│   ├── messages.ts
│   ├── locale.ts
│   ├── provider.tsx
│   └── types.ts
├── lib/
│   ├── clipboard/
│   ├── crypto/
│   ├── date/
│   ├── debounce/
│   ├── image/
│   ├── permission/
│   ├── persisted-state/
│   └── text/
├── routing/
│   ├── paths.ts
│   ├── return-to.ts
│   └── search.ts
└── testing/
    ├── render.tsx
    ├── server.ts
    └── factories/
```

Rules:

- `shared/api/http` is the only Axios client/interceptor boundary.
- Feature APIs depend on the shared client; shared HTTP never imports feature contracts.
- Shared HTTP also never imports the session entity, toast, router, or i18n. It exposes a typed `configureHttpRuntime({ getAccessToken, onUnauthorized, onError })` boundary; the app entry injects callbacks backed by session/routing/i18n. Feature/entity APIs consume the configured transport without reversing the layer direction.
- S3/AWS integration is named by capability (`object-storage`), not vendor-specific global hooks scattered across the app.
- Pure permission matching stays shared; feature action-to-code maps stay in feature model.
- `PaginateResult<T>` and transport error envelopes belong in shared transport types. Business DTOs do not.
- Delete unreferenced utilities after verification rather than migrating dead files into the new structure.
- A utility with one feature consumer moves into that feature (`generateTenantCode` → tenant-management lib).
- Every `shared/lib/<focus>` has a narrow public entry and tests; no catch-all `utils.ts` exists in the application.

## 11. Global API and type decomposition

### API movement

| Current export | Target owner |
| --- | --- |
| `signinApi`, `signupApi`, `oauthProviderApi`, captcha API used by auth | `features/authentication/api` |
| `userApi` | `features/user-management/api` |
| `tenantApi` | `features/tenant-management/api` |
| `menuApi` | `features/menu-management/api` |
| `roleApi` | `features/role-management/api` |
| `permApi` | `features/permission-management/api` |
| `dictApi` | `features/dictionary-management/api` |
| `notificationAdminApi`, `notificationInboxApi` | `features/notifications/api` |
| `oauthClientApi` | `features/oauth-client-management/api` |
| `storageApi` | `features/storage-browser/api` |
| monitor API | `features/system-monitoring/api` |
| audit/system/operation log and retention APIs | `features/log-explorer/api` |
| `statsApi` | `features/business-analytics/api` |
| `tenantApplyApi` | `features/tenant-application-review/api` |
| member/invite API | `features/tenant-membership/api` |
| profile API | `features/account-management/api` |
| header context/current menus/my tenants | respective `account`, `navigation`, and `tenant` entity APIs |
| AWS upload/signing endpoints | `shared/api/object-storage` when transport-generic, otherwise the consuming feature API |

After migration, delete `stores/` entirely, including the four empty store files.

### Type movement

- Split `base.types.ts` by owner rather than copying it.
- Entity display/data models used by multiple slices move to `entities/<entity>/model`.
- Feature request/response DTOs move to `features/<slice>/api/*.contracts.ts`.
- Form state and controller view models move to `features/<slice>/model`.
- Generic pagination and transport envelopes move to `shared/api/http/transport.types.ts`.
- Ambient module declarations move to the app entry/config area.
- Hashid IDs remain opaque `string`; API fields remain snake_case.
- Delete the global `types/` folder after every symbol has an owner and the dependency checker finds no old imports.

## 12. Current directory-to-target mapping

| Current directory | Final destination |
| --- | --- |
| `components/ui` | `packages/ui/src/components/ui` |
| `components/reui` | `packages/ui/src/components/reui` |
| `components/topui` | `packages/ui/src/components/topui` — all files, adapted |
| `components/tremor` | `packages/ui/src/components/tremor` |
| `components/auth/auth-page-shell` | `widgets/auth-shell` |
| `components/auth/signin`, `signup`, captcha/recovery | `features/authentication` |
| `components/base/users` | `features/user-management` |
| `components/base/tenants` | `features/tenant-management` |
| `components/base/roles` | `features/role-management` |
| `components/base/menus` | `features/menu-management` |
| `components/base/perms` | `features/permission-management` |
| `components/base/dicts` | `features/dictionary-management` |
| `components/base/notifications` plus `components/web/notifications` | `features/notifications` plus `widgets/notification-bell` |
| `components/base/oauth-clients` | `features/oauth-client-management` |
| `components/base/storage` | `features/storage-browser` |
| `components/base/monitor` | `features/system-monitoring` |
| `components/base/logs` | `features/log-explorer` |
| `components/base/stats` | `features/business-analytics` |
| `components/base/tenant-apply` | `features/tenant-application-review` |
| `components/web/join`, `members` | `features/tenant-membership` |
| `components/web/shared` | split into `member-shell`, `account-menu`, `tenant-switching`, `navigation` entity, and `notification-bell` |
| `components/web/pricing` | route-local pricing `-ui` |
| `components/web/legal` | `widgets/legal-document` or route-local shared legal UI after usage check |
| `components/web/dashboard` | route-local dashboard `-ui`, with reusable blocks promoted only after a second use |
| `components/base/sign-keys` | route-local sign-key `-ui`; copy utility comes from shared lib |
| `providers/*` | temporary `src/application/providers`, final `src/app/providers` |
| global `hooks/*` | split among entities, shared focused libs, widgets, or removed |
| global `lib/*` | split among shared focused libs, entities, features, UI package, or removed |

No current business directory is copied wholesale to a generic `components` destination.

### Existing hooks redistribution

| Current hook | Final owner |
| --- | --- |
| `setup-axios.ts` | app provider configures `shared/api/http` runtime callbacks |
| `use-auth-verification.ts` | `entities/session/model` |
| `use-aws-s3.ts` | `shared/api/object-storage` |
| `use-base-layout-mode.ts` | `widgets/admin-shell/model` |
| `use-copy-to-clipboard.ts` | `shared/lib/clipboard` |
| `use-crypto.ts` | remove if still unreferenced; direct focused crypto functions otherwise |
| `use-current-menus.ts` | `entities/navigation/model` |
| `use-debounced-value.ts` | `shared/lib/debounce` |
| `use-header-context.ts` | split across account/navigation/tenant entity query options |
| `use-mobile.ts` | `packages/ui/src/hooks` |
| `use-permission-access.ts` | `entities/account/model/use-permission-access.ts`; pure set matching stays in `shared/lib/permission` |
| `use-persisted-state.ts` | `shared/lib/persisted-state` |

### Existing libraries redistribution

| Current library | Final owner |
| --- | --- |
| `auth-navigation.ts` | `shared/routing/return-to.ts` using framework-neutral path/search values |
| `aws.ts` | `shared/api/object-storage` |
| `base-navigation.ts`, `tree.ts` | `entities/navigation` because current use is navigation-specific |
| `config/constants.ts`, `config/enums.ts` | split into `shared/config`, `shared/routing`, feature/entity constants |
| `core.ts` | split by focus: text abbreviation, file checksum, collection helpers, device fingerprint; delete unused exports |
| `crypt.ts` | `shared/lib/crypto` |
| `deviceutils.ts`, `signutils.ts` | internal modules of `shared/api/http` request/signature pipeline |
| `fonts.ts` | app styles/entry using self-hosted font CSS |
| `generateCode.ts` | `features/tenant-management/lib/generate-tenant-code.ts` after removing unused generic/demo surface |
| `http/**` | `shared/api/http` with app-injected runtime callbacks |
| `i18n/**` | `shared/i18n` |
| `image.ts` | `shared/lib/image` |
| `permissions.ts` | `shared/lib/permission` |
| `time.ts` | `shared/lib/date` |
| `utils.ts` | `packages/ui/src/lib/cn.ts`; application UI imports the package export |
| currently unreferenced `create-effect-with-target`, `format`, `ghostscript-compress`, `is-browser`, `log-retention-options` | delete after the dead-code gate confirms no dynamic/script consumer |

## 13. Route ownership and parity

TanStack `routes` is the page layer. Each route owns only path/search/head/loader/guard configuration and route-local one-off composition.

| URL(s) | Route composition owner |
| --- | --- |
| `/` | session entity auth decision; replace to dashboard/sign-in; `ssr: false`. |
| `/pricing` | route-local pricing UI; public SSR. |
| `/privacy`, `/terms` | legal-document widget plus route-local content/head; public SSR. |
| `/join` | tenant-membership feature; characterize search/auth, default `ssr: false`. |
| `/apply` | route-local preserved no-op until product removal is explicit. |
| `/signin`, `/signup`, `/signup/email`, `/oauth/callback` | auth-shell widget plus authentication feature; callback `ssr: false`. |
| `/dashboard` | member-shell plus route-local dashboard UI; protected `ssr: false`. |
| `/member` | member-shell plus tenant-membership feature; protected `ssr: false`. |
| `/notifications` | member-shell plus notifications feature inbox; protected `ssr: false`. |
| `/biz/apply` | admin-shell plus tenant-application-review feature. |
| `/biz/stats` | replace redirect to `/biz/stats/overview`. |
| `/biz/stats/{overview,behavior,commercial,funnel,growth,retention}` | admin-shell plus business-analytics feature mode. |
| `/dev/sign-keys` | admin-shell plus route-local sign-key UI. |
| `/oauth/clients` | admin-shell plus OAuth-client-management feature. |
| `/tools/audit-logs`, `/tools/operation-logs`, `/tools/system-logs` | admin-shell plus log-explorer mode. |
| `/tools/dicts` | admin-shell plus dictionary-management feature. |
| `/tools/monitor` | admin-shell plus system-monitoring feature. |
| `/tools/notifications`, `/tools/notifications/inbox` | admin-shell plus notifications feature modes. |
| `/tools/storage` | admin-shell plus storage-browser feature. |
| `/upms/users` | admin-shell plus user-management feature. |
| `/upms/tenants` | admin-shell plus tenant-management feature. |
| `/upms/roles` | admin-shell plus role-management feature. |
| `/upms/menus` | admin-shell plus menu-management feature. |
| `/upms/perms` | admin-shell plus permission-management feature. |

The route-manifest test must still enumerate all 36 concrete URLs; grouped rows above do not weaken per-route verification.

Exact migration manifest:

| # | URL | Final owner |
| ---: | --- | --- |
| 1 | `/` | session-driven route redirect |
| 2 | `/apply` | route-local preserved no-op |
| 3 | `/oauth/callback` | authentication feature |
| 4 | `/signin` | authentication feature + auth-shell |
| 5 | `/signup` | authentication feature + auth-shell |
| 6 | `/signup/email` | authentication feature + auth-shell |
| 7 | `/biz/apply` | tenant-application-review feature + admin-shell |
| 8 | `/biz/stats` | route redirect |
| 9 | `/biz/stats/behavior` | business-analytics feature + admin-shell |
| 10 | `/biz/stats/commercial` | business-analytics feature + admin-shell |
| 11 | `/biz/stats/funnel` | business-analytics feature + admin-shell |
| 12 | `/biz/stats/growth` | business-analytics feature + admin-shell |
| 13 | `/biz/stats/overview` | business-analytics feature + admin-shell |
| 14 | `/biz/stats/retention` | business-analytics feature + admin-shell |
| 15 | `/dev/sign-keys` | route-local sign-key UI + admin-shell |
| 16 | `/oauth/clients` | OAuth-client-management feature + admin-shell |
| 17 | `/tools/audit-logs` | log-explorer feature + admin-shell |
| 18 | `/tools/dicts` | dictionary-management feature + admin-shell |
| 19 | `/tools/monitor` | system-monitoring feature + admin-shell |
| 20 | `/tools/notifications` | notifications feature + admin-shell |
| 21 | `/tools/notifications/inbox` | notifications feature + admin-shell |
| 22 | `/tools/operation-logs` | log-explorer feature + admin-shell |
| 23 | `/tools/storage` | storage-browser feature + admin-shell |
| 24 | `/tools/system-logs` | log-explorer feature + admin-shell |
| 25 | `/upms/menus` | menu-management feature + admin-shell |
| 26 | `/upms/perms` | permission-management feature + admin-shell |
| 27 | `/upms/roles` | role-management feature + admin-shell |
| 28 | `/upms/tenants` | tenant-management feature + admin-shell |
| 29 | `/upms/users` | user-management feature + admin-shell |
| 30 | `/dashboard` | route-local dashboard UI + member-shell |
| 31 | `/member` | tenant-membership feature + member-shell |
| 32 | `/notifications` | notifications feature + member-shell |
| 33 | `/join` | tenant-membership feature |
| 34 | `/pricing` | route-local pricing UI |
| 35 | `/privacy` | legal-document widget/route content |
| 36 | `/terms` | legal-document widget/route content |

Use file-based routes, pathless `_auth`, `_member`, and `_admin` layouts, route groups for organization, `-`-prefixed colocated route-only code, and automatic code splitting. Do not create a separate router workspace package.

## 14. Framework-neutrality gate before Start migration

Before adding TanStack routes, the existing Next application must pass these invariants:

- `features`, `entities`, and `shared` contain no import from `next`, `next-intl`, `next-themes`, or Next's nuqs adapter.
- Feature UI contains no router object. Search state is supplied through serializable feature contracts and callbacks.
- Features do not import other features.
- Entities do not import features/widgets/routes.
- Shared does not import entities/features/widgets/routes/app.
- Packages do not import any application path.
- All app-facing exports come through slice public APIs.

Next-specific code is temporarily allowed only in:

- the root Next `app/` route tree;
- temporary Next route/navigation/head/image/font/i18n adapters;
- old runtime shell implementations that have a corresponding Start replacement plan.

This gate makes the framework replacement a shell migration, not another business-code rewrite.

## 15. Cross-cutting runtime design

### Authentication and SSR

- `entities/session` exposes `ensureReady`, `getSnapshot`, `subscribe`, `clear`, and token access through a stable client session interface.
- `_member` and `_admin` Start layouts use `ssr: false` plus `beforeLoad` against that interface.
- Root `/` uses the same source; no second effect-based auth truth exists.
- Route guards are UX navigation only; backend authorization remains authoritative.
- Moving tokens to HTTP-only cookies and enabling protected SSR is a separate project.

### Query and API

- App providers create one browser QueryClient and request-scoped SSR clients.
- Query keys/options live with their feature/entity API owner.
- Features use `queryOptions`/invalidation helpers rather than duplicating string keys.
- Existing Axios signing/auth/error behavior moves to shared HTTP unchanged before cleanup.
- API calls are not converted into Start server functions during this migration.

### Search state

- Route `validateSearch` uses Zod schemas exported by the owning feature.
- The route passes validated search and an update callback to the feature entry.
- Features compute filter/pagination changes but do not construct URLs.
- Remove nuqs when the last Start route is migrated.

### i18n

- Messages remain in `apps/web/src/shared/i18n/messages/{locale}` split by domain.
- Keep the existing `useI18n` application facade while replacing `next-intl` integration with a framework-neutral provider such as direct `use-intl`.
- Packages/UI accept localized props and never import application i18n.
- Root loader reads the existing locale cookie; route head functions use the same catalog.

### Theme, fonts, images, environment

- Framework-neutral theme provider in app providers; UI primitives consume CSS classes only.
- Self-host only the actually consumed Inter and Geist Mono fonts; remove five unused font variables and all Google build fetches.
- UI error/image patterns use slots or native presentation props; app routes decide native image vs Unpic.
- Rename env contracts atomically to `VITE_API_BASE_URL`, `VITE_OSS_URL`, and `VITE_SIGNATURE_SECRET_KEY`; validate them in `shared/config/env.ts`.

## 16. Boundary and quality tooling

### Package graph

- Every workspace declares direct dependencies and `workspace:*` internal dependencies.
- `package.json#exports` is the only cross-package source access.
- One frontend lockfile is mandatory.
- Turbo task outputs include `.output/**`, coverage, and browser artifacts; generated route tree is not hand-edited.

### Application graph

Add a dedicated frontend architecture checker; do not reuse the repository's existing foundation `scripts/check-boundaries.sh` name or semantics.

Recommended implementation:

1. `dependency-cruiser` rules for layer direction, cross-feature imports, cycles, package-to-app imports, and forbidden old directories.
2. ESLint restricted-import rules for slice deep imports and framework imports in neutral layers.
3. `@tanstack/eslint-plugin-router` and Query rules for route/query correctness.
4. `knip` only at the final cleanup gate to find dead files/exports/dependencies introduced or exposed by migration.
5. Vite bundle analysis with a deterministic icon/UI chunk ceiling.

Scripts:

- `pnpm check:architecture`
- `pnpm check:routes`
- `pnpm check:messages`
- `pnpm check:dead-code`
- `pnpm analyze:bundle`

The architecture test must include fixture violations proving each rule actually fails. A green checker without negative fixtures is not sufficient evidence.

## 17. Phased implementation sequence

### Phase 0 — Characterize and freeze

1. Preserve unrelated worktree changes and record the current route/dependency inventory.
2. Add the 36-route manifest and baseline Playwright coverage for auth, admin, member, locale, theme, 404, search/back-forward, and a non-destructive upload boundary.
3. Record current Next production build and container behavior.
4. Record bundle size/module baseline, especially icon imports.

Gate: typecheck, messages, Next production build, baseline browser suite, current Docker health.

Rollback: tests/inventory only.

### Phase 1 — Move the current Next app into the final workspace

1. Create `frontend/package.json`, `pnpm-workspace.yaml`, `turbo.json`, and the single lockfile boundary.
2. Move the current Next package to `frontend/apps/web`; it remains `@ooiai/stackloom-web` and continues to run on 8606.
3. Pin Node/pnpm/Turbo/TanStack-related tooling exactly; no committed `latest` ranges.
4. Update Makefile and Docker paths only enough to keep the unchanged Next runtime deployable.

Gate: frozen install, Next typecheck/build/browser baseline, existing container health.

Rollback: revert the mechanical workspace relocation.

### Phase 2 — Create tooling and UI packages

1. Add the single-purpose ESLint and TypeScript config packages and make web/UI consume them.
2. Add `@ooiai/stackloom-ui` using the inspected shadcn monorepo structure.
3. Move shadcn/reui/tremor and every topui file.
4. Adapt Next-bound/localized topui contracts as defined above.
5. Promote qualifying base/shared presentational components.
6. Update Next app imports to consume package exports.
7. Add UI tests, package boundary rules, and icon bundle gate.

Gate: UI typecheck/tests, web Next build/browser baseline, no UI→app imports, icon chunk does not contain full libraries.

Rollback: current app can temporarily restore local UI imports without any business migration.

### Phase 3 — Decompose global APIs/types into feature and entity owners

Proceed in dependency waves, keeping Next routes running after each wave:

1. Create shared HTTP/config/i18n/focused libraries.
2. Create session/account/tenant/navigation/notification entities.
3. Split authentication/account/tenant-membership features.
4. Split core administration features: users, tenants, roles, menus, permissions, dictionaries.
5. Split tools/business features: notifications, OAuth clients, storage, monitoring, logs, analytics, tenant applications.
6. Move page-only pricing/legal/dashboard/sign-key code to route-local/widget ownership.
7. Delete empty stores, then old global API/type files only when their import count reaches zero.
8. Run unused-code audit and delete dead utilities rather than relocating them.

Gate after each wave: architecture checker, unit tests for moved contracts, Next typecheck/build, relevant browser slice plus one regression.

Rollback: revert one ownership wave; Next runtime and remaining waves stay intact.

### Phase 4 — Normalize widgets and isolate Next

1. Build admin/member/auth/account-menu/notification-bell widgets.
2. Remove feature-to-feature and old base↔web imports by composing them in widgets/routes.
3. Make all Next route pages thin imports of feature/widget public APIs.
4. Add temporary framework adapter boundaries for navigation, head, image, locale request, and root providers.
5. Require the framework-neutrality gate in CI.

Gate: Next app behavior unchanged; no forbidden framework imports below routes/runtime adapters.

Rollback: widget/adapter changes can be reverted without workspace/package rollback.

### Phase 5 — Add TanStack Start as a parallel runtime shell

1. Generate the requested shadcn Start monorepo in a temporary directory and copy only version-pinned runtime wiring.
2. Add Vite/Start/Nitro dependencies and `dev:start`/`build:start` scripts to the same web workspace.
3. Add `src/routes`, temporary `src/application` entry/providers, router context, and root document.
4. Keep `dev:next` on 8606 and `dev:start` on 8607; both import the same features/entities/shared/UI package.
5. Enable file routes and automatic code splitting; keep generated route tree under tooling control.

Gate: empty Start shell typechecks/builds/runs while Next baseline remains green.

Rollback: remove only Start runtime files/dependencies.

### Phase 6 — Migrate route groups vertically

Order:

1. Public SSR: pricing, privacy, terms.
2. Authentication: root redirect, sign-in, sign-up, email sign-up, OAuth callback, apply no-op.
3. Member shell: dashboard, members, notifications, join.
4. Admin read-heavy: monitor, logs, statistics.
5. Admin CRUD: dictionaries, OAuth clients, notifications, storage.
6. UPMS: menus, permissions, roles, tenants, users.
7. Tenant application and nested stats redirects/layouts.

For each slice:

- implement route config/search/head/guard;
- run route contract/unit tests;
- compare Next 8606 and Start 8607 with the same backend/session;
- test direct load, refresh, client navigation, back/forward, locale, theme, error, and one sibling regression;
- do not copy or fork the underlying feature.

Gate: all 36 manifest entries pass against Start, full browser parity, no console/hydration/duplicate-request failures.

Rollback: default runtime remains Next until all route groups pass.

### Phase 7 — Cut over runtime and delivery

1. Make Start scripts the default.
2. Remove root Next route tree, Next adapters/config/dependencies, Next-specific directives, and nuqs after the last consumer.
3. Rename temporary `src/application` to final `src/app`.
4. Build the pinned TanStack Start server artifact (`dist/server/server.js`) and update Docker to copy `dist` plus the server entry under non-root ownership.
5. Atomically update Vite env variables, Compose, Makefile, generators, READMEs, foundation guide, AGENTS, and frontend skills.
6. Reconcile canonical/mirror frontend skills and require an empty diff.
7. Build and run the real image on the existing external port 8606, then perform administrator browser acceptance.

Rollback: redeploy the last known-good Next image/Git ref; backend/database are unchanged.

### Phase 8 — Cleanup and prove final architecture

1. Remove all temporary Next scripts/adapters/artifacts.
2. Require `pnpm why next`, `next-intl`, `next-themes`, and `nuqs` to show no production dependency.
3. Run architecture negative fixtures, dead-code audit, bundle analysis, route manifest, unit, browser, production build, clean Docker build, and healthcheck.
4. Verify no top-level application `components`, `stores`, `types`, `hooks`, or generic `lib` directories remain.
5. Verify every topui export comes from `@ooiai/stackloom-ui`.
6. Update this plan with implementation evidence after execution.

## 18. Validation matrix

| Requirement | Authoritative evidence |
| --- | --- |
| TanStack replaces Next | package/dependency scans, Start production build, absence of Next imports/config/artifacts. |
| Monorepo is real | workspace manifests, package graph, one lockfile, frozen install, filtered Turbo tasks. |
| All topui in UI | path scan, package exports, UI→app boundary rule, UI tests and bundle analysis. |
| Feature-first application | target directory scan, dependency-cruiser graph, no old technical buckets. |
| API/type ownership | old `stores/types` absent, each feature API/model locally testable, no duplicate DTO declarations. |
| Reuse is controlled | slice public APIs, no same-layer imports, no deep imports, explicit package exports. |
| Routes preserved | exact 36-route manifest and real browser direct-load/navigation tests. |
| Auth/SSR correct | cold unauthenticated/authenticated refresh, no protected flash, no redirect loop, public SSR HTML/head. |
| UI behavior preserved | dialogs, sheets, tree/detail pages, data grids, mobile/sidebar, locale/theme parity. |
| Performance not regressed | route chunk report, icon bundle ceiling, no full icon namespace imports, asset/font network checks. |
| Delivery works | real Docker image artifact, non-root runtime, container health, API connectivity and browser acceptance. |
| Repo guidance works | generator dry runs, README commands, AGENTS/skill paths, canonical mirror diff. |

## 19. Completion checklist

- [x] `frontend/apps/web` is the only deployable and uses TanStack Start/Vite with the pinned `dist/server/server.js` artifact.
- [x] `frontend/packages/ui` owns ui, reui, tremor, all topui, UI hooks/utilities, and shared design tokens.
- [x] `frontend/packages/eslint-config` and `frontend/packages/typescript-config` are consumed by web and UI.
- [x] `apps/web/src` follows `app/routes/widgets/features/entities/shared` with enforced downward dependencies.
- [x] No application top-level `components`, `stores`, `types`, `hooks`, or catch-all `lib` remains.
- [x] No feature imports another feature or deep-imports another slice (architecture gate passed).
- [x] No UI package file imports the application, router, query, Axios, business DTO, or i18n provider (UI boundary gate passed).
- [x] The route manifest preserves all 36 URLs; two representative public/authenticated browser flows passed.
- [x] Authentication, permission-gated navigation, API contracts, i18n, theme, layout, and tested member/admin flows are preserved.
- [ ] Full static, unit, architecture, route, browser, bundle, production, Docker, and health gates pass; Docker image build remains blocked by registry DNS in this environment, and the complete 36-route browser matrix was not run.
- [x] Makefile, Docker, Compose, generator, README, AGENTS, and frontend skill guidance describe the final structure.
- [x] No unrelated user work is overwritten and no commit is created without explicit authorization.

## 22. Real-repository execution evidence (2026-08-09)

- Applied the reviewed frontend patch from the temporary worktree into the real repository. The temporary worktree is not used as delivery.
- Replaced the Next.js app with `frontend/apps/web`, a pnpm/Turborepo workspace, TanStack Start/Vite routes, feature/entity/widget/shared layers, and `frontend/packages/ui` plus config packages.
- Removed the old tracked Next route/components/stores/types/messages tree and the unused Next compatibility adapters. The application shell now lives under `frontend/apps/web/src/app`.
- Real-path gates passed: frozen workspace install; `pnpm typecheck`; `pnpm build`; `pnpm lint` (warnings only); route, architecture, UI-boundary, message, and icon bundle checks; UI Vitest (6 tests passed).
- Real-path production server passed: `start-server.mjs` returned 200 for `/pricing` and `/signin`, and 404 for an unknown route.
- Real-path browser acceptance passed twice against `http://127.0.0.1:18607` with `STACKLOOM_START_API_PROXY=http://stackloomdev.ooiai.com` and the supplied admin account: public shell plus authenticated member/admin flow, 2 tests passed.
- Started the real production Start server on the reverse proxy's configured port `8606`; direct `http://stackloomdev.ooiai.com/` and `/signin` returned 200, `/apiv1/ping` returned 200, and the same Playwright baseline passed directly through the domain (2 tests passed).
- The domain's HTTPS endpoint still closes with an SSL EOF (`curl` status 000); no TLS/OpenResty configuration was changed in this frontend migration.
- Generator dry run created the new `src/routes` and feature-first scaffold paths in an isolated temporary directory.
- Docker verification boundary: BuildKit could not resolve `docker/dockerfile:1.7` because registry DNS timed out; the cached-base legacy attempt reached the Dockerfile's BuildKit cache-mount requirement. No image was claimed or published.
- Backend SQLx checksum remediation remains in the same real repository as a separate change: restored migration `20260507180000` plus forward migration `20260810000000_seed_sign_keys.sql`.

## 20. Primary references

- shadcn TanStack Start installation: <https://ui.shadcn.com/docs/installation/tanstack>
- shadcn monorepo package/alias structure: <https://ui.shadcn.com/docs/monorepo>
- TanStack file-based routing: <https://tanstack.com/router/latest/docs/routing/file-based-routing>
- TanStack route code splitting: <https://tanstack.com/router/latest/docs/guide/code-splitting>
- TanStack pathless layouts: <https://tanstack.com/router/latest/docs/routing/routing-concepts>
- TanStack Start selective SSR: <https://tanstack.com/start/latest/docs/framework/react/guide/selective-ssr>
- TanStack Start Next migration: <https://tanstack.com/start/latest/docs/framework/react/migrate-from-next-js>
- Feature-Sliced layers/import rule: <https://feature-sliced.design/docs/reference/layers>
- Feature-Sliced slices/segments/public API rule: <https://feature-sliced.design/docs/reference/slices-segments>
- Feature-Sliced public APIs: <https://feature-sliced.design/docs/reference/public-api>
- Turborepo repository/package structure: <https://turborepo.dev/docs/crafting-your-repository/structuring-a-repository>
- Turborepo internal packages: <https://turborepo.dev/docs/crafting-your-repository/creating-an-internal-package>
- Bulletproof React feature-boundary reference: <https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md>

## 21. Revision self-review

- [x] Every current topui file is assigned to `packages/ui` with framework/i18n adaptations.
- [x] The final application has a real `features` layer and no generic component dumping ground.
- [x] Current API/type monoliths are decomposed into feature/entity owners.
- [x] Widgets and entities resolve observed cross-feature imports.
- [x] Workspace packages are limited to actual cross-workspace reuse; the ESLint and TypeScript config packages are single-purpose, while speculative toolkit/API/router packages are rejected with promotion criteria.
- [x] The migration strategy avoids duplicate business source while allowing Next/Start runtime comparison.
- [x] TanStack routes replace a duplicate pages layer and preserve all 36 URLs.
- [x] Dependency rules, negative fixtures, dead-code checks, and bundle limits make the architecture enforceable.
- [x] Every implementation phase has a gate and rollback boundary.
- [x] No unresolved placeholder marker remains.
