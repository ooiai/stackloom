# Task 8 Plan — H5 Sign-In and Route Protection

## Scope and assumptions

- Implement only H5 authentication runtime/session, mobile sign-in, two-phase tenant selection, captcha interaction, `/signin`, the `_authenticated` guard, and auth E2E coverage.
- Do not add Task 9 home, notifications, account, or mobile-shell business pages. Add only a thin `_authenticated.notifications.tsx` null placeholder so the real parent guard is deterministically matched; Task 9 will replace that same route's null placeholder with its formal feature view.
- H5 consumes `@ooiai/stackloom-auth` and `@ooiai/stackloom-http`; it never imports Web source. Presentation/controller code remains app-local.
- Browser tokens use only `stackloom:h5:token`. Existing `stackloom:web:token` and legacy Web migration behavior remain unchanged.
- Backend-facing IDs and request fields remain opaque `string` and `snake_case` respectively.
- Captcha remains enabled/disabled according to `/apiv1/sys/captcha/slider/config`; the H5 interaction verifies `/apiv1/sys/captcha/slider` before the tenant query. Captcha calls use the H5 profile identity.
- Return paths are accepted only when they are valid same-origin application paths. `/signin` is rejected as a return destination to avoid redirect loops.
- User-provided live credentials are used only interactively and are never written to repository files, reports, or persistent logs.

## Verifiable execution plan

1. **Freeze Task 8 boundaries and current runtime references**
   - Inspect shared auth/http contracts, H5 runtime config/return-path helper/root route, generated-route/check scripts, Web auth only as behavioral reference, and exact listeners before any live process action.
   - Verify: record file/path and PID/cwd/executable evidence; do not signal protected `8606` Web or `6620` backend.

2. **RED — pure authentication behavior**
   - Add focused tests for safe relative return paths; rejected external, protocol-relative, malformed, and sign-in-loop paths; exact signin payload shaping; inactive membership rejection; and preservation of the selected `membership_id + tenant_id` pair.
   - Add session/runtime tests proving H5 profile identity and H5/Web storage isolation.
   - Verify: run the focused Node tests and record expected failures caused by missing Task 8 production modules/exports.

3. **RED — executable unauthenticated route behavior**
   - Add `e2e/authentication.spec.ts` at an exact 390x844 viewport. It clears H5 storage, navigates to `/notifications?filter=unread`, and asserts `/signin` with an encoded safe `returnTo` while no protected content renders.
   - Add the minimal route/check manifest expectation for `signin.tsx`, `_authenticated.tsx`, and the explicitly temporary `_authenticated.notifications.tsx` null leaf, without adding Task 9 copy, UI, API, or business behavior.
   - Verify: generate/build the real route tree, start only H5 on verified-free `8607`, run the focused Playwright test, and record the expected failure before the guard exists.

4. **GREEN — shared protocol composition and H5 session/runtime**
   - Add H5 dependencies/workspace links required by shared auth/http plus the minimum app-local auth UI.
   - Implement `entities/session` around `createBrowserTokenStore(STACKLOOM_H5_AUTH_PROFILE)`.
   - Implement `shared/api/h5-runtime.ts` using `createHttpClient`, shared refresh auth API, runtime config, H5 request identity, H5-only clear/navigation, and app-local normalized error binding.
   - Add a thin captcha API/runtime seam using the shared HTTP client and H5 profile.
   - Verify: pure runtime/session tests pass and shared auth/http regression tests/typechecks remain green.

5. **GREEN — H5 two-phase sign-in and protected route**
   - Implement app-local helper/controller/view/form/captcha/tenant-dialog split.
   - Query memberships after captcha verification, block inactive memberships, submit the exact selected pair, persist the returned token in the H5 namespace, and navigate only to a validated return path or `/`.
   - Keep `signin.tsx` thin. Implement `_authenticated.tsx` as the guard boundary with safe return-path construction; it owns only guard/loading/outlet behavior.
   - Verify: focused pure tests, H5 all tests, generated route check, and focused Playwright unauthenticated redirect pass.

6. **Real development-backend acceptance**
   - Use the authorized account only from ephemeral shell/browser input. Perform the actual tenant-query and final account-signin flow.
   - Verify through captured browser requests that auth calls carry `X-Client-ID: STACKLOOM_H5` and `Scope: STACKLOOM_H5`; confirm tenant selection, `stackloom:h5:token` population, and unchanged `stackloom:web:token` value. Do not persist passwords/tokens/request bodies.
   - Start/stop only H5 processes created by this task. Recheck protected listener identities after acceptance.

