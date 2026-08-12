# StackLoom H5 Shared Platform Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver an independent `@ooiai/stackloom-h5` TanStack Start application with sign-in, protected home, notifications, and account pages while moving stable Web/H5 infrastructure into focused workspace packages and adding trustworthy backend Web/H5 auth-client identification.

**Architecture:** Web and H5 remain separate FSD applications and never import each other's source. Shared packages provide mechanism through explicit ports; each app injects client identity, token namespace, routing, notification, and message-catalog policy. Backend auth resolves and validates the Basic credential plus `X-Client-ID` pair without changing the shared Redis `AuthModel` shape.

**Tech Stack:** pnpm 11.17.0, Turbo 2.10.9, Node 24.14.0, TanStack Start/Router, Vite 8, React 19, TypeScript 5.9, Tailwind CSS 4, Axios, TanStack Query, Node test runner/Vitest/Playwright, Rust/Axum/neocrates middleware.

## Global Constraints

- Work only in `/home/ubuntu/Desktop/coding/ooiai/stackloom`; no temporary checkout or Git worktree.
- Preserve existing dirty changes. Do not commit, push, stage unrelated files, or replace the existing zero-byte `.codex` file.
- The approved design is `docs/superpowers/specs/2026-08-11-h5-shared-platform-design.md`.
- Web stays on 8606 with all 36 routes. H5 uses 8607 only after the current 8607 process is verified by `/proc/<pid>/cwd` and command line as this checkout's obsolete Web Vite process.
- H5 first release routes are `/signin`, `/`, `/notifications`, and `/account` plus a real 404.
- `apps/web` and `apps/h5` never import each other's `src` trees.
- Shared packages contain no application routes, messages, toast calls, or app aliases.
- Backend-facing frontend IDs remain `string`.
- Web and H5 message JSON remains app-local; only i18n runtime is shared.
- No production behavior before a focused test fails for the missing behavior.
- No H5 OpenResty/domain edit until the user supplies the H5 development domain.

---

### Task 1: Freeze Baselines and Add Workspace Boundary Fixtures

**Files:**
- Create: `frontend/scripts/check-app-boundaries.mjs`
- Create: `frontend/scripts/check-app-boundaries.test.mjs`
- Modify: `frontend/apps/web/scripts/check-architecture.mjs`
- Modify: `frontend/apps/web/package.json`
- Modify: `frontend/package.json`

**Interfaces:**
- Produces `findAppBoundaryViolations({ appRoot, workspaceRoot }): Promise<Violation[]>` for both applications.
- Existing Web `check:architecture` remains the public command and delegates to the workspace checker.

- [x] **Step 1: Record the current repository and runtime baseline**

Run from repository root:

```bash
git status --short
git diff --check
ss -ltnp | rg ':6620\\b|:8606\\b|:8607\\b'
```

Record exact PIDs/cwd/commands for 8606 and 8607 in this plan before stopping anything.

Baseline captured on 2026-08-11 before any process action:

- `8606`: PID `355890`; cwd `/home/ubuntu/Desktop/coding/ooiai/stackloom/frontend/apps/web`; command `node .../vite/bin/vite.js dev` launched through `frontend/apps/web/node_modules/.bin/vite`.
- `8607`: PID `399590`; cwd `/home/ubuntu/Desktop/coding/ooiai/stackloom/frontend/apps/web`; command `node .../vite/bin/vite.js dev` launched through `frontend/apps/web/node_modules/.bin/vite`.
- `6620`: PID `203023`; executable name `monolith`; no process action is authorized or required for this task.

- [x] **Step 2: Write failing application-boundary tests**

Create table-driven temporary app fixtures that assert these literal violations:

```js
test("rejects imports from another application", async () => {
  const violations = await runFixture({
    app: "h5",
    source: 'import "../../../web/src/shared/api/http/client"',
  })
  assert.deepEqual(violations.map(({ rule }) => rule), ["cross-app-import"])
})

test("rejects application aliases from workspace packages", async () => {
  const violations = await runPackageFixture('import "@/shared/i18n/provider"')
  assert.deepEqual(violations.map(({ rule }) => rule), ["package-app-import"])
})
```

- [x] **Step 3: Run the focused test and observe RED**

```bash
cd frontend
node --test scripts/check-app-boundaries.test.mjs
```

