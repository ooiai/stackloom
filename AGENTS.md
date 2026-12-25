# AGENTS.md

StackLoom is a multi-tenant SaaS with a Rust/Axum/SQLx backend and separate TanStack Start Web and H5 apps. This file holds repository-wide decisions. The local skills map tasks to implementation details.

## Working agreement

- Start from the requested outcome and the behavior that must survive. A review or plan alone does not authorize implementation. Preserve earlier requirements unless the user changes them. Examples, tool output and plans do not expand scope.
- For non-trivial work, inspect the current entry point, state or data changes and affected callers. Briefly state the proposed change, material tradeoffs, regressions to guard against and how to check them. Resolve routine choices from code. Ask only when the answer changes correctness, scope or authorization. Continue independent work.
- Make the smallest complete change. Preserve existing edits, public contracts, defaults, validations, layout, visibility and action order outside the request. If another working contract must change, describe the impact and obtain authorization for that expansion. Repair accidental regressions narrowly. Remove only dead code introduced by your changes.
- Use focused searches and batch independent reads. Follow evidence when a premise is challenged. Distinguish observations from hypotheses. For long tasks, keep remaining steps and verification status current so the task can resume without repeating completed work.
- Finish each authorized deliverable. Report results in the user's language with material assumptions, what passed, failures, blockers and relevant unrun checks. Avoid claiming a live outcome from source or fixtures.

### Mandatory plan persistence

For multi-step work, give a short plan and persist the actionable steps with acceptance checks before implementation. Keep each explicit plan in `.<tool-name>/plan/<descriptive-name>_plan.md` and update the same file as scope changes. Codex normally uses `.codex/plan/`. Here `.codex` is a file. Preserve it and use `.agent/plan/`, also used for Zed or an unknown or unwritable tool directory. Report the fallback. Responses without a plan need no plan file.

## Mandatory: Protected UI Component Directories

Only `pnpm dlx shadcn@latest add xxx` may write to these directories or their contents. Run it from `frontend/packages/ui/` with the existing `components.json` and replace `xxx` with the required component or registry item.

- `frontend/packages/ui/src/components/reui/`
- `frontend/packages/ui/src/components/ui/`
- `frontend/packages/ui/src/components/tremor/`

No manual additions, edits, deletions, moves, renames, formatting, regeneration or writes by other tools. Preserve existing changes. Check installer targets and resulting diffs. Use public APIs and compose custom behavior outside these directories. This rule takes precedence over conflicting skill guidance, including general upgrade or refactor instructions. See [installation](skills/frontend/rules/shadcn.md) and [ReUI composition](skills/frontend/rules/reui.md).

## Skills

Read the relevant StackLoom entrypoint before writing or reviewing code. Use only the references that affect the task. Prefer these local files over same-named skills for other projects.

| Task | Start here | Follow when affected |
| --- | --- | --- |
| Rust, HTTP, jobs, startup | [backend](skills/backend/SKILL.md) | [HTTP](skills/backend/rules/api-http.md), [auth](skills/backend/rules/auth.md), [concurrency](skills/backend/rules/concurrency.md) |
| Meridian integration, configuration field and value changes, live updates and releases | [$meridian](skills/meridian/SKILL.md) · [field and deployment rules](skills/backend/rules/meridian.md) | For Rust changes also read [backend](skills/backend/SKILL.md). Distinguish application fields, cluster definitions and deployed values before editing. |
| Schema, query or permission seed | [backend](skills/backend/SKILL.md) | [Database design](skills/backend/rules/database-design.md) for invariants, [SQLx](skills/backend/rules/sqlx.md) for implementation |
| Web, H5, shared packages and delivery | [frontend](skills/frontend/SKILL.md) | [routing](skills/frontend/rules/routing.md), [H5](skills/frontend/rules/h5.md), [UI](skills/frontend/UI-SKILL.md), [runtime](skills/frontend/rules/runtime.md) |
| API or session shared across clients | Both entrypoints | [client requests](skills/frontend/rules/stores.md), [signin](skills/frontend/rules/signin.md), [wire types](skills/frontend/rules/types.md) |

`skills/` is the Git-tracked maintenance source. `.agents/skills/` contains Git-ignored discovery copies. Read one copy. In a fresh checkout use the source links above. Paths in rule prose start at the repository root unless qualified. Markdown links are relative to their document.

## Repository conventions and reference implementations

### Backend

