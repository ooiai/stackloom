# H5 Shared Platform Task 12 Final Verification Plan

## Scope and assumptions

- The sole requirement source is `.superpowers/sdd/h5_shared_platform_implementation_plan/task-12-brief.md`.
- Work only in the current checkout. Do not create a worktree or implementation checkout under `/tmp`; do not stage, commit, push, clean, or change migration history.
- Preserve unrelated dirty files and the checkout-owned backend on port 6620 and Web on port 8606. Inspect PID, cwd, and executable before any process action.
- Start and stop only a Task 12-owned H5 process on port 8607 and Task 12-owned temporary containers.
- The supplied administrator secret is runtime-only: never write it to source, plans, reports, command output, shell scripts/history, screenshots, or evidence artifacts.
- Browser acceptance must use real backend traffic without route interception, request mocking, response fixtures, or destructive business writes.
- If fresh verification exposes a product defect, first append a focused RED reproduction and repair step here, then add the smallest regression, prove RED, apply the smallest fix with `apply_patch`, and rerun the affected gate plus the required full gate.

## Success criteria and executable steps

1. **Establish the evidence baseline and ownership**
   - Inspect `git status --short`, current diffs, the master implementation plan, Task 10/11 reports and ledgers, package scripts, runtime scripts, Docker/Compose files, Makefile migration targets, config origins/CORS, and current listeners/containers.
   - Verify: every pre-existing modification is classified; ports 6620/8606 have recorded PID/cwd/executable; port 8607 and temporary container names are free or exactly identified before use.

2. **Run a fresh complete frontend gate from `frontend/`**
   - Confirm the repository-pinned Node 24.14.0 and pnpm 11.17.0 toolchain, then run `pnpm install --frozen-lockfile --trust-lockfile`.
   - Run fresh/non-Turbo-cached validation as applicable: `pnpm typecheck`, `pnpm check:architecture`, `pnpm check:messages`, `pnpm check:routes`, `pnpm lint`, `pnpm test`, `pnpm build`, and `pnpm analyze:bundle`; use script-supported `--force` or clear only task-generated Turbo cache if needed to prevent cached evidence, without cleaning user work.
   - Verify: exact commands, exit codes, task/test counts, cache status, artifact paths, and any supply-chain/network blocker are recorded without overstating fallback checks.

3. **Run a fresh complete backend gate from `backend/`**
   - Run `cargo fmt --check --all`, `cargo check --workspace`, `cargo clippy --workspace -- -D warnings`, and `cargo test --workspace`.
   - Verify: all four commands have fresh exit codes and test counts; any failure is handled through the RED-first defect rule.

### Fresh defect D1 — backend rustfmt gate

- RED (2026-08-11): `cd backend && cargo fmt --check --all` exited 1 and printed required rustfmt changes across the existing OAuth, stats, tenant-apply, captcha, app-wiring, and monitor worktree sources.
- Task-boundary classification: 25 files were reported. Four were already dirty before Task 12 and belong to the H5/auth integration under verification (`api-http/src/auth/mod.rs`, `app/src/lib.rs`, `common/src/config/env_config.rs`, `common/src/config/mod.rs`); 21 were clean before Task 12 and belong to unrelated OAuth/stats/tenant-apply/captcha/monitor baseline work.
- Scope correction: keep mechanical formatting only in the four pre-existing dirty H5/auth files. The 21 Task-12-preclean files were restored exactly with `apply_patch`; `git status --short backend` again contains only the original eight tracked backend changes and two original untracked H5/auth files.
- Final status rule: rerun `cargo fmt --check --all` and accurately report any remaining unrelated baseline formatting failures as a full-gate blocker. Do not broaden Task 12 into reformatting the 21 baseline files.

### Fresh defect D2 — backend clippy deny-warnings gate