Expected: failure because the workspace checker/export does not exist.

- [x] **Step 4: Implement the parameterized checker and Web adapter**

Move only generic FSD/cross-app/package rules into the workspace script. Keep Web route-count and message-module rules app-local.

- [x] **Step 5: Verify GREEN and Web architecture compatibility**

```bash
cd frontend
node --test scripts/check-app-boundaries.test.mjs
pnpm --filter @ooiai/stackloom-web check:architecture
pnpm check:architecture
```

Expected: fixture tests pass and current Web boundaries remain valid.

### Task 2: Extract the Shared i18n Runtime

**Files:**
- Create: `frontend/packages/i18n/package.json`
- Create: `frontend/packages/i18n/tsconfig.json`
- Create: `frontend/packages/i18n/eslint.config.mjs`
- Create: `frontend/packages/i18n/src/index.ts`
- Create: `frontend/packages/i18n/src/messages.ts`
- Create: `frontend/packages/i18n/src/provider.tsx`
- Create: `frontend/packages/i18n/src/locale-cookie.ts`
- Create: `frontend/packages/i18n/src/messages.test.ts`
- Modify: `frontend/apps/web/src/shared/i18n/messages.ts`
- Modify: `frontend/apps/web/src/shared/i18n/provider.tsx`
- Modify: `frontend/apps/web/src/shared/i18n/server.ts`
- Modify: `frontend/apps/web/package.json`

**Interfaces:**
- Produces `AppLocale`, `MessageTree`, `TranslateFn`, `resolveLocale`, `getMessageValue`, `createMessageLoader`, `I18nProvider`, `useI18n`, `readLocaleCookie`, and `writeLocaleCookie`.
- Consumes app-supplied locale/module loader maps; does not contain JSON messages.

- [x] **Step 1: Write failing package tests**

Cover hand-derived behavior:

```ts
test("loads only modules supplied by an application", async () => {
  const load = createMessageLoader({
    locales: ["zh-CN", "en-US"],
    defaultLocale: "zh-CN",
    loaders: {
      "zh-CN": { common: async () => ({ greeting: "你好" }) },
      "en-US": { common: async () => ({ greeting: "Hello" }) },
    },
  })
  assert.deepEqual(await load("en-US"), { common: { greeting: "Hello" } })
})

test("interpolates literal translation values", () => {
  assert.equal(translate({ greeting: "Hello {name}" }, "greeting", { name: "Ada" }), "Hello Ada")
})
```

- [x] **Step 2: Run RED**

```bash
cd frontend
pnpm --filter @ooiai/stackloom-i18n test
```

Expected: package or exported functions missing.

- [x] **Step 3: Implement the package and Web compatibility facade**

Web's existing import paths remain temporarily valid by re-exporting package runtime APIs while its message loader continues to reference Web JSON modules.

- [x] **Step 4: Run GREEN and Web message checks**

```bash
cd frontend
pnpm --filter @ooiai/stackloom-i18n test
pnpm --filter @ooiai/stackloom-i18n typecheck
pnpm --filter @ooiai/stackloom-web check:messages
pnpm --filter @ooiai/stackloom-web typecheck
```

### Task 3: Extract Toolkit Utilities With Two Real Consumers

**Files:**
- Create: `frontend/packages/toolkit/package.json`
- Create: `frontend/packages/toolkit/tsconfig.json`
- Create: `frontend/packages/toolkit/eslint.config.mjs`
- Create: `frontend/packages/toolkit/src/date/time.ts`
- Create: `frontend/packages/toolkit/src/text/name-abbreviation.ts`
- Create: `frontend/packages/toolkit/src/hooks/use-debounced-value.ts`
- Create: `frontend/packages/toolkit/src/hooks/use-copy-to-clipboard.ts`
- Create: `frontend/packages/toolkit/src/persisted-state/persisted-state.ts`
- Create: `frontend/packages/toolkit/src/persisted-state/storage-cipher.ts`
- Create: `frontend/packages/toolkit/src/index.ts`
- Create: `frontend/packages/toolkit/src/date/time.test.ts`
- Create: `frontend/packages/toolkit/src/text/name-abbreviation.test.ts`
- Create: `frontend/packages/toolkit/src/persisted-state/persisted-state.test.ts`
- Modify: matching Web `src/shared/lib/**` modules into temporary re-export facades
- Modify: `frontend/apps/web/package.json`

