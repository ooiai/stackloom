# H5 shared platform — Task 10 delivery plan

## Scope and constraints

- Work only in this checkout. Preserve all pre-existing dirty files, especially `AGENTS.md` and parallel H5 implementation work.
- Modify only Task 10 delivery files: `frontend/package.json`, `Makefile`, `docker/frontend/Dockerfile.h5`, `docker/frontend/compose.yml`, `README.md`, `frontend/apps/h5/README.md`, and `frontend/apps/web/README.md`, plus this plan, the required report, and the Task 10 master-plan/ledger evidence after every gate passes.
- Do not edit OpenResty, migrations, backend behavior, or the protected backend `6620` / Web `8606` processes. Any runtime smoke owns only H5 `8607` and must verify PID, cwd, and command before stopping it.
- Keep the existing explicit workspace scripts where they already satisfy the contract; do not duplicate or rename them without need.

## Verifiable implementation sequence

1. **Inventory delivery contracts and create RED evidence.**
   - Inspect current Make recipes, workspace scripts, Vite ports, Dockerfile, Compose, and documentation.
   - Run executable dry-run assertions before editing: `make -n web` must expand to the existing Web command; `make -n h5` must fail because no target exists; confirm H5 app config supplies port 8607 and Web config retains 8606 plus its allowed development domain.
   - Verify: preserve exact stdout/stderr and exit codes in the Task 10 report.

2. **Make command contract GREEN.**
   - Add the H5 workspace package selector variable and an `h5` phony target that invokes `pnpm dev:h5`; make `web` invoke `pnpm dev:web` explicitly while retaining port/domain behavior in the owning app config.
   - Only add package scripts if inspection shows a missing explicit script; otherwise preserve `frontend/package.json` as the existing source of truth and document that no script duplication was needed.
   - Verify: `make -n web` expands to `pnpm dev:web`; `make -n h5` expands to `pnpm dev:h5`; package JSON exposes the exact `dev:web`, `dev:h5`, `start:web`, and `start:h5` selectors.

3. **Add the isolated H5 Docker contract.**
   - Keep the Web Dockerfile and its Web build/runtime paths unchanged.
   - Add `Dockerfile.h5` mirroring the Node 24.14.0 / pnpm 11.17.0 locked workspace install approach, but building only `@ooiai/stackloom-h5`, copying only H5 production output and `scripts/start-server.mjs`, and exposing runtime port 3000.
   - Keep the compatibility-preserving Web service key `frontend` and add H5 service key `frontend-h5`. Use host ports 8606 and 8607 respectively, independent names/images, the same optional Start API proxy, and both health checks. Docker labels are traceability metadata only; Web/H5 application source owns `STACKLOOM_WEB`/`STACKLOOM_H5` HTTP client profile selection. No domain or OpenResty configuration is introduced.
   - Verify: `docker compose -f docker/frontend/compose.yml config` produces two services with distinct image/container/host-port/build-profile values; static Dockerfile assertions confirm both packages build and run their own `dist/server/server.js` adapter paths. Build both images if Docker is available.

4. **Document ownership and operations.**
   - Update the root README prerequisite versions, Web/H5 start commands and ports, Docker commands/services, workspace tree, app-local messages, shared capability-package boundary, and profile names.
   - Create the H5 app README and update the Web app README with ownership, no cross-app source imports, package boundaries, client profile, development/production commands, and known domain boundary (Web only; no invented H5 domain).
   - Verify: search assertions find both app commands/ports/profiles and do not find an invented H5 public domain.

5. **Run final delivery gates and evidence handoff.**
   - Run frontend checks affected by delivery configuration: package JSON parse, command/Compose/Docker static contract checks, `pnpm --filter @ooiai/stackloom-web build`, and `pnpm --filter @ooiai/stackloom-h5 build`; use installed local binaries and record any pnpm registry verifier failure as blocked rather than passed.
   - If safe with existing artifacts, build both Docker images and run a minimal H5 8607 smoke only after confirming no listener; stop only the verified task-owned process and re-check 8606/6620 remain present.
   - Run `git diff --check`, targeted diff/status review, and record exact commands/results, RED/GREEN boundary, changed files, runtime isolation, and concerns in `task-10-report.md`.
   - Only when all Task 10 gates are green: check Steps 1–5 in the master plan and append `Task 10: implementation complete pending independent review` to its ledger.

## Stop conditions

- Do not claim a Docker image build if Docker is unavailable or blocked; distinguish static Compose/Dockerfile proof from built-image proof.
- Do not start, stop, or alter protected Web/backend processes. If H5 8607 is already occupied by a process outside this task, do not terminate it.
- Do not stage, commit, push, clean, create a worktree, edit OpenResty, or change migrations.