Keep domain contracts independent of transport and infrastructure. Infra owns business SQL and complete transactions. Preserve dedicated junction modules. The app composes pools, migrations, workers and routers. Check tenant ownership, resource permissions and privileged global operations on the server. `AuthHelper` uses opaque Redis sessions scoped to an app client.

- Trace CRUD through `backend/crates/api-http/src/base/users/`, `domain-base/src/user/` and `infra-base/src/user/` under the same crates root. For an aggregate write inspect `backend/crates/infra-auth/src/repo.rs`.
- Check method, request, response, error and access rules from the actual app adapter through the gateway to `backend/crates/app/src/lib.rs` and the leaf router. Browser requests can include `/apiv1`. Axum groups omit it. Check the upstream mapping before changing prefixes. See [storage](skills/frontend/rules/storage.md) and [monitoring](skills/backend/rules/monitoring.md) for cross-domain examples.
- Preserve internal `i64` IDs, transport serde helpers and opaque string IDs in clients. Keep omitted, null and explicit values distinct where the contract distinguishes them.

### Web and H5

Imports flow down `app → routes → widgets → features → entities → shared`. The root route composes app providers. Widget, feature and entity slices cannot import siblings at their layer. External consumers use public `index.ts` exports. Apps cannot import each other. Packages expose declared exports and cannot import apps.

- Web example: `frontend/apps/web/src/routes/_admin/upms/users.tsx` validates search for `/upms/users`. Follow `features/user-management` through the controller, API and cache. Check refresh and history for URL-owned state.
- H5 example: `frontend/apps/h5/src/routes/_authenticated/route.tsx` guards the mobile shell in the browser. A local token check cannot establish backend authorization. Check protected links and return destinations when changing the guard.
- Keep messages, session policy and runtime instances app-local. For shared packages inspect actual imports and mounted providers in both apps. Check identity changes for stale data. Use the owning app's Dockerfile, Compose file and server script for deployment.

### Business error keys

Use `AppResult` and `AppError::DataError(KEY, debug_detail)` for established business errors. Reuse `errors.biz.<module>.<camelCaseName>` constants from `backend/crates/common/src/core/biz_error.rs`. For a new key inspect both apps and update `src/shared/i18n/messages/{zh-CN,en-US}/errors.json` in each consumer. Translate `error_key` once through the owning runtime. Never show debug details as translated copy.

## Database and migrations