**Interfaces:**
- Produces explicit subpath exports for date, text, debounce, clipboard, and persisted-state primitives used by both applications.
- Does not absorb Web-only image or permission helpers.

- [x] **Step 1: Write literal behavior tests for date/name formatting and persisted-state namespace isolation**
- [x] **Step 2: Run the focused tests and observe missing exports**
- [x] **Step 3: Move the existing pure implementations without changing behavior**
- [x] **Step 4: Point Web facades to the package and run package/Web tests**

```bash
cd frontend
pnpm --filter @ooiai/stackloom-toolkit test
pnpm --filter @ooiai/stackloom-toolkit typecheck
pnpm --filter @ooiai/stackloom-web test
pnpm --filter @ooiai/stackloom-web typecheck
```

### Task 4: Create Auth Client Profiles and Backend Pair Validation

**Files:**
- Create: `frontend/packages/auth/package.json`
- Create: `frontend/packages/auth/tsconfig.json`
- Create: `frontend/packages/auth/src/client-profile.ts`
- Create: `frontend/packages/auth/src/contracts.ts`
- Create: `frontend/packages/auth/src/token-store.ts`
- Create: `frontend/packages/auth/src/auth-api.ts`
- Create: `frontend/packages/auth/src/client-profile.test.ts`
- Create: `frontend/packages/auth/src/token-store.test.ts`
- Create: `frontend/packages/http/package.json`
- Create: `frontend/packages/http/tsconfig.json`
- Create: `frontend/packages/http/src/contracts.ts`
- Modify: `frontend/apps/web/src/shared/config/enums.ts`
- Modify: `frontend/apps/web/src/features/authentication/api/auth.api.ts`
- Modify: `frontend/apps/web/src/features/authentication/api/auth.contracts.ts`
- Create: `backend/crates/common/src/config/auth_client.rs`
- Modify: `backend/crates/common/src/config/mod.rs`
- Modify: `backend/crates/common/src/config/env_config.rs`
- Modify: `backend/crates/api-http/src/auth/mod.rs`
- Create: `backend/crates/api-http/src/auth/client_identity.rs`
- Modify: `backend/crates/app/src/lib.rs`
- Modify: `backend/config.yml`
- Modify: `backend/config.yml.prod`

**Interfaces:**
- Produces `STACKLOOM_WEB_AUTH_PROFILE`, `STACKLOOM_H5_AUTH_PROFILE`, `AuthClientProfile`, `TokenStore`, `createBrowserTokenStore`, and `createAuthApi`.
- Establishes the dependency-neutral HTTP contracts `RequestClientProfile`, `HttpAuthenticationRuntime`, `HttpRequestConfig`, and `HttpClient`. The auth package may import these types; the HTTP package must never import the auth package.
- Backend produces `AuthClientIdentity { client_id: String, scope: String }` inserted as an auth-router request extension after Basic/client-ID pair validation.
- The application CORS layer allows the exact `X-Client-ID` and `Scope` request headers in addition to the existing authorization/content headers.

- [x] **Step 1: Write frontend RED tests for distinct profiles and storage isolation**

```ts
test("web and h5 never share token storage keys", () => {
  assert.notEqual(webStore.key, h5Store.key)
  assert.equal(webStore.key, "stackloom:web:token")
  assert.equal(h5Store.key, "stackloom:h5:token")
})

test("auth requests use the profile basic credential and client id", async () => {
  await createAuthApi(recordingHttp, STACKLOOM_H5_AUTH_PROFILE).queryTenants(input)
  assert.deepEqual(recorded.headers, {
    Authorization: `Basic ${doubleBase64("stackloom_h5::auth")}`,
    "X-Client-ID": "STACKLOOM_H5",
    Scope: "STACKLOOM_H5",
  })
})
```

- [x] **Step 2: Write backend RED tests for accepted and mismatched pairs**

Add table cases for Web valid, H5 valid, Web Basic with H5 client ID rejected, unknown Basic rejected, and missing client ID rejected.

```bash
cd backend
cargo test -p api-http auth_client_identity -- --nocapture
```

Expected: failure because profile parsing/validation is absent.

- [x] **Step 3: Implement frontend profiles/token store/auth API**

Use exact profile values from the approved design. Do not retain `TOPEDU_WEB` or `topedu::*` aliases.

