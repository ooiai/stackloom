# StackLoom H5 Shared Platform Design

## Status

Approved in conversation on 2026-08-11. This document records the approved design before implementation.

## Objective

Add an independently deployable `frontend/apps/h5` TanStack Start application for mobile members while extracting stable cross-application infrastructure from `apps/web`. The first H5 release contains sign-in, a protected home page, notifications, and account management. Web and H5 must share protocol mechanisms without sharing application routes, views, messages, or business orchestration.

## Constraints

- Work in the current checkout. Do not create a Git worktree.
- Preserve all existing dirty-worktree changes and do not commit or push.
- Keep the existing Web application on port 8606 and preserve its 36-route behavior.
- H5 uses port 8607 only after the existing process on that port is identified as this checkout's obsolete Web Vite process and stopped by exact PID.
- Do not import `frontend/apps/web/src/**` from H5 or `frontend/apps/h5/src/**` from Web.
- Frontend IDs remain hashid `string` values.
- UI primitives stay framework-neutral and business-neutral in `@ooiai/stackloom-ui`.
- H5 and Web message catalogs remain app-local.
- New production behavior follows test-driven development: observe the focused test fail for the missing behavior before implementing it.

## Considered Approaches

### Capability packages with application policy injection — selected

Extract HTTP, authentication, object storage, i18n runtime, and proven common utilities into focused workspace packages. Each application supplies its client identity, token-storage namespace, navigation, notification, and message-catalog policies.

This creates explicit reusable interfaces while preventing Web routing, Web messages, and desktop shell behavior from leaking into H5.

### One `packages/platform` package — rejected

A single package would reduce the number of package manifests but would couple HTTP, authentication, i18n, storage, and UI integration. It would become an application-level service locator and make independent package testing and ownership unclear.

### Copy Web infrastructure into H5 and extract later — rejected

This would reproduce the current `TOPEDU_WEB` identity bug, token-storage collision, routing coupling, and oversized HTTP client. It would also make later extraction riskier because two implementations would immediately diverge.

## Workspace Architecture

```text
frontend/
├── apps/
│   ├── web/
│   └── h5/
│       ├── e2e/
│       ├── scripts/
│       ├── src/
│       │   ├── app/
│       │   ├── routes/
│       │   ├── widgets/
│       │   ├── features/
│       │   ├── entities/
│       │   └── shared/
│       ├── components.json
│       ├── eslint.config.mjs
│       ├── package.json
│       ├── playwright.config.ts
│       ├── tsconfig.json
│       └── vite.config.ts
└── packages/
    ├── auth/
    ├── http/
    ├── i18n/
    ├── object-storage/
    ├── toolkit/
    ├── ui/
    ├── eslint-config/
    └── typescript-config/
```

Both applications use the same application-layer direction:

```text
app/routes -> widgets -> features -> entities -> shared
```

Cross-application runtime dependencies use this package direction:

```text
apps/web ----\
              +--> auth ----------> http
apps/h5 -----/     object-storage -> http
              +--> i18n
              +--> toolkit
              +--> ui
```

`http` must not import `auth`. Authentication behavior is supplied to the HTTP factory through ports, preventing a dependency cycle.

## Shared Package Contracts

### `@ooiai/stackloom-http`

Owns transport mechanisms:

- a single configured Axios instance per application;
- request/response types and content types;
- request signing, encryption/decryption, device headers, cancellation, upload, download, and path helpers;
- refresh coordination and retry queue driven through an injected authentication runtime;
- normalized transport errors;
- SSE connection, refresh, reconnect, and status behavior.

The package accepts application policy through a configuration contract equivalent to:

```ts
export interface HttpRuntime {
  baseUrl: string
  signatureKey: string
  client: RequestClientProfile
  authentication: HttpAuthenticationRuntime
  onAuthenticationLost(): void
  onError(error: NormalizedHttpError): Promise<never>
}

export interface RequestClientProfile {
  scope: string
  clientId: string
}

export interface HttpAuthenticationRuntime {
  getAccessToken(): string | undefined
  refreshAccessToken(): Promise<string | null>
  clearAuthentication(): void
}

export interface HttpClient {
  get<T>(url: string, params?: unknown, config?: HttpRequestConfig): Promise<T>
  post<T>(url: string, data?: unknown, config?: HttpRequestConfig): Promise<T>
  put<T>(url: string, data?: unknown, config?: HttpRequestConfig): Promise<T>
  delete<T>(url: string, params?: unknown, config?: HttpRequestConfig): Promise<T>
}
```

