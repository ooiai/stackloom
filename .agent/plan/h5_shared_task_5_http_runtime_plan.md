# Task 5 HTTP Runtime Plan

- [x] Characterize the dependency-neutral package API and Web compatibility facade.
   - Add package tests for profile/device/signature headers, encrypted request bodies, concurrent refresh coordination, one retry maximum, authentication clearing/navigation callbacks, normalized errors, and SSE reconnect/status behavior.
   - Extend the Web characterization test for the configured Web profile, Task 4 refresh credentials, legacy token migration, and facade exports.
   - Verify RED with `pnpm --filter @ooiai/stackloom-http test` and record the expected missing-module/API failures.
- [x] Implement the minimum shared HTTP runtime.
   - Build contracts, request crypto/signing/device helpers, refresh coordinator, Axios factory, normalized errors, and SSE transport in `frontend/packages/http`.
   - Keep the package dependency-neutral: no auth package, app alias/source, router, i18n, or UI imports; consume only package-owned ports and injected callbacks/profile.
   - Verify package tests and typecheck are GREEN.
- [x] Compose the package in Web without changing callers.
   - Replace Web client internals with one configured factory instance, inject the Web auth profile/token store/refresh/navigation/error policies, and retain the listed facade exports and call signatures.
   - Keep the provider as the existing `setup-http-runtime.ts` file and adapt Web error presentation to normalized package errors.
   - Update package dependencies and the real pnpm lockfile.
- [x] Verify and report.
   - Run package tests/typecheck/lint boundaries, Web tests/typecheck/build, and mutation-check refresh/retry assertions.
   - Inspect the final diff for package purity, task scope, and preservation of unrelated dirty changes.
   - Write `.superpowers/sdd/h5_shared_platform_implementation_plan/task-5-report.md` with Status, Files, RED, GREEN, self-review, and concerns.

## Fix Round 1

- [x] Make ordinary HTTP requests safe without browser globals.
  - Add a package test that removes `window` and `navigator`, performs a real factory request, and observes Unknown/0 device headers instead of `ReferenceError`.
  - Verify RED, then add a dependency-neutral device fallback and verify GREEN.
- [x] Make the refresh coordinator the only auth-lost owner.
  - Add a composed Web/package characterization where a protected request expires and the Basic refresh request returns HTTP 401.
  - Assert Basic authorization plus `X-Client-ID`/`Scope`, no recursive refresh, and exactly one clear/navigation callback.
  - Verify RED, then add an auth-neutral non-header request option for suppressing application error handling on the refresh call and wire it through the auth HTTP port/Web composition.
- [x] Normalize fulfilled-response decode failures.
  - Add tests for corrupt and empty 2xx ArrayBuffers that require one `kind: "decode"` callback and rejection.
  - Verify RED, then catch fulfilled decode errors at the interceptor boundary and verify GREEN.
- [x] Characterize compatibility facade edge behaviors.
  - Add behavioral tests for upload, download, path substitution, cancelPrevious, and cancelAllRequests, including complete DOM/global cleanup.
  - Verify RED for missing/broken behavior, implement only the necessary corrections, and verify GREEN.
- [x] Re-run and report all gates.
  - Run package test/typecheck/lint; Web tests/typecheck/lint/build; architecture, workspace boundary, dependency-purity, and diff checks.
  - Record the pnpm supply-chain registry limitation, preserve unrelated dirty changes, and update the Task 5 report with RED/GREEN evidence and remaining concerns.