- [x] **Step 4: Implement backend configured registry and auth-router middleware**

Keep neocrates' generic interceptor intact. Add StackLoom auth-client validation at the auth router only and flatten configured Basic values into the existing middleware allowlist.

Update the application CORS layer to allow `X-Client-ID` and `Scope`, and add a focused preflight assertion so browser login cannot be blocked before the auth router sees the request.

- [x] **Step 5: Replace config values with verified double-base64 profiles**

Generate the six encoded values from the literal source strings in a test/helper. Never hand-copy an encoded value without decoding it in verification.

- [x] **Step 6: Run GREEN**

```bash
cd frontend
pnpm --filter @ooiai/stackloom-auth test
pnpm --filter @ooiai/stackloom-auth typecheck
pnpm --filter @ooiai/stackloom-web test
cd ../backend
cargo fmt --check --all
cargo test -p api-http auth_client_identity -- --nocapture
cargo test -p app cors_allows_auth_client_headers -- --nocapture
```

### Task 5: Implement HTTP Runtime Through Injected Ports

**Files:**
- Modify: `frontend/packages/http/package.json`
- Modify: `frontend/packages/http/tsconfig.json`
- Create: `frontend/packages/http/eslint.config.mjs`
- Modify: `frontend/packages/http/src/contracts.ts`
- Create: `frontend/packages/http/src/client.ts`
- Create: `frontend/packages/http/src/refresh-coordinator.ts`
- Create: `frontend/packages/http/src/request-crypto.ts`
- Create: `frontend/packages/http/src/device-info.ts`
- Create: `frontend/packages/http/src/request-signing.ts`
- Create: `frontend/packages/http/src/sse.ts`
- Create: `frontend/packages/http/src/index.ts`
- Create: `frontend/packages/http/src/client.test.ts`
- Create: `frontend/packages/http/src/refresh-coordinator.test.ts`
- Create: `frontend/packages/http/src/sse.test.ts`
- Modify: `frontend/apps/web/src/shared/api/http/client.ts`
- Modify: `frontend/apps/web/src/shared/api/http/errors.ts`
- Modify: `frontend/apps/web/src/app/providers/setup-http-runtime.tsx`
- Modify: `frontend/apps/web/package.json`

**Interfaces:**
- Consumes only its own `RequestClientProfile` and `HttpAuthenticationRuntime` ports. Application composition passes compatible auth profile/runtime objects.
- Produces `createHttpClient(runtime): HttpClient`, normalized errors, and SSE transport.
- Application callbacks own translation, toast, token-loss navigation, and router behavior.

- [x] **Step 1: Extend the existing HTTP characterization test before moving code**

Add observable cases for profile headers, request encryption, one refresh for two simultaneous token-expired responses, one retry only, token clearing, and injected navigation callback.

- [x] **Step 2: Run RED for the desired factory API**

```bash
cd frontend
pnpm --filter @ooiai/stackloom-http test
```

- [x] **Step 3: Implement minimal transport modules**

Keep one Axios instance per factory call. `http` must not import `sonner`, TanStack Router, app config, app i18n, or `@/`.

- [x] **Step 4: Replace Web client internals with a configured package instance**

Retain the Web facade exports `get`, `post`, `put`, `del`, `upload`, `download`, `path`, `createSSE`, `sse`, `getStoreToken`, and `refreshToken` while feature callers migrate incrementally.

- [x] **Step 5: Run GREEN and mutation-check the refresh path**

```bash
cd frontend
pnpm --filter @ooiai/stackloom-http test
pnpm --filter @ooiai/stackloom-web test
pnpm --filter @ooiai/stackloom-web typecheck
pnpm --filter @ooiai/stackloom-web build
```

### Task 6: Extract Object Storage

**Files:**
- Create: `frontend/packages/object-storage/package.json`
- Create: `frontend/packages/object-storage/tsconfig.json`
- Create: `frontend/packages/object-storage/src/contracts.ts`
- Create: `frontend/packages/object-storage/src/api.ts`
- Create: `frontend/packages/object-storage/src/object-ref.ts`
- Create: `frontend/packages/object-storage/src/file-checksum.ts`
- Create: `frontend/packages/object-storage/src/uploader.ts`
- Create: `frontend/packages/object-storage/src/index.ts`
- Create: `frontend/packages/object-storage/src/object-ref.test.ts`
- Create: `frontend/packages/object-storage/src/uploader.test.ts`
- Modify: `frontend/apps/web/src/shared/api/object-storage/**`
- Modify: `frontend/apps/web/package.json`

