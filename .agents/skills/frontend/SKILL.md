---
name: frontend
description: Use when changing StackLoom Web or H5 frontend routes, features, app-local messages, runtime composition, or focused frontend packages.
user-invocable: false
---

# StackLoom frontend

StackLoom has two independent TanStack Start applications:

```text
frontend/apps/web
frontend/apps/h5
```

Each app owns its routes, views, feature source, runtime composition, and message
catalogs. Reuse a capability only through a focused public package, never by
importing another application's source.

## Choose the destination

| Need | Destination |
| --- | --- |
| URL and route composition | `apps/<web|h5>/src/routes/` |
| Application providers, styles, app-specific types | `apps/<web|h5>/src/app/` |
| App shell composition | `apps/<web|h5>/src/widgets/` |
| Product capability | `apps/<web|h5>/src/features/<feature>/` |
| Business data/session | `apps/<web|h5>/src/entities/<entity>/` |
| App-private infrastructure | `apps/<web|h5>/src/shared/` |
| Reusable focused capability | `packages/{auth,http,i18n,object-storage,toolkit,ui}/` |

Routes stay thin: import the owning feature's public API and render its view.
Keep feature API, model/controller, UI, and feature-private helpers in that
feature slice. Use a slice `index.ts` for a feature API consumed outside the
slice.

## App and package boundaries

- Web and H5 may use the same package public export, for example
  `@ooiai/stackloom-auth/client-profile`; neither app imports files under the
  other app's `src/` tree.
- Keep views, routes, app providers, runtime wiring, and locale JSON files in
  their owning app even when the product capability exists in both apps.
- A package has one focused capability: `auth` for auth contracts/token storage,
  `http` for transport, `i18n` for reusable i18n helpers, `object-storage` for
  object-storage support, `toolkit` for generic utilities, and `ui` for shared
  UI primitives. Do not create a catch-all shared package.
- Packages do not import `apps/*/src/**`. Put product-specific behavior back in
  the owning app or feature.
- Run `pnpm check:architecture` from `frontend/` after changing imports or
  ownership. It enforces layer direction, feature public APIs, removed-framework
  imports, and application/package boundaries.

## Authentication isolation

Web composes `STACKLOOM_WEB_AUTH_PROFILE` and H5 composes
`STACKLOOM_H5_AUTH_PROFILE` from `@ooiai/stackloom-auth/client-profile`.
`createBrowserTokenStore(profile)` keeps their tokens in the matching
`stackloom:web:token` or `stackloom:h5:token` namespace. Do not share a token
key, token store, or client profile between the apps.

## UI decisions

`frontend/packages/ui` owns reusable UI primitives and project-level wrappers.
Feature UI belongs in its app's feature slice. Before adding a UI component,
read `UI-SKILL.md`; retain the existing compact admin density and reuse a
package primitive when it fits.

## i18n and API contracts

Read `rules/i18n.md` for app-local message ownership, `rules/stores.md` for
HTTP/runtime composition, `rules/lib-utils.md` for helper placement, and
`rules/architecture.md` for the executable layer contract.

## Validation

From `frontend/`, run the affected app checks and the workspace boundary check:

```bash
pnpm check:architecture
pnpm check:messages
pnpm check:routes
pnpm typecheck
```