7. **Regression and handoff**
   - H5: focused/all tests, architecture, messages, routes, typecheck, lint, build, production artifact.
   - Shared: auth/http relevant tests and typechecks.
   - Web: tests, typecheck, lint, architecture, messages, all 36 routes, build.
   - Workspace: app boundaries, both Start artifacts, no cross-app imports, `git diff --check`.
   - Update Task 8 checkboxes only for evidenced results; append the ledger as `implementation complete pending independent review`; write `task-8-report.md` separating RED/GREEN, build, live HTTP, live browser, process evidence, and remaining blockers.

## Stop conditions

- Do not guess if the backend response contract or captcha behavior differs from the inspected implementation; reproduce and test the observed contract.
- Do not modify OpenResty because no H5 domain is available.
- Do not stage, commit, create a worktree, or clean unrelated dirty changes.
- If pnpm's supply-chain verifier again fails with registry DNS `EAI_AGAIN`, use installed local binaries and report the aggregate gate as blocked rather than passed.

## Execution outcome

- All implementation and regression steps above are complete; detailed evidence is in `.superpowers/sdd/h5_shared_platform_implementation_plan/task-8-report.md`.
- The first credential-backed run correctly failed against a stale backend process that predated the H5 client registry. After the root task safely reloaded that exact StackLoom backend, the repeated real two-phase login passed with HTTP 200 for captcha, tenant query, and account sign-in; the H5 namespace was populated and the Web namespace remained unchanged.
- Task 8 is implementation complete pending independent review. Task 9 business UI, an H5 domain/OpenResty entry, and final deployed proxy acceptance remain outside this task.

## Fix round 1/5 — independent review findings and repair plan

Independent review result: **Not approved**; 0 Critical and 3 Important findings. The reviewer otherwise approved the FSD/thin-route boundary, no cross-app imports, Task 9 null seam, exact active membership pair flow, H5 profile/token isolation, hydration guard, refresh-failure ownership, locale coverage, bearer-failure handling, and defensive token reads. The reviewer ran fresh H5/shared/Web focused gates without real credentials and made no repository edits.

- [x] **F1 — close the `returnTo` open redirect.** Reviewer evidence: `resolveReturnTo` accepts `/\\evil.example`, which browser URL normalization can turn into `https://evil.example/` before the post-login `window.location.replace()` call.
  - RED: expand `return-to.test.ts` with `/\\evil.example`, an encoded backslash/network-path variant selected from actual `URL` normalization behavior, control-character/multi-slash cases, decoded normalization escapes, and a valid pathname+query+hash case. Prove at least one currently accepted attack fails before production edits.
  - GREEN: parse against the fixed synthetic origin `https://stackloom.invalid`; reject raw or decoded backslashes, any parsed-origin mismatch, protocol-relative/network-path normalization, control characters, malformed encodings, and `/signin` loops after normalized pathname comparison. Return only normalized `pathname + search + hash`.
  - Verify: focused return-path tests plus protected-route tests and the 390x844 unauthenticated-return E2E.

- [x] **F2 — make `CaptchaSlider` locally non-reentrant.** Reviewer evidence: parent `disabled` changes asynchronously, so multiple `value=100` events in the same render frame can invoke `onVerify` concurrently.
  - RED: add a real React DOM interaction test with a deferred verification Promise. Dispatch two completion changes before settlement and assert the current implementation calls `onVerify` twice; the required behavior is once. Also specify that settlement resets/unlocks the slider and allows one later retry.
  - GREEN: add a component-local `useRef` in-flight latch checked and set synchronously before invoking `onVerify`. Keep it locked until Promise settlement, then reset the slider and unlock. Preserve the native keyboard-accessible range and parent `disabled` behavior.
  - Verify: component interaction test, H5 source suite, and existing browser slider probe.

- [x] **F3 — make shared auth/password the Web/H5 single source.** Reviewer evidence: Web `auth.api.ts` still manually assembles client/scope/double-Base64 headers and Web `signin.helpers.ts` still hashes through app-local `CryptUtil`.
  - RED: add Web contract tests that require recovery/signup/auth requests to match `createAuthBasicConfig(STACKLOOM_WEB_AUTH_PROFILE, "auth")`, require sign-in captcha password output to equal `hashAuthPassword`, and reject the old hand-written auth/header/hash production imports.
  - GREEN: use `createAuthBasicConfig` for every Web recovery/signup Basic request, retain `createAuthApi` for signin/tenant/account/shared auth operations, and use `hashAuthPassword` in Web sign-in payload shaping. Remove only now-unused `CryptUtil` imports; do not disturb unrelated Web crypto use.
  - Verify: Web auth contract/helper tests, shared auth tests/typecheck, Web tests/typecheck/lint/architecture/messages/routes/build, and source scans proving no hand-built profile Basic header remains in Web authentication API.

### Fix round 1 completion gates