**Interfaces:**
- Consumes `HttpClient` as an injected interface.
- Produces `createObjectStorageApi(http)`, `createAwsS3Uploader`, `normalizeAwsObjectRef`, `resolveAwsObjectUrl`, and storage DTOs.

- [x] **Step 1: Write/port behavior tests for reference normalization, credential mapping, and upload keys**
- [x] **Step 2: Run RED against missing package exports**
- [x] **Step 3: Move pure storage code and inject HTTP for backend calls**
- [x] **Step 4: Keep Web compatibility facades and migrate package dependencies**
- [x] **Step 5: Run package and Web GREEN gates**

```bash
cd frontend
pnpm --filter @ooiai/stackloom-object-storage test
pnpm --filter @ooiai/stackloom-object-storage typecheck
pnpm --filter @ooiai/stackloom-web test
pnpm --filter @ooiai/stackloom-web build
```

### Task 7: Scaffold the Independent H5 Application

**Files:**
- Create: `frontend/apps/h5/package.json`
- Create: `frontend/apps/h5/tsconfig.json`
- Create: `frontend/apps/h5/eslint.config.mjs`
- Create: `frontend/apps/h5/components.json`
- Create: `frontend/apps/h5/vite.config.ts`
- Create: `frontend/apps/h5/playwright.config.ts`
- Create: `frontend/apps/h5/src/app/types/env.d.ts`
- Create: `frontend/apps/h5/src/app/styles/globals.css`
- Create: `frontend/apps/h5/src/app/providers/h5-providers.tsx`
- Create: `frontend/apps/h5/src/shared/config/runtime-config.ts`
- Create: `frontend/apps/h5/src/shared/i18n/messages.ts`
- Create: `frontend/apps/h5/src/shared/i18n/messages/{zh-CN,en-US}/{common,errors,auth,navigation,notifications,account}.json`
- Create: `frontend/apps/h5/src/shared/routing/return-to.ts`
- Create: `frontend/apps/h5/src/router.tsx`
- Create: `frontend/apps/h5/src/routeTree.gen.ts` through TanStack generation
- Create: `frontend/apps/h5/src/routes/__root.tsx`
- Create: `frontend/apps/h5/scripts/check-routes.mjs`
- Create: `frontend/apps/h5/scripts/check-messages.mjs`
- Create: `frontend/apps/h5/scripts/start-server.mjs`
- Create: `frontend/apps/h5/scripts/runtime-config.test.mjs`
- Modify: `frontend/package.json`
- Modify: `frontend/turbo.json` only if a task/output contract is missing

**Interfaces:**
- Produces package `@ooiai/stackloom-h5` with the same command surface as Web.
- H5 Vite port is 8607; production Start default is 8607; Docker can override with `PORT`.

- [x] **Step 1: Write failing H5 config, route, message, and app-boundary tests**
- [x] **Step 2: Run RED because the H5 package and routes are absent**
- [x] **Step 3: Safely resolve the existing 8607 listener**

Read PID, `/proc/<pid>/cwd`, executable, and command line. Stop only if it is the obsolete `apps/web` Vite process from this checkout. Recheck 8606 is unchanged.

- [x] **Step 4: Create the minimum TanStack Start shell and providers**

Providers compose H5-local Query, error binding, app-local message loaders, and shared i18n/UI packages. Do not copy the Web admin/member shell.

- [x] **Step 5: Add H5 checks and root workspace command aliases**

Root scripts expose `dev:web`, `dev:h5`, `start:web`, `start:h5`, `test:e2e:web`, and `test:e2e:h5`; existing `dev`, `start`, and `test:e2e` remain Web-compatible.

- [x] **Step 6: Run GREEN**

```bash
cd frontend
pnpm --filter @ooiai/stackloom-h5 test
pnpm --filter @ooiai/stackloom-h5 check:architecture
pnpm --filter @ooiai/stackloom-h5 check:messages
pnpm --filter @ooiai/stackloom-h5 check:routes
pnpm --filter @ooiai/stackloom-h5 typecheck
pnpm --filter @ooiai/stackloom-h5 build
```

