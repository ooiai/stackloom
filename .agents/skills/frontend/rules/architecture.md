# Frontend architecture

This is the current StackLoom architecture. Apply it to both `frontend/apps/web`
and `frontend/apps/h5`.

```text
apps/<app>/src/
├── app/        # providers, global styles, app-specific types
├── routes/     # TanStack file routes; thin composition only
├── widgets/    # application shells and cross-feature composition
├── features/   # user-facing capabilities
├── entities/   # business entities and session state
└── shared/     # app-private infrastructure and app-local i18n
```

Layer direction is `app/routes -> widgets -> features -> entities -> shared`.
An isolated `features`, `entities`, or `widgets` slice exposes an `index.ts` when
another slice consumes it; do not bypass that public API.

## Required output shape

- Before proposing a path or import, inspect the owning app's existing slice and
  public `index.ts`. If the capability already exists, reuse its exact filenames
  and exported symbols; do not create synonym/near-duplicate files or exports.
  Propose a new path only when no existing owner exists.
- A route in `src/routes/` imports an owning feature or widget public API and
  contains route composition only.
- A product capability stays in one app's `src/features/<feature>/` with its
  API, model/controller, UI, and private helpers together.
- App-specific session/runtime composition belongs in its app's `entities` or
  `shared` layer; providers remain in its `app` layer.
- Shared capability code belongs only in a focused package with a public export.
  Packages cannot import `apps/*/src/**`.

Web and H5 are peers. Do not import a Web `src` file from H5 or an H5 `src` file
from Web. If both need a reusable capability, consume a focused package such as
`@ooiai/stackloom-auth`, `@ooiai/stackloom-http`,
`@ooiai/stackloom-i18n`, `@ooiai/stackloom-object-storage`,
`@ooiai/stackloom-toolkit`, or `@ooiai/stackloom-ui`; keep app-specific UI and
runtime composition local.

## Ownership examples

| Concern | Correct owner |
| --- | --- |
| H5 notification view/controller | `apps/h5/src/features/notifications/` |
| Web notification view/controller | `apps/web/src/features/notifications/` |
| H5 protected notification route | `apps/h5/src/routes/_authenticated.notifications.tsx` |
| Web route | `apps/web/src/routes/` |
| H5 account menu/view | `apps/h5/src/features/account/ui/` |
| Shared token-store contract | `packages/auth` |
| Shared HTTP transport | `packages/http` |
| Application messages | each app's `src/shared/i18n/messages/` |

## Executable boundary

From `frontend/`, run `pnpm check:architecture`. The check rejects upward layer
imports, cross-slice internal imports, legacy top-level buckets, removed
framework imports, and application/package boundary violations.
