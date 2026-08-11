# Frontend Monorepo Architecture Audit Plan

## Objective

Audit the real TanStack Start pnpm/Turbo workspace and produce a repository-specific cleanup design that removes migration-era inconsistencies while preserving all 36 routes, API/auth behavior, UI ownership, deployment contracts, and current user changes.

## Scope

- `frontend/apps/web`
- `frontend/packages/ui`
- `frontend/packages/eslint-config`
- `frontend/packages/typescript-config`
- frontend workspace/Turbo/pnpm configuration
- root Makefile, frontend Docker/Compose, relevant READMEs, AGENTS, and frontend skills
- OpenResty only as a read-only external port/proxy contract

Backend business modules and database migrations are out of scope unless a frontend contract cannot be verified without reading them.

## Audit sequence

1. Record dirty-worktree boundaries and current generated/untracked migration files.
2. Map workspace packages, scripts, dependency directions, TypeScript aliases, ESLint ownership, build outputs, and Docker/runtime entrypoints.
3. Trace configuration data from `.env`/Makefile through Turbo, Vite, Start server, Docker, OpenResty, Playwright, and documentation.
4. Run existing architecture, route, message, type, lint, test, build, and dependency scans to establish the current baseline.
5. Inspect route thinness, feature/entity/shared import boundaries, package exports, duplicated compatibility layers, oversized files, unused dependencies, and stale Next.js guidance/artifacts.
6. Classify findings as correctness, architecture boundary, maintainability, documentation/rule drift, or optional polish.
7. Present 2-3 cleanup approaches with trade-offs and a recommended bounded design for user approval before implementation.

## Implementation gate

No refactor will begin until the audit evidence and proposed design are presented and approved. After approval, this same file will be expanded into concrete file-by-file implementation tasks and validation gates before edits.

## Required validation after implementation

- `pnpm install --frozen-lockfile`
- `pnpm typecheck`
- `pnpm check:architecture`
- `pnpm check:messages`
- `pnpm check:routes`
- `pnpm lint`
- `pnpm test`
- `pnpm build`
- direct production Start smoke test
- Chromium baseline through `http://stackloomdev.ooiai.com`
- Docker build/runtime check when registry access permits
- `git diff --check`

## Constraints

- No commits or pushes.
- No rewriting unrelated dirty files.
- No new speculative shared package without at least two real consumers and a stable interface.
- No Next.js compatibility layer retained without a verified active consumer.
- No browser-visible completion claim without real domain interaction evidence.

## Baseline evidence (2026-08-11)

### Validation state

- `pnpm typecheck`, `pnpm check:architecture`, `pnpm check:messages`, `pnpm check:routes`, `pnpm test`, `pnpm analyze:bundle`, and `pnpm build` pass.
- `pnpm lint` completes with three warnings; the web application has no unit-test suite of its own.
- All pnpm commands warn because the active runtime is Node 26 while the workspace pins Node 24.14.0.
- `pnpm outdated --recursive` and `pnpm dedupe --check` could not query the registry because DNS returned `EAI_AGAIN`; no dependency-freshness claim is made.
- The green architecture check is not sufficient evidence of conformance because its current rule coverage is incomplete.

### Confirmed architecture/configuration debt

1. `apps/web/vite.config.ts` always calls `loadEnv("prod", process.cwd(), "")`. This ignores Vite's active mode and reads from the app working directory while the active `.env` file lives at the workspace root.
2. Runtime configuration still uses migration-era `NEXT_PUBLIC_*` keys and `process.env` replacement. Port defaults are duplicated across Vite, package scripts, Makefile, and `start-server.mjs`; the latter still defaults to 8607.
3. Vite 8 reports that `vite-tsconfig-paths` is redundant. The application also carries an inactive PostCSS configuration while using the Tailwind Vite plugin.
4. `apps/web/components.json` points to deleted legacy paths (`app/globals.css`, `@/components`, `@/lib`, and `@/hooks`), so shadcn generation would recreate forbidden buckets.
5. The application alias maps `@/*` to the package root, forcing imports such as `@/src/features/...` instead of stable source-root imports.
6. The architecture checker does not enforce the complete layer matrix, entity/widget same-layer isolation, cross-slice public APIs, or cycles. Actual entity and widget cross-slice imports and route deep imports exist despite the earlier migration plan marking these rules complete.
7. Most features expose named public APIs, but `pricing` and `sign-key` do not; entity slices and most widget slices expose no public API.
8. Canonical frontend skill/rule documents contain large Next.js-era sections after a TanStack override. `UIDESGIN.md` duplicates the component guidance entrypoint with a misspelled filename.
9. Several web runtime dependencies have no source consumer (`is-odd`, `left-pad`, `bcryptjs`, `es-toolkit`, `ethers`, and `hashids`); some app-level dependencies are only consumed by the UI package.
10. Responsibility hotspots include the 739-line HTTP client, 679-line notification helper, and multiple 400-650-line controllers/dialogs. These require targeted decomposition backed by tests, not a blind file-size rewrite.