### Task 8: Implement H5 Sign-In and Route Protection

**Files:**
- Create: `frontend/apps/h5/src/features/authentication/index.ts`
- Create: `frontend/apps/h5/src/features/authentication/model/use-signin-controller.ts`
- Create: `frontend/apps/h5/src/features/authentication/model/use-auth-verification.ts`
- Create: `frontend/apps/h5/src/features/authentication/lib/signin.helpers.ts`
- Create: `frontend/apps/h5/src/features/authentication/lib/signin.helpers.test.ts`
- Create: `frontend/apps/h5/src/features/authentication/ui/signin-page-view.tsx`
- Create: `frontend/apps/h5/src/features/authentication/ui/signin-form-fields.tsx`
- Create: `frontend/apps/h5/src/features/authentication/ui/signin-tenant-dialog.tsx`
- Create: `frontend/apps/h5/src/features/authentication/ui/captcha-slider.tsx`
- Create: `frontend/apps/h5/src/entities/session/index.ts`
- Create: `frontend/apps/h5/src/entities/session/model/h5-session.ts`
- Create: `frontend/apps/h5/src/shared/api/h5-runtime.ts`
- Create: `frontend/apps/h5/src/routes/signin.tsx`
- Create: `frontend/apps/h5/src/routes/_authenticated.tsx`
- Create: `frontend/apps/h5/e2e/authentication.spec.ts`

**Interfaces:**
- Consumes shared auth/http packages with `STACKLOOM_H5_AUTH_PROFILE`.
- Produces `ProtectedH5Route`, H5 session access, and a two-phase sign-in controller.

- [x] **Step 1: Write failing pure tests for payload shaping and return-path validation**

Cases include relative paths accepted, absolute/external URLs rejected, inactive membership blocked, and exact membership/tenant pair preserved.

- [x] **Step 2: Write a failing browser test for unauthenticated redirect**

At a 390x844 viewport, navigating to `/notifications` must reach `/signin` with a safe return path.

- [x] **Step 3: Implement H5 runtime, session entity, controller, and views**

Reuse shared protocol packages only. Keep presentation and controller app-local.

- [x] **Step 4: Run focused GREEN tests and a real login against the development backend**

Verify request headers identify `STACKLOOM_H5`, tenant selection works, the H5 token namespace is populated, and Web's namespace is unchanged.

Task 8 evidence: H5 source tests 13/13, mobile Chromium 2/2 at 390x844, H5 typecheck/lint/architecture/messages/routes/build/production handler, shared auth/http tests and typechecks, Web 5/5 tests/typecheck/lint/architecture/messages/36 routes/build, workspace boundaries/artifacts, cross-app scan, and diff checks passed. After the precisely identified stale backend was reloaded, captcha/tenants/account each returned HTTP 200 with H5 client identity, the selected active membership completed sign-in, the H5 namespace was populated, and the pre-seeded Web namespace remained unchanged. See `.superpowers/sdd/h5_shared_platform_implementation_plan/task-8-report.md`.

### Task 9: Implement Mobile Shell, Home, Notifications, and Account

**Files:**
- Create: `frontend/apps/h5/src/widgets/mobile-shell/index.ts`
- Create: `frontend/apps/h5/src/widgets/mobile-shell/ui/mobile-shell.tsx`
- Create: `frontend/apps/h5/src/widgets/mobile-shell/ui/mobile-header.tsx`
- Create: `frontend/apps/h5/src/widgets/mobile-shell/ui/mobile-bottom-navigation.tsx`
- Create: `frontend/apps/h5/src/features/home/index.ts`
- Create: `frontend/apps/h5/src/features/home/ui/home-page-view.tsx`
- Create: `frontend/apps/h5/src/features/notifications/index.ts`
- Create: `frontend/apps/h5/src/features/notifications/api/notification.contracts.ts`
- Create: `frontend/apps/h5/src/features/notifications/api/notification.api.ts`
- Create: `frontend/apps/h5/src/features/notifications/model/use-notifications-controller.ts`
- Create: `frontend/apps/h5/src/features/notifications/lib/notification.helpers.ts`
- Create: `frontend/apps/h5/src/features/notifications/lib/notification.helpers.test.ts`
- Create: `frontend/apps/h5/src/features/notifications/ui/notifications-page-view.tsx`
- Create: `frontend/apps/h5/src/features/account/index.ts`
- Create: `frontend/apps/h5/src/features/account/model/use-account-controller.ts`
- Create: `frontend/apps/h5/src/features/account/ui/account-page-view.tsx`
- Create: `frontend/apps/h5/src/routes/_authenticated.index.tsx`
- Create: `frontend/apps/h5/src/routes/_authenticated.notifications.tsx`
- Create: `frontend/apps/h5/src/routes/_authenticated.account.tsx`
- Create: `frontend/apps/h5/e2e/member-shell.spec.ts`