- RED (2026-08-11): after D1 GREEN and `cargo check --workspace` exit 0, `cargo clippy --workspace -- -D warnings` exited 101 with 31 diagnostics: one empty line after a module doc comment, two manual range patterns, behavior-equivalent collapsible `if` expressions in existing domain validation, and one existing notification repository method exceeding Clippy's default argument threshold.
- Task-boundary classification: all 31 diagnostics are in files that were clean before Task 12: `common/src/core/biz_error.rs` (1), `domain-base/src/user/mod.rs` (3), `tenant/mod.rs` (4), `dict/mod.rs` (6), `menu/mod.rs` (6), `perm/mod.rs` (5), `role/mod.rs` (3), `notification/mod.rs` (2), and `notification/repo.rs` (1). No H5/auth/app/config file modified before Task 12 emitted a Clippy warning.
- Scope correction: the attempted behavior-equivalent baseline fixes were fully restored with `apply_patch`. Do not change these unrelated domain contracts during final verification.
- Final status rule: rerun Clippy after the exact restoration and report the baseline diagnostics as a full-gate blocker while separately recording the successful workspace `cargo check` and full test result.

4. **Verify SQLx migration integrity and actual Makefile expansion**
   - Inspect embedded base/web migration sources and the byte/checksum-relevant file for version `20260507180000` without modifying it.
   - Inspect `sqlx-cli` subcommand help and `make -n` expansion for base/web `migrate-info`, `migrate-run`, and `migrate-revert`; confirm `--ignore-missing` appears only on supported run/revert commands.
   - Query the configured development database read-only for applied base/web migration acceptance and the stored checksum of `20260507180000`; compare it with SQLx-compatible bytes/current startup acceptance without rewriting history.
   - Verify: both migration sets are accepted, the target version checksum remains matched, and Makefile expansion matches the CLI contract.

5. **Verify final TanStack Start artifacts and owned local runtimes**
   - Inspect Web/H5 build outputs and matching `apps/<app>/scripts/start-server.mjs` entrypoints.
   - Preserve 8606. Start only a Task 12-owned final-artifact H5 server on 8607 after checking the port.
   - Request intended public/protected pages and missing pages on both ports; confirm each app is independently served and missing pages return 404.
   - Verify: response status/body identity, runtime PID/cwd/executable/command ownership, and shutdown only of the owned 8607 process.

6. **Verify Docker images and proxy behavior**
   - Inspect Docker and Compose contracts, then build both Web and H5 images using Node 24.14.0 and unique Task 12 tags.
   - Start uniquely named Task 12 containers on checked temporary host ports/network, confirm the matching app start adapter and intended/missing-page behavior, and prove `/apiv1/*` proxying reaches the configured backend target without destructive writes.
   - Inspect image/container metadata and logs for app identity, Node version, start command, health, and proxy evidence.
   - Verify: both images build/start successfully and use their matching `start-server.mjs`; remove only Task 12-owned containers after evidence capture.

### Fresh defect D4 — Web direct-image trace label

- RED (2026-08-11): direct inspection of `stackloom-task12-web:20260811` showed no `io.stackloom.client-profile`, while the matching H5 image carried `STACKLOOM_H5`. Compose supplies the Web label during Compose builds, but the standalone Web Dockerfile image is inconsistent.
- Repair: add only `LABEL io.stackloom.client-profile="STACKLOOM_WEB"` to the Web runner stage. This remains traceability metadata; application source still owns HTTP profile selection.
- GREEN: rebuild the Web image, inspect the label and matching `apps/web/scripts/start-server.mjs` command, restart only the Task 12-owned Web container with the gateway mapping, and recheck page/404 plus `/apiv1/ping`.

### Fresh defect D5 — real shared-client device headers blocked by CORS

- RED (2026-08-11): real Chrome at the direct H5 origin reported that `X-Device-Info` was not allowed by the preflight; `packages/http` sends both `X-Device-Info` and `X-Device-ID`. Captcha config/verify failed as `net::ERR_FAILED` before any response reached the app.
- Regression: extend only the app CORS test preflight to request the two actual device headers and assert both are allowed; prove failure first.
- Repair: add only `x-device-info` and `x-device-id` to `CorsLayer::allow_headers`, then rerun the focused test, exact-file formatting, workspace check/test, safe exact-process reload, live positive/negative preflights, and the real no-mock browser flow.