## Considered approaches

### Approach A: tooling-only cleanup

Fix Vite env loading, port duplication, `components.json`, aliases, obvious unused dependencies, and stale documentation without changing slice boundaries.

- Lowest immediate risk and smallest diff.
- Leaves misleading architecture checks, cross-slice dependencies, deep imports, and oversized responsibility hotspots in place.
- Rejected as the final design because it would make the repository look cleaner without making its architecture enforceable.

### Approach B: phased architecture convergence (recommended)

Establish single-source configuration and enforceable boundaries first, then refactor only measured hotspots. Each phase has an independent gate and can be reviewed before the next phase.

- Corrects root causes while preserving the existing TanStack/FSD direction and all route/business behavior.
- Avoids a high-risk rewrite and makes later refactors mechanically checkable.
- Produces larger but reviewable changes split by concern and validation evidence.

### Approach C: full FSD/package rewrite

Repackage most application slices, extract additional workspace packages, and rewrite all large modules in one pass.

- Could produce a theoretically uniform layout.
- Has the highest regression risk, invents package APIs before multiple real consumers exist, and would obscure existing user changes.
- Rejected because the current application does not justify a ground-up rewrite.

## Recommended implementation design

### Phase 1: configuration and workspace contracts

1. Make Vite configuration mode-aware, point `envDir` at the workspace root, and replace legacy public keys through one typed application config boundary.
2. Make Vite the development-port source of truth; route root `pnpm dev` through Turbo and keep `make web` as a thin root-workspace command. Align the standalone Start server default without changing Docker's explicit port contract.
3. Use Vite 8 native TypeScript path resolution, remove the redundant plugin, and remove inactive PostCSS files/dependencies after proving they have no consumer.
4. Change the application alias to source-root semantics and mechanically rewrite `@/src/...` imports without changing behavior.
5. Repair `apps/web/components.json` so every alias resolves to an allowed current directory or the UI package.

Gate: frozen install, typecheck, route/message checks, lint, build, direct Start smoke, domain smoke, and `git diff --check`.

### Phase 2: enforce boundaries before moving responsibilities

1. Extend the repository-owned architecture checker and fixtures to cover the complete layer dependency matrix, same-layer slice isolation, forbidden cross-slice deep imports, and public API contracts.
2. Add named public APIs to the feature/entity/widget slices that have external consumers; keep internal same-slice imports relative.
3. Move cross-entity and cross-widget composition to legal upper layers or shared domain-neutral helpers rather than permitting exceptions.
4. Keep `@ooiai/stackloom-ui` framework-neutral and retain its existing package-boundary checker.

Gate: deliberately failing fixtures for every rule, then a clean repository architecture check plus the full Phase 1 gate.

### Phase 3: responsibility-focused decomposition

1. Split `shared/api/http/client.ts` into transport, auth/session coordination, error normalization, and public facade modules while keeping one configured client.
2. Split tenant, notification, account-setting, role/permission, and menu hotspots only where the audit identifies distinct controller/view/helper responsibilities.
3. Add web unit tests for extracted pure logic and controller state transitions before moving each responsibility.
4. Do not change layout, copy, interaction defaults, API contracts, or route behavior as part of decomposition.

Gate: focused tests for each extraction plus all earlier gates and authenticated browser regression.

### Phase 4: dependencies, documentation, and delivery proof

1. Remove only dependencies with confirmed zero consumers, align Node type/runtime expectations, and retain unresolved update work until registry access is available.
2. Rewrite frontend skills/rules as current TanStack Start guidance; consolidate the misspelled duplicate document and remove legacy Next path examples.
3. Reconcile README, Makefile, Docker, OpenResty contract documentation, and validation commands.
4. Run production Start and Docker/runtime checks, then repeat the direct-domain Chromium baseline.