**Interfaces:**
- Mobile shell consumes route metadata and application translations.
- Feature APIs consume the H5 `HttpClient`; no Web feature contracts are imported.

- [x] **Step 1: Write failing tests for notification mapping and logout state transition**
- [x] **Step 2: Write failing mobile-browser tests for bottom navigation, safe-area shell, and four routes**
- [x] **Step 3: Implement the minimum feature controllers/views and public APIs**
- [x] **Step 4: Verify mobile viewport behavior, locale switching, theme, loading, empty, error, and populated states**

Task 9 evidence after Fix round 2: H5 Node tests 15/15 plus captcha component 1/1, mobile Chromium member shell 7/7 and Task 8 authentication regression 2/2 at 390x844, H5 typecheck/lint/architecture/messages/routes/build/production handler, shared UI theme/hydration 3/3, object-storage/auth/http/toolkit package gates, Web 6/6 tests/typecheck/lint/architecture/messages/36 routes/build plus theme shortcut 1/1, workspace boundaries/artifacts, process isolation, and diff checks passed. Browser API acceptance uses complete encrypted route fixtures matching the real notification/profile DTOs; it proves the `offset 0 -> 10 -> empty 10 -> 0` last-unread transition, exactly one `mark_read`, H5 request identity, zero unhandled mutation rejections, and that a deferred stale unread response cannot clamp the current all-filter page. No Task 9 credential-backed backend read or logout was run. See `.superpowers/sdd/h5_shared_platform_implementation_plan/task-9-report.md`.

### Task 10: Workspace Commands, Makefile, Docker, and Documentation

**Files:**
- Modify: `frontend/package.json`
- Modify: `Makefile`
- Create: `docker/frontend/Dockerfile.h5` or parameterize the existing Dockerfile only if both outputs remain explicit
- Modify: `docker/frontend/compose.yml`
- Modify: `README.md`
- Create: `frontend/apps/h5/README.md`
- Modify: `frontend/apps/web/README.md`

**Interfaces:**
- `make web` continues to run Web on 8606.
- `make h5` runs H5 on 8607.
- Docker exposes Web service key `frontend` and H5 service key `frontend-h5` with explicit ports; image labels are traceability metadata only, while each app's source owns its HTTP client profile.

- [x] **Step 1: Add command-contract tests or executable dry-run assertions before changing Makefile/scripts**
- [x] **Step 2: Add explicit Web/H5 scripts and Make targets**
- [x] **Step 3: Add the H5 Docker build/runtime contract without changing Web's image behavior**
- [x] **Step 4: Update documentation with app ownership, shared package boundaries, client profiles, and commands**
- [x] **Step 5: Validate Compose expansion and build both images**

Task 10: implementation complete pending independent review

### Task 11: Rewrite and Pressure-Test Frontend Skills

**Files:**
- Modify: `.agents/skills/frontend/SKILL.md`
- Modify: `.agents/skills/frontend/UI-SKILL.md`
- Modify: `.agents/skills/frontend/rules/architecture.md`
- Modify: `.agents/skills/frontend/rules/stores.md`
- Modify: `.agents/skills/frontend/rules/lib-utils.md`
- Modify: `.agents/skills/frontend/rules/i18n.md`
- Remove or replace only after provenance review: `.agents/skills/frontend/UIDESGIN.md`
- Create: `.agent/plan/h5_frontend_skill_pressure_evidence.md`

**Interfaces:**
- Future agents receive one current TanStack Start/Web/H5 rule set with no Next.js-era path instructions.

- [x] **Step 1: Record RED pressure scenarios from fresh subagents without the rewritten skill**

Scenarios cover: copying Web into H5, creating a generic `shared` dumping-ground, moving messages into a package, allowing cross-app imports, and using one token key/profile for both apps. Record verbatim decisions and rationalizations.