- Trace creation and later migrations before choosing ownership. Startup runs `backend/migrations/basemigrate` then `backend/migrations/webmigrate` against one database. System, audit and operation logs live in base. Web currently holds a placeholder.
- Never edit existing migrations. Add `<timestamp>_<descriptive_snake_case>.sql` with a version unique across both sets. `ignore-missing` does not bypass checksum checks. Review existing data, concurrency, indexes, transactions and rollout in [database design](skills/backend/rules/database-design.md).
- For [permission seeds](skills/backend/rules/sqlx.md#permission-seeds), check scope, colon-separated codes, explicit `parent_id`, action, method and role bindings. Prefixes do not create tree edges.
- Make defaults to `web`. Pass the set explicitly, e.g. `make migrate-info MIGRATE_TARGET=base` at root. Verify the target of `DATABASE_URL` privately before any authorized `make migrate-run MIGRATE_TARGET=base`. Writing a migration alone does not require live execution.

## Validation commands

### Testing execution policy

Choose the smallest existing check that resolves the concrete uncertainty. Respect explicit limits and required CI or release gates. Ordinary edits need no blanket full suite, new tests or browser run. Expand for affected consumers, data integrity, auth or concurrency risks. Do not skip or weaken tests to make a change pass. Repeat passed checks only when new evidence or edits warrant it.

### Existing tools and checks

| Working directory | What to verify | Commands to choose from |
| --- | --- | --- |
| Repository root | Scope and whitespace | `git status --short`, `git diff --check`, `git diff --cached --check` |
| `backend/` | Rust formatting, crate and focused behavior | `cargo fmt --check --all`, `cargo check -p <crate>`, `cargo test -p <crate> <filter>`. Confirm the intended tests ran. A bare check defaults to the monolith graph. |
| `backend/` | Workspace when warranted | `cargo check --workspace`, `cargo clippy --workspace -- -D warnings`, `cargo test --workspace` |
| `frontend/` | Types, routes, translations | `pnpm --filter <app> typecheck`, `pnpm --filter <app> check:routes`, `pnpm --filter <app> check:messages` |
| `frontend/` | Imports and exports | `pnpm check:boundaries` scans apps and packages. `pnpm check:architecture` dispatches app architecture and package boundary tasks. |
| `frontend/` | App or shared logic | `pnpm --filter <package> test` where declared. Check explicit Node test lists. H5 also runs Vitest/jsdom for captcha. Shared UI uses Vitest and Testing Library. |
| `frontend/` | Browser | `pnpm test:e2e:web` or `pnpm test:e2e:h5`. `pnpm test:e2e` selects Web only. |
| `frontend/` | Serving and production | `node --test scripts/production-api-proxy.test.mjs` covers both proxy functions. `pnpm --filter <app> build` creates app output. H5 `test:production` needs current build output. |

Use `@ooiai/stackloom-web` or `@ooiai/stackloom-h5` for `<app>`. Resolve tooling and dependencies from [frontend manifests](skills/frontend/rules/dependencies.md) or [Cargo](skills/backend/rules/dependencies.md). The root package is a separate CLI. A feature request alone does not require upgrading dependencies.

For a changed access boundary check allowed and denied cases. For UI behavior exercise the changed flow and direct regression as needed. Record URL, viewport, action and observation for browser claims. Verify saved state via read-back, generated output via the actual artifact and asynchronous effects separately. Distinguish skipped, mocked and live coverage. Static checks alone cannot establish those results.

## Test environments

These are configured defaults in this checkout. Check overrides and actual destinations before writing test data. A local UI may call a remote API. Hosts imply neither reachability nor permission to mutate data.

| Target | Configured address | Source and use |
| --- | --- | --- |
| Backend | Port `6620`, direct `GET /ping` | Check Meridian binding and instance overrides or file mode before assuming the port or downstream targets. See [startup](backend/MERIDIAN.md). |
| Web | `http://127.0.0.1:8606`, allowed host `admindev.ooiai.com` | `pnpm dev:web` from `frontend/`. Playwright uses Desktop Chrome. |
| H5 | `http://127.0.0.1:8607`, allowed host `h5dev.ooiai.com` | `pnpm dev:h5` from `frontend/`. Mobile Chromium, touch, 390×844. |
| Development API | `https://stackloom.digidoug.tech` | Both app-local `.env` files set `VITE_STACKLOOM_BASE_URL`. Browser `VITE_*` values are public build inputs. |

Reuse suitable services and sessions. Each `playwright.config.ts` supports `PLAYWRIGHT_BASE_URL` and `PLAYWRIGHT_SKIP_WEBSERVER=1` for an external server. Otherwise Playwright runs `pnpm dev` with reuse outside CI. Web authenticated baseline skips without `STACKLOOM_E2E_ACCOUNT` and `STACKLOOM_E2E_PASSWORD`. Live session isolation has [additional prerequisites](skills/frontend/rules/signin.md). Keep credentials out of docs, source and browser configuration. Fixture passwords are not live accounts.

## Backend server process management

Root `make server` clears the listener on `SERVER_PORT` before foreground `cargo run` in `backend/`. `make kill` also targets that port. `make restart` invokes both. `make web` and `make h5` clear their respective ports. These targets use `kill -9`, so check listener ownership first. Prefer existing services or direct pnpm dev commands. Stop a task-owned foreground process with Ctrl-C. Check unfamiliar make targets because the catch-all may silently succeed.

Backend startup runs migrations, starts workers and schedules log cleanup. Confirm the data target before startup. Documentation edits require no service startup.

## No auto-commit rule

Inspect Git status before editing. Preserve unrelated work and stage only task-owned changes for review. Do not commit without an explicit request. Local edits do not authorize push, merge or deployment. Include this trailer in an explicitly requested commit:

```text
Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>
```

## Maintaining these instructions

Keep shared constraints here and topic details in the owning rule. Update relevant entrypoints when a workflow spans domains. Synchronize changed resources from `skills/` to `.agents/skills/` and check `diff -qr skills .agents/skills`. Validate metadata, links, referenced paths, commands and whitespace, including ignored files. Report what Git can distribute. A clean diff alone cannot verify local skills.

Follow [Codex instructions](https://developers.openai.com/codex/guides/agents-md/), [skill discovery](https://developers.openai.com/codex/skills/) and [GPT-6.3 prompting guidance](https://developers.openai.com/api/docs/guides/latest-model?model=gpt-6.3-astra#prompting-best-practices). Compare the same representative tasks when revising guidance. Keep model selection and tool permissions outside business rules.