1. Capture all three focused RED results before the corresponding production edit.
2. Run H5 tests/typecheck/lint/architecture/messages/routes/build/production handler and the relevant mobile Chromium authentication E2E.
3. Run shared auth/http tests, typechecks, and HTTP lint.
4. Run Web tests/typecheck/lint/architecture/messages/all 36 routes/build.
5. Run workspace boundaries, cross-app import scan, both Start artifact checks, and `git diff --check`.
6. Append RED/GREEN and validation evidence to the Task 8 report; mark the ledger `fix round 1 complete pending re-review`. Preserve the previous real-login evidence and explicitly state this protocol-preserving round did not reuse credentials or rerun live login.

### Fix round 1 outcome

- F1 RED proved the old function returned runtime single/double-backslash network paths, encoded backslashes/slashes, and encoded control characters. Fix round 1 added the fixed-origin and raw/decoded external-path guards, but its sign-in-loop comparison still used the original URL pathname and therefore did not cover percent-encoded route normalization; Fix round 2 closes that remaining edge.
- F2 RED proved a deferred verification received two calls for same-frame `100 -> 99 -> 100` input. GREEN synchronously latches a local ref before verification, unlocks/resets only on settlement, and the React DOM interaction test proves one in-flight call plus one valid post-settlement retry.
- F3 RED behavior captured seven Web recovery/signup/captcha facade requests and showed the old captcha config lacked the shared client/scope headers. GREEN makes all seven configs equal `createAuthBasicConfig(STACKLOOM_WEB_AUTH_PROFILE, "auth")` and moves all Web authentication password hashing to `hashAuthPassword`; no app-local CryptUtil/header builder remains in the authentication feature.
- All completion gates passed. Task 8 fix round 1 is complete pending independent re-review. This round changed no backend protocol, did not reuse credentials, and did not rerun the prior successful live login.

## Fix round 2/5 — encoded sign-in normalization loop

Independent re-review approved F2 and F3 but kept one Important F1 edge open. The current resolver returns `/%73ignin`; the real production handler normalizes that request and responds `307 Location: /signin?returnTo=%2F`, so a post-login encoded return target can re-enter the sign-in route despite the Fix round 1 literal normalized-path comparison.

- [x] **F4 RED — reproduce encoded and iteratively encoded sign-in paths.**
  - Add focused cases for `/%73ignin`, `/%2573ignin`, and encoded forms that real URL/routing normalization maps to `/signin/`.
  - Keep the existing external-origin, raw/decoded backslash, network-path, control-character, malformed, and safe query/hash cases intact.
  - Verify the current resolver fails before any production edit.

- [x] **F4 GREEN — compare the decoded path through the same synthetic-origin normalization boundary.**
  - Iteratively decode the value for validation, then split the decoded value so only its pathname is parsed for the sign-in-loop decision; decoded query/hash content must not be interpreted as path syntax.
  - Parse/normalize that decoded pathname against the fixed synthetic same-origin base and reject `/signin` and `/signin/` according to real route semantics.
  - Preserve the original safe URL's normalized pathname/search/hash for the returned destination and retain every Fix round 1 external-origin/backslash/network/control guard.

- [x] **F4 verification and handoff.**
  - Run focused return/protected tests, H5 typecheck/lint, one H5 production build and production-handler proof for encoded sign-in redirect safety, and the unauthenticated redirect E2E.
  - Run the already-approved Web shared-auth contract plus Web typecheck and `git diff --check` as bounded regressions; do not repeat unrelated full builds.
  - Update the Task 8 report to correct the Fix round 1 normalized-sign-in claim and record RED/GREEN/handler evidence. Mark the ledger `fix round 2 complete pending re-review`.
  - Do not reuse credentials or rerun live login. Do not commit, stage, create a worktree, or clean unrelated changes.

### Fix round 2 outcome

- F4 RED showed `/%73ignin`, `/%2573ignin`, `/%73ignin%2F`, and `/%2573ignin%252F` were returned unchanged. The fresh production artifact also reproduced the reviewer's routing evidence: `GET /%73ignin` returned `307 Location: /signin?returnTo=%2F`.
- GREEN keeps full-value external/backslash/network/control validation, parses the original safe URL once, iteratively decodes only its pathname, normalizes that decoded path against the synthetic origin, and rejects normalized `/signin` or `/signin/`. An encoded `/signin` inside a safe query remains a valid query and does not contaminate the path comparison.
- Focused return/protected tests, H5 typecheck/lint, one H5 production build plus production handler, one unauthenticated 390x844 E2E, Web shared-auth contract/typecheck, process isolation, and diff checks passed. No credentials or live login were used. Fix round 2 is complete pending independent re-review.