The package defines these ports itself and must not import `@ooiai/stackloom-auth`, either
application router, application i18n, `sonner`, or app-local aliases. Auth profiles and
token stores satisfy the ports when each application composes its runtime.

### `@ooiai/stackloom-auth`

Owns the backend authentication protocol shared by Web and H5:

- token, tenant-option, sign-in, refresh, logout, and tenant-switch contracts;
- the two-phase sign-in API;
- Basic authorization encoding;
- browser token-store factory with an application-specific namespace;
- client profiles for Web and H5.

It does not own sign-in forms, captcha presentation, routing, success messages, or application providers.

The two client profiles are:

```ts
export const STACKLOOM_WEB_AUTH_PROFILE = {
  scope: "STACKLOOM_WEB",
  clientId: "STACKLOOM_WEB",
  basicTag: "stackloom_web::basic",
  basicAuth: "stackloom_web::auth",
  basicRefreshToken: "stackloom_web::refresh_token",
  storageNamespace: "stackloom:web",
} as const

export const STACKLOOM_H5_AUTH_PROFILE = {
  scope: "STACKLOOM_H5",
  clientId: "STACKLOOM_H5",
  basicTag: "stackloom_h5::basic",
  basicAuth: "stackloom_h5::auth",
  basicRefreshToken: "stackloom_h5::refresh_token",
  storageNamespace: "stackloom:h5",
} as const
```

Separate storage namespaces prevent Web and H5 sessions from overwriting each other when they share an origin during development or deployment.

### `@ooiai/stackloom-object-storage`

Owns:

- STS, signed-URL, remote-image, and remote-object contracts;
- object reference normalization and public URL resolution;
- S3-compatible upload and existence checks;
- file checksum and upload-key strategies.

The backend API factory accepts an `HttpClient`. The package must not import Web authentication, Web routing, Web messages, or feature components.

### `@ooiai/stackloom-i18n`

Owns the programmatic i18n runtime:

- supported locale type and locale resolution;
- locale-cookie parsing and writing;
- `MessageTree`, `TranslateFn`, and value interpolation;
- React provider and `useI18n` hook;
- a message-loader factory that accepts each application's module loaders.

Messages stay under each app:

```text
apps/web/src/shared/i18n/messages/{locale}/...
apps/h5/src/shared/i18n/messages/{locale}/...
```

H5 loads only `common`, `errors`, `auth`, `navigation`, `notifications`, and `account` in its first release.

### `@ooiai/stackloom-toolkit`

Owns only utilities with confirmed Web and H5 consumers:

- date/time formatting;
- name abbreviation;
- debounced-value hook;
- clipboard hook;
- framework-neutral persisted-state primitives required outside authentication.

Image helpers, permission logic, and other Web-only code remain app-local until H5 has a real consumer.

## H5 Application Design

### Routes

| Route | Access | Owner |
|---|---|---|
| `/signin` | public | `features/authentication` |
| `/` | authenticated | `features/home` rendered by `widgets/mobile-shell` |
| `/notifications` | authenticated | `features/notifications` |
| `/account` | authenticated | `features/account` |
| unmatched route | public error surface | root route |

Route files are thin. They import a feature or widget public API and contain no HTTP calls, form schema, or business state machine.

### Mobile shell

`widgets/mobile-shell` owns the safe-area container, compact header, content outlet, and bottom navigation. It may depend on H5 features/entities and shared UI primitives, but it is not promoted into `packages/ui` because its routes and labels are H5 application policy.

### Authentication flow

H5 uses the same two-phase backend protocol as Web:

1. submit account, password, and captcha to obtain tenant membership options;
2. select an active membership;
3. submit the exact `membership_id + tenant_id` pair;
4. persist the token pair in the H5 namespace;
5. navigate to the validated return path or `/`;
6. refresh through the shared auth/http runtime;
7. clear only the H5 session and redirect to `/signin` when refresh fails.

The H5 view/controller may be mobile-specific. No Web feature component is reused.

### Notifications and account

The first release uses the existing backend contracts required by the current member experience. API contracts that are truly identical can live in a shared capability package only when they are protocol-level; page-specific view models and query/controller state remain in H5 features.

## Backend Client Identification

The current middleware only checks whether a Basic credential is in a flat allowlist. It does not consume `Scope` or `X-Client-ID`, so changing a frontend enum alone cannot provide trustworthy client identification.

The backend design therefore adds an application-owned authentication client registry:

- Web and H5 have different Basic values and client IDs;
- authentication requests include both Basic authorization and `X-Client-ID`;
- the auth transport layer resolves the Basic value to a configured client profile;
- the request is rejected when the Basic value and `X-Client-ID` do not describe the same profile;
- resolved client identity is available to auth request logging and signin/refresh handlers;
- the general Bearer-token permission path remains unchanged in this release.

Both `backend/config.yml` and `backend/config.yml.prod` replace the incorrectly copied Topedu credentials with the encoded StackLoom Web/H5 profiles. Values are generated and verified from the source profile strings rather than maintained with misleading comments.

This release does not modify the shared `neocrates::AuthModel` session shape. Persisting client identity inside every Redis session is a separate backend protocol migration and is unnecessary to validate the login channel at the auth boundary.

## Configuration and Delivery

- Web remains on port 8606.
- H5 uses port 8607 after safe removal of the verified obsolete Web listener currently occupying it.
- Both Vite applications load environment values from the `frontend/` workspace root.
- Public runtime values use `VITE_STACKLOOM_*`; secrets are not committed.
- Root scripts expose explicit `dev:web`, `dev:h5`, `start:web`, `start:h5`, `test:e2e:web`, and `test:e2e:h5` commands while preserving existing Web-compatible aliases.
- Makefile provides separate `web` and `h5` targets.
- Docker delivery uses separate Web and H5 services/images or a parameterized build target without making runtime paths conditional inside application code.
- No H5 OpenResty server block is added until a development domain is supplied. Local and direct-port browser acceptance are required meanwhile.

## Architecture Enforcement

The reusable FSD checker moves to a workspace script that accepts an application root. Web and H5 invoke it independently. Each app retains app-specific route and message checks because their manifests and message modules differ.

Rules include:

- complete application-layer dependency direction;
- no cross-slice deep imports;
- named public APIs for externally consumed feature/entity/widget slices;
- no imports between `apps/web` and `apps/h5`;
- no application imports from runtime packages;
- no HTTP/router/i18n imports in `packages/ui`;
- no application messages in `packages/i18n`.

Frontend skill documentation is rewritten around this two-application architecture. Skill changes are pressure-tested with subagents before and after modification.

## Error Handling

- `@ooiai/stackloom-http` normalizes transport and backend response errors without displaying UI.
- Each app binds the normalized error to its own translator and toast surface.
- Backend `error_key` remains the source for localized business errors.
- Refresh failure clears only the active application's token namespace.
- H5 route guards preserve a validated same-origin return path and reject external or malformed return URLs.
- Object-storage upload errors retain endpoint/bucket/key diagnostic context without logging credentials or tokens.

## Test and Acceptance Strategy

### Shared packages

- HTTP request headers differ correctly between Web and H5 profiles.
- Basic/client-ID mismatch is rejected by backend tests.
- token namespaces do not collide.
- one refresh request serves concurrent expired requests and retries them once.
- refresh failure clears the injected token store and invokes the injected sign-in callback.
- i18n runtime resolves locales, interpolates values, and loads only application-supplied modules.
- object references, STS normalization, checksums, and upload keys retain current behavior.

### Existing Web regression

- frozen workspace install;
- typecheck, lint, tests, architecture, messages, routes, and build;
- all 36 route checks remain valid;
- production Start smoke;
- real `stackloomdev.ooiai.com` public and authenticated Playwright baseline.

### H5 acceptance

- focused tests for sign-in payloads, tenant selection, return-path validation, token isolation, notification mapping, and logout;
- H5 typecheck, lint, tests, architecture, messages, routes, and build;
- local production Start smoke for 200 pages and a 404 route;
- Chromium mobile viewport verification for sign-in, protected redirect, home, notifications, account, locale, theme, and safe-area layout;
- Web on 8606 and H5 on 8607 run concurrently.

### Backend acceptance

- Rust formatting, check, clippy, and tests for affected workspaces;
- focused middleware/auth-client profile tests;
- live Web login and live H5 login prove the expected client profile is accepted;
- a mismatched Basic/client-ID pair is rejected.

## Explicit Non-Goals

- No H5 clone of the admin CRUD routes.
- No cross-application feature or widget imports.
- No full offline/PWA write queue.
- No App-to-H5 SSO or token transfer through URLs.
- No persistence of client identity inside the shared Redis `AuthModel` in this release.
- No H5 production/development domain configuration before the domain is supplied.
- No unrelated decomposition of large Web business controllers during the H5 delivery.