### Fresh defect D6 — remaining fixed shared-client headers blocked by CORS

- RED (2026-08-11): after D5, root-owned real Chrome reached the next exact preflight failure: `X-Req-ID` was not allowed. The complete fixed header set in `packages/http/client.ts` also includes `X-Timestamp`; all other fixed headers are already allowed.
- Regression: request and assert the complete actual identity/device/request-metadata set in the app CORS test, proving `x-req-id` and `x-timestamp` absent first.
- Repair: add only `x-req-id` and `x-timestamp`, then rerun exact formatting, focused and workspace checks/tests, safe exact-process reload, and the full live positive/negative preflight before root-owned credential browser acceptance.

### Fresh defect D7 — signature header blocked by CORS

- RED (2026-08-11): root-owned Chrome next reported `X-Signature` blocked. Line-by-line inspection of `packages/http/client.ts` confirms it is the only remaining fixed header; `X-Skip-Encrypt` is deleted before the request is sent.
- Regression: include and assert `x-signature` in the complete real fixed-header preflight test, proving the current layer omits it.
- Repair: add only `x-signature`, rerun exact formatting/focused/workspace checks and tests, safely reload the exact backend PID, and verify full live positive/negative preflights before the root-owned credential rerun.

### Fresh defect D8 — stale Topedu sign-key example copy

- RED (2026-08-11): the required final scan found three real `topedu::auth` examples in the Web sign-key placeholder and both locale catalogs. These are stale product identity, unlike the deliberate cross-app negative fixtures and generator path documentation.
- Repair: replace only those examples with `stackloom_web::auth` and update the obsolete `auth_basics` wording to the current `auth-clients` configuration name.
- GREEN: rerun the message check, focused source scan, and diff check.

### Independent-review defect D9 — stale removed config key in sign-key guidance

- RED (2026-08-11): independent review and an exact source scan found that the English and Chinese `doubleBase64`/`usageHint` strings still direct administrators to the removed `auth_basics` key even though D8 updated only the example and one hint to `auth-clients`.
- Repair: keep the encoding label implementation-neutral and direct the usage hint to the matching `basic_tag`, `basic_auth`, or `basic_refresh_token` field in an `auth-clients` entry.
- GREEN: rerun forced message validation, require the two locale files to have zero `auth_basics` matches, run `git diff --check`, and request focused independent re-review.

### Independent-review defect D10 — accidental root lockfile artifact

- RED (2026-08-11): final review found an untracked 114-byte repository-root `pnpm-lock.yaml` containing only an empty root importer. The real workspace root and canonical lockfile are `frontend/` and `frontend/pnpm-lock.yaml`; no plan, package manifest, or command consumes the repository-root file.
- Repair: delete only the accidental untracked root lockfile and retain the canonical frontend lockfile unchanged.
- GREEN: verify the root file is absent, `frontend/pnpm-lock.yaml` remains present, and `git diff --check`/`git status --short` no longer report the artifact.

7. **Verify live backend CORS and client identity integration**
   - Inspect router/CORS configuration and runtime allowed origins/headers.
   - Send real preflight and safe real API requests through the running backend/proxies for both Web and H5 origins, including each client identity header; use no mocked middleware or intercepted browser traffic.
   - Verify: actual HTTP status and `Access-Control-Allow-*` behavior accept both intended origins/headers and reject or omit an unconfigured origin as the negative regression.

### Fresh defect D3 — live Web/H5 CORS origin mismatch

