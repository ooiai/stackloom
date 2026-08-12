# Frontend HTTP and runtime composition

HTTP transport is a focused package capability. Import transport and auth
contracts from their public package exports; compose each application's runtime
inside that application's `src/shared/api/` or session entity.

| Need | Owner |
| --- | --- |
| HTTP client primitives | `@ooiai/stackloom-http` |
| Auth API, profiles, token store | `@ooiai/stackloom-auth` |
| Web HTTP runtime | `apps/web/src/shared/api/http/` |
| H5 HTTP runtime | `apps/h5/src/shared/api/` and `entities/session/` |
| Feature endpoint contract/call | owning `features/<feature>/api/` |

Keep endpoint request/response contracts beside the owning feature when they are
product-specific. Keep query/controller state in the feature model, not in a
transport package.

Web uses `STACKLOOM_WEB_AUTH_PROFILE`; H5 uses
`STACKLOOM_H5_AUTH_PROFILE`. Compose each runtime with its matching profile and
token store. These profiles have separate client identity, request headers, and
token namespaces. A feature must not import another application's HTTP runtime,
session, or source file.

## Current composition reference

- Web runtime: `apps/web/src/shared/api/http/client.ts` imports
  `STACKLOOM_WEB_AUTH_PROFILE` from
  `@ooiai/stackloom-auth/client-profile` and `createBrowserTokenStore` from
  `@ooiai/stackloom-auth/token-store`.
- H5 runtime: `apps/h5/src/shared/api/h5-runtime.ts`; its session composition is
  `apps/h5/src/entities/session/model/h5-session.ts` and the public session API
  is `apps/h5/src/entities/session/index.ts`.
- H5 account code consumes `h5AuthApi` and `h5Session` from
  `@/entities/session` in `features/account/model/use-account-controller.ts`.
  Account UI receives controller view props/callbacks; it does not own session
  reads, logout orchestration, or a `useSession` public API.

Do not create a generic app-shared store or a second ad-hoc HTTP client. If a
transport capability is truly app-independent, add it to the focused `http` or
`auth` package without importing application source.