Gate: clean fresh install and lockfile, full repository frontend suite, production/Docker smoke when network permits, and real domain/browser evidence.

## Approval gate

Approach B was approved by the user on 2026-08-11 with `实施执行`.

## Executable task list

### Task 1: lock configuration contracts

Files to inspect/change:

- `frontend/apps/web/vite.config.ts`
- `frontend/apps/web/package.json`
- `frontend/apps/web/scripts/start-server.mjs`
- `frontend/apps/web/tsconfig.json`
- `frontend/apps/web/components.json`
- `frontend/package.json`
- `frontend/turbo.json`
- `frontend/.env` and tracked environment templates only; never print or commit secrets
- root `Makefile`

Steps:

1. Add a focused config contract test that exercises mode-aware env loading and stable public-key mapping; run it and record the expected failure.
2. Introduce the smallest typed runtime-config boundary and make Vite pass only the supported values.
3. Replace `@/src/` imports with source-root aliases and prove there are no remaining legacy alias consumers.
4. Remove redundant Vite/PostCSS tooling only after source and package-consumer checks.
5. Make root `pnpm dev` and `make web` follow one command path and align the non-Docker Start default to 8606.
6. Repair shadcn aliases to current source/package paths.

Verification:

- focused config test
- `pnpm typecheck`
- `pnpm check:routes`
- `pnpm check:messages`
- `pnpm lint`
- `pnpm build`

### Task 2: make architecture rules executable

Files to inspect/change:

- `frontend/apps/web/scripts/check-architecture.mjs`
- new fixtures/tests beside the architecture script
- `frontend/apps/web/src/features/*/index.ts`
- `frontend/apps/web/src/entities/*/index.ts`
- `frontend/apps/web/src/widgets/*/index.ts`
- only import sites reported by the checker

Steps:

1. Add isolated failing fixtures for illegal upward imports, same-layer cross-slice imports, cross-slice deep imports, and missing public APIs; confirm each failure is caused by the missing rule.
2. Extract checker logic only as needed to execute the fixtures against real temporary directory trees.
3. Implement the complete layer matrix and public-API/deep-import rules with explicit exceptions only for `app` and `shared`.
4. Add named public APIs and redirect external consumers through them.
5. Move existing entity/widget cross-slice composition to the nearest legal upper layer or a domain-neutral shared module.

Verification:

- focused architecture test suite including red/green evidence
- repository `pnpm check:architecture`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`
- `pnpm build`

### Task 3: decompose proven responsibility hotspots

Files are selected one hotspot at a time after Tasks 1-2 make dependency boundaries executable. Initial candidates are:

- `frontend/apps/web/src/shared/api/http/client.ts`
- tenant controller/sidebar modules
- notification rule/helper modules
- account settings dialog/controller modules

For each candidate:

1. Characterize existing behavior with a failing-first regression or extraction contract test.
2. Split one responsibility while retaining a single public facade.
3. Run the focused test and complete frontend validation before selecting the next candidate.
4. Stop decomposition when remaining size is cohesive rather than treating line count as a violation.

### Task 4: dependency and rule-document convergence

Files to inspect/change:

- `frontend/apps/web/package.json`
- `frontend/packages/ui/package.json`
- `frontend/pnpm-lock.yaml`
- `.agents/skills/frontend/SKILL.md`
- `.agents/skills/frontend/UI-SKILL.md`
- `.agents/skills/frontend/UIDESGIN.md`
- `.agents/skills/frontend/rules/*.md` with verified Next-era paths
- relevant README/Makefile/Docker documentation

Steps:

1. Remove only dependencies with zero real consumers and regenerate the lockfile without upgrading unrelated packages.
2. Rewrite canonical frontend rules around TanStack Start, source-root aliases, public APIs, and `@ooiai/stackloom-ui` ownership.
3. Consolidate obsolete duplicate guidance without changing valid UI behavior rules.
4. Run the full validation and direct-domain acceptance matrix; report network/Docker constraints separately.

## Implementation record (2026-08-11)

### Completed: configuration and workspace contracts

- Vite now loads the active mode from the frontend workspace root, uses Vite 8 native TypeScript path resolution, and exposes supported public values through a typed runtime-config module.
- Source imports use `@/` as the `src/` root. Legacy `@/src/` imports were mechanically removed and shadcn aliases now resolve to current application/UI-package ownership.
- Development startup follows one path: root `pnpm dev` -> Turbo -> web `vite dev`; `make web` delegates to the frontend workspace. Vite and the standalone Start server default to port 8606.
- Migration-era `NEXT_PUBLIC_*`, redundant `vite-tsconfig-paths`, and inactive PostCSS configuration/dependencies were removed.
- Focused configuration tests cover workspace-root env loading and runtime public-key mapping.

### Completed: executable architecture boundaries

- The application checker enforces the full shared/entities/features/widgets/routes/app dependency order, same-layer slice isolation, cross-slice public APIs, missing public indexes, deep imports, and removed Next.js framework imports.
- The checker has red/green fixture coverage for upward imports, same-layer imports, deep imports, missing public APIs, and a legal downward public import.
- External feature/entity/widget consumers use named public APIs. Cross-entity session/auth and navigation composition moved to legal feature/widget layers; domain-neutral mounted/dialog providers moved to shared UI.
- Repository validation reports both application and UI package boundaries as valid.

### Completed: first responsibility-focused hotspot extraction

- SSE connection/reconnect/status behavior was characterized before refactoring and remains covered after extraction.
- SSE transport moved from the HTTP facade to `shared/api/http/sse.ts`; `client.ts` retains one configured Axios client and re-exports the stable SSE facade.
- `client.ts` decreased from 739 to 546 lines. Remaining tenant, notification, account, role/permission, and menu hotspots are deliberately deferred until each has its own behavior test; no completion claim is made for those future slices.

### Completed: dependency and delivery cleanup

- Removed only confirmed zero-consumer web dependencies: `bcryptjs`, `es-toolkit`, `ethers`, `hashids`, `is-odd`, `left-pad`, and `@eslint/eslintrc`.
- Moved the UI package's `shadcn` CLI to development dependencies and synchronized the lockfile without unrelated upgrades.
- Docker/Compose now use `VITE_STACKLOOM_SIGNATURE_KEY`, install the frozen lockfile with `--trust-lockfile`, build the actual TanStack Start artifact, and retain the explicit container port 3000/host port 8606 contract.
- README examples and application environment documentation use the current Vite key names.

### Verification evidence

- Frozen offline install: passed with pnpm 11.17.0 using `--frozen-lockfile --offline --trust-lockfile --ignore-scripts`.
- Typecheck, architecture, message, route, test, build, and bundle-analysis gates: passed.
- Lint: exit 0; the web application has no warnings. Two existing UI-package warnings remain in `data-grid-table-virtual.tsx` (TanStack Virtual compiler compatibility and an exhaustive-deps warning).
- Production Start smoke: `/` 200, `/pricing` 200, `/signin` 200, unknown route 404, and the configured API proxy path responded.
- Exact `make web` expansion was inspected and started Vite on 8606. The user-owned 8607 process was not stopped.
- Real Chromium acceptance through `http://stackloomdev.ooiai.com`: public shell/legal/404 and authenticated member/admin scenarios passed (2 Playwright specs, 11.7 seconds).
- Docker Compose config: passed. Docker image `stackloom-frontend:latest`: built successfully with Node 24.14.0. Temporary container runtime: `/` 200, `/signin` 200, unknown route 404; its API proxy preserved the direct upstream status. The temporary container was removed after validation.
- Final legacy scans found no `NEXT_PUBLIC_*`, `@/src/`, port 8607, `vite-tsconfig-paths`, or inactive PostCSS references in the scoped source/configuration files. `git diff --check` passed.

### Explicit remaining scope

1. Frontend skill/rule consolidation is not performed in this execution. The applicable skill-writing workflow requires subagent pressure tests, while this task's active collaboration policy prohibits spawning subagents without explicit user authorization. Existing skill-file changes in the dirty worktree were preserved.
2. Large business controllers/helpers beyond the tested SSE extraction remain candidates for future test-first slices; they were not split merely to reduce line counts.
3. The active outer shell reports Node 26 while the repository pins Node 24.14.0. The Docker build and production image use the pinned Node 24.14.0 runtime.
4. No commit, push, branch switch, migration rewrite, or cleanup of unrelated dirty changes was performed.