## Fix round 1 — preserve Compose selector compatibility and correct profile evidence

Independent review returned **Not approved** with 0 Critical and 2 Important
findings. This fix round is limited to those findings; it does not introduce a
new profile environment variable, change app auth behavior, or alter OpenResty,
migrations, protected listeners, or image runtime commands.

1. **Historical RED — rejected Web service rename and existing selector.**
   - Run `VITE_STACKLOOM_SIGNATURE_KEY=task10-contract docker compose -f docker/frontend/compose.yml config frontend` before editing. The rejected alternate Web service name makes the existing selector return exit 1.
   - Record the failure and separately show that full Compose expansion contains the rejected alternate Web name plus `frontend-h5`; this distinguishes the compatibility regression from H5 service addition.

2. **Plan and implement the minimal service-key repair.**
   - Restore the existing Web Compose service key to `frontend`; retain its image, container name, build context, Dockerfile, ports, healthcheck, optional proxy, and `FRONTEND_*` overrides exactly.
   - Keep `frontend-h5` as the only new service. Update all Task 10 documentation/report references to the accepted Web key `frontend`.
   - Verify: `docker compose ... config frontend` succeeds; `config frontend-h5` succeeds; full expansion exposes both services with default ports 8606 and 8607.

3. **RED — profile-mechanism evidence boundary.**
   - Treat current `io.stackloom.client-profile` Docker/Compose labels as traceability metadata only. Do not claim they select, inject, or enforce request client identity.
   - Trace the actual profiles from `STACKLOOM_WEB_AUTH_PROFILE` and `STACKLOOM_H5_AUTH_PROFILE` into both app runtime setup/auth calls and their existing request-header/contract tests.

4. **GREEN — accurate documentation and evidence.**
   - Keep the labels only as image traceability and rewrite README/app README/report wording so profile selection is app-source/runtime owned. State that the auth package profiles inject the client ID/scope and existing contract tests prove headers; Docker maps each image to an application but does not enforce HTTP identity.
   - Verify Web/H5 auth contract/static tests, image command-to-app mappings, source/profile searches, docs search, and no invented profile configuration.

5. **Final regression and handoff.**
   - Run Make dry-runs; Compose full/selective expansion; app builds or existing fresh artifact checks as appropriate; the two image command mappings; H5 production-handler test and a fresh task-owned 8607 Docker smoke when Docker is available; document if existing Docker evidence is reused rather than fresh.
   - Reconfirm task-owned 8607 cleanup while 6620 and 8606 remain present. Run `git diff --check`, `git diff --cached --check`, and a targeted status/diff review.
   - Append only `Task 10: fix round 1 complete pending re-review` after every listed gate passes; do not claim independent approval.

6. **RED/GREEN — legacy workspace script aliases.**
   - During this round, run the existing H5 `scripts/workspace-aliases.test.mjs`. Its direct `stackloom-web` assertion fails because Task 10 changed default `dev` and `start` to wrapper aliases.
   - Restore only those default scripts to their direct existing Web selectors (`turbo ... --filter=@ooiai/stackloom-web` and `pnpm --filter @ooiai/stackloom-web start`). Keep the already-existing explicit `dev:web`, `dev:h5`, `start:web`, and `start:h5` contracts and the Make targets unchanged.
   - Verify the focused alias test and complete H5 suite pass; this avoids a new wrapper layer and preserves the documented explicit commands.

### Fix round 1 outcome

- RED reproduced `docker compose ... config frontend` exit 1 while the rejected
  alternate-Web/`frontend-h5` pair still appeared in full expansion; GREEN
  restores `frontend` and preserves `frontend-h5`.
- Docker labels remain traceability-only metadata. The actual Web/H5 identities
  are source-injected `STACKLOOM_WEB_AUTH_PROFILE` and
  `STACKLOOM_H5_AUTH_PROFILE`, proven by the Web, H5, auth, and HTTP request
  header contract suites.
- The direct default Web aliases were restored after the existing H5 alias test
  reproduced the wrapper regression. Explicit `dev:web`, `dev:h5`,
  `start:web`, and `start:h5` scripts and both Make targets remain intact.
- GREEN evidence: Make dry runs; selective/full Compose config; auth 3/3, Web
  6/6, H5 15/15 plus component 1/1 and production handler 1/1; pinned Node
  24.14.0 Docker builds; command/image mapping; task-owned H5 8607 `/signin`
  200 and missing-route 404 smoke; 8607 cleanup with 6620/8606 preserved.
- Fix round 1 is complete pending re-review. No independent approval, stage,
  commit, worktree, OpenResty edit, or migration change is claimed.