- [x] **Step 2: Rewrite the minimum guidance that addresses observed failures**

Use positive directory/package contracts for output-shape failures and hard prohibitions only for boundary violations.

- [x] **Step 3: Re-run the same scenarios with the rewritten skill**

Require convergence on independent apps, capability packages, app-local messages/views, client-profile isolation, and executable checks.

- [x] **Step 4: Check skill consistency and remove stale Next.js references**

```bash
rg -n 'Next.js|next-intl|frontend/app/|frontend/components/|frontend/stores/|frontend/types/' .agents/skills/frontend
```

Expected: no active StackLoom instructions pointing at deleted architecture; any historical warning must be explicitly marked non-authoritative.

Task 11 evidence: independently approved final nine-file revision `8d86999c026875bea9f1c2131da29719865bc1ec00be9d322feb645fdb452c5c`; one immutable RED and two fresh same-revision GREEN agents covered all five exact-path scenarios, stale references were absent, and forced Web/H5/UI boundary checks ran with zero cached tasks. See `.superpowers/sdd/h5_shared_platform_implementation_plan/task-11-report.md` and the final ledger entries.

### Task 12: Full Verification and Evidence Handoff

**Files:**
- Modify: `.agent/plan/h5_shared_platform_implementation_plan.md` with checked steps and exact results
- Modify: `.agent/plan/h5_frontend_skill_pressure_evidence.md` with RED/GREEN evidence

- [x] **Step 1: Run the full frontend gate from a fresh frozen install**

```bash
cd frontend
pnpm install --frozen-lockfile --trust-lockfile
pnpm typecheck
pnpm check:architecture
pnpm check:messages
pnpm check:routes
pnpm lint
pnpm test
pnpm build
pnpm analyze:bundle
```

- [x] **Step 2: Run the full backend gate**

```bash
cd backend
cargo fmt --check --all
cargo check --workspace
cargo clippy --workspace -- -D warnings
cargo test --workspace
```

- [x] **Step 3: Run production Start and Docker smoke tests**

Verify Web 8606 and H5 8607 independently return 200 for intended routes and 404 for missing routes. Verify both Docker images start under Node 24.14.0 and proxy expected backend paths.

- [x] **Step 4: Run real browser acceptance**

Web: repeat the existing `stackloomdev.ooiai.com` public and authenticated baseline.

H5: use Chromium 390x844 against the direct H5 port until an H5 domain is supplied. Cover unauthenticated redirect, real sign-in, home, notifications, account, logout, locale, theme, and Web/H5 token isolation.

- [x] **Step 5: Run final source and diff scans**

```bash
rg -n 'TOPEDU_WEB|topedu::|@/src/|apps/web/src|apps/h5/src' frontend backend/config.yml backend/config.yml.prod --glob '!pnpm-lock.yaml'
git diff --check
git status --short
```

Expected: no stale Topedu client identity, no legacy aliases, no cross-app imports, and no whitespace errors. Report unrelated pre-existing dirty changes separately.

Task 12 evidence: the frozen frontend install and every forced frontend gate passed with zero cached tasks; Web/H5 final Start artifacts and Node 24.14.0 Docker images passed independent page/404 and gateway-proxy checks. Real Chrome completed Web public/member/admin and H5 390x844 redirect/two-phase sign-in/home/notifications/account/theme/locale/logout/token-isolation flows with real HTTP 200 responses and the correct per-app identity headers. RED-proven Task 12 repairs moved CORS origins into auth-client configuration, allowed the complete fixed shared-client header set, aligned the standalone Web image trace label, and removed stale Topedu/config-key copy. Backend workspace check and 41 unit tests pass; aggregate rustfmt and Clippy remain accurately blocked by 21 formatting files and 31 diagnostics that predate Task 12 and were left unchanged. SQLx/Makefile/checksum verification passed without migration-history changes. Final scans have no stale identity, legacy sign-key config key, legacy alias, forbidden cross-app import, or stray root lockfile; remaining path matches are deliberate negative fixtures or generator/test documentation. Final independent review approved Tasks 1–12 with zero Critical, Important, or Minor findings after D9/D10 re-review. See `.superpowers/sdd/h5_shared_platform_implementation_plan/task-12-report.md`.