- RED (2026-08-11): real OPTIONS requests to the preserved backend on 6620 from `http://stackloomdev.ooiai.com` and `http://127.0.0.1:8607` returned 200 and allowed the required identity headers, but both incorrectly returned `Access-Control-Allow-Origin: http://0.0.0.0:6620`. A browser therefore rejects both intended cross-origin responses.
- Regression: expand the app-layer CORS test to require matching allow-origin values for the Web domain and direct H5 origin, retain `x-client-id`/`scope`, and require an unknown origin to receive no allow-origin header. Run it first to preserve the failing behavior.
- Repair: change only app-layer CORS origin composition to an explicit minimal allowlist for the backend origin, accepted Web domain, and direct local H5 origin. Do not invent an H5 domain or change auth middleware.
- GREEN: rerun the focused app CORS test, `cargo check --workspace`, `cargo test --workspace`, and the three live OPTIONS cases; retain the pre-existing fmt/Clippy blockers separately.
- Review correction (2026-08-11): the first GREEN hard-coded the Web and direct H5 origins in `app`, which violates configuration ownership. Add a new RED for auth-client origin flatten/dedup, move `allowed_origins` into each common `AuthClientConfig`, update local/production/Docker-production YAML plus parsing tests, and make `app` consume the registry values while retaining only its computed backend self-origin. Rerun focused common/app tests, formatting of Task 12 dirty files, check/test/focused Clippy, safe reload, and live positive/negative preflights.

8. **Perform real Chromium Web acceptance**
   - Reuse the existing browser/session/tab where available and open `http://stackloomdev.ooiai.com`.
   - Verify the public surface, real two-phase administrator sign-in if needed, authenticated baseline, and Web client profile by observing actual browser-visible behavior and real backend network requests.
   - Verify: real captcha/tenant/account flow where login is required, authenticated profile data, Web identity headers/token namespace, and no H5 profile/token contamination. Do not capture or persist the supplied secret.

9. **Perform real Chromium H5 acceptance at 390x844**
   - Use `http://127.0.0.1:8607` through the real final Start/Vite proxy with no interception/mocks/fixtures.
   - Exercise unauthenticated protected-route redirect, real two-phase sign-in, home, notifications, account/profile, locale, theme, logout, and token namespace isolation from Web.
   - Verify: viewport, visible transitions, real captcha/tenant/account calls, protected profile/notification reads, H5 identity headers/token namespace, logout state, and Web token continuity. Explicitly distinguish these live reads from prior Task 9 fixture coverage.

10. **Run final boundary and scope scans**
    - Run the required `rg` identity/cross-app scan, repository boundary checks, `git diff --check`, and `git status --short`.
    - Classify every scan match as expected test/document evidence or an actionable stale identity/legacy alias/forbidden cross-app import.
    - Verify: no application imports another app's source, and all changes remain traceable to Task 12 evidence/bookkeeping or a RED-proven fix.

11. **Reconcile Task 10/11/12 bookkeeping from fresh evidence**
    - Update `.agent/plan/h5_shared_platform_implementation_plan.md` only with verified Task 11/12 checkbox/results.
    - Resolve superseded Task 10 wording so Web Compose service is `frontend`, H5 service is `frontend-h5`, Docker labels are traceability metadata, and application source owns HTTP client profiles.
    - Keep `.agent/plan/h5_frontend_skill_pressure_evidence.md` unchanged unless a factual final-validation annotation is strictly required.
    - Verify: the master plan is a single current source of truth and no checkbox claims evidence that was blocked or not run.

12. **Write the evidence handoff and close the ledger**
    - Write `.superpowers/sdd/h5_shared_platform_implementation_plan/task-12-report.md` with exact commands and exit codes/counts, browser actions and real HTTP evidence, mock/fixture boundaries, runtime ownership, Docker cleanup, changed files, blockers, and residual risks.
    - Re-read this plan and the Task 12 brief line by line, rerun `git diff --check` and `git status --short`, and confirm every completion statement has fresh evidence.
    - Only if every required gate is complete or accurately marked blocked, append exactly `Task 12: implementation complete pending independent review` to the Task 12 ledger.
    - Verify: report, master-plan state, ledger wording, filesystem diff, and process/container cleanup agree.
