# AGENTS.md

> **This file is for AI coding agents.** It describes how to work effectively inside this repository — which skills to read, how to validate your changes, and which conventions to follow.

StackLoom is a multi-tenant SaaS admin platform. The codebase has a Rust/Axum/SQLx backend and a TanStack Start/Vite/TypeScript/Tailwind frontend.

---

## Critical: Read This Section Before Every Task

> **This is a hard requirement. At the start of every task, agents MUST read and follow every principle in this section. Do not skip it.**

### 1. Think Before Coding

Don't assume. Don't hide confusion. Surface tradeoffs.

- State assumptions explicitly. If uncertain, ask rather than guess.
- Present multiple interpretations. Do not silently choose one when ambiguity exists.
- Push back when warranted. If a simpler approach exists, say so.
- Stop when confused. Name what is unclear and ask for clarification.

### 2. Simplicity First

Use the minimum code that solves the problem. Nothing speculative.

- Do not implement features beyond what was asked.
- Do not introduce abstractions for single-use code.
- Do not add unrequested “flexibility” or “configurability.”
- Do not add error handling for impossible scenarios.
- If 200 lines could be 50, rewrite and simplify.
- Self-check: would a senior engineer consider this overcomplicated? If yes, simplify.

### 3. Surgical Changes

Touch only what is necessary. Clean up only your own mess.

- Do not “improve” adjacent code, comments, or formatting.
- Do not refactor things that are not broken and unrelated to the request.
- Match the existing style, even if you would do it differently.
- If you notice unrelated dead code, mention it; do not delete it.
- Remove imports, variables, or functions made unused by your changes. Do not remove pre-existing dead code unless asked.
- Self-check: every changed line must trace directly to the user's request.

### 4. Goal-Driven Execution

Define verifiable success criteria. Iterate until they are verified.

- Transform imperative tasks into verifiable goals:

    | Instead of...    | Transform to...                                        |
    | ---------------- | ------------------------------------------------------ |
    | “Add validation” | “Write tests for invalid inputs, then make them pass.” |
    | “Fix the bug”    | “Write a test that reproduces it, then make it pass.”  |
    | “Refactor X”     | “Ensure tests pass before and after.”                  |

- For multi-step tasks, state a brief plan and verification for each step: `1. [Step] → verify: [check]`.
- Success criteria must be specific enough to verify independently. Vague criteria such as “make it work” require clarification.

### 5. Conserve Tokens

Spend context like a budget. Every read, tool call, and word must earn its place.

- Read only the portion you need; use targeted reads (`start_line`/`end_line`) on large files instead of whole-file reads.
- Do not re-read a file right after a successful `write_file` or `edit_file` — the tool already confirms success.
- Locate symbols with `grep`/`find_path` before reading, and scope searches to the relevant subtree.
- Batch independent reads into parallel tool calls.
- Do not paste back large tool outputs or file contents in replies; summarize what changed.
- Bound terminal output with `head_lines`/`tail_lines` instead of requesting full dumps.
- Do not repeat context the user already supplied, and do not retry a tool call that failed for a deterministic reason.

**Test:** Could a reader get the same value from fewer tokens? If yes, trim.

---

## Mandatory Plan Persistence (Critical)

> **This is a hard requirement. Whenever an agent creates a plan, the plan MUST be written to a
> Markdown file in that agent/tool's repository-local plan directory before implementation begins.**

- Persist every explicit plan, including plans created through a built-in plan mode or plan tool.
- Use `.<tool-name>/plan/<descriptive-name>_plan.md`, where `<tool-name>` identifies the current
  agent/tool. For example, Codex must write plans to `.codex/plan/<descriptive-name>_plan.md`.
- If the current tool has an established repository-local configuration directory, use that
  directory rather than inventing another one (for example, `.claude/plan/` for Claude).
- If the agent/tool cannot determine its own name or directory, use `.agent/plan/` as the fallback.
- For Zed, store each plan at `.agent/plan/<context>_plan.md`, where `<context>` identifies the task context.
- Create the plan directory when it does not exist. Use a concise, filesystem-safe, descriptive
  filename; add a timestamp only when needed to prevent a collision.
- The persisted file must contain the complete actionable plan, not merely a link, title, or summary.
- Write the plan file **before** making implementation changes. When the plan changes materially,
  update the same file so it remains the source of truth for the current task.
- Do not skip persistence because a plan is short, temporary, already displayed in chat, or produced
  by a built-in planning interface. Only responses that do not create a plan are exempt.

---

## Skills

Always read the relevant skill before writing or reviewing code.

| Task area                                             | Skill to read first                      |
| ----------------------------------------------------- | ---------------------------------------- |
| Any backend work                                      | `skills/backend/SKILL.md`                |
| Backend architecture (layers, boundaries, naming)     | `skills/backend/rules/architecture.md`   |
| Backend auth flow (signin, signup, JWT)               | `skills/backend/rules/auth.md`           |
| Backend domain/infra layers                           | `skills/backend/rules/domain-infra.md`   |
| Backend HTTP handlers/routes/DTOs                     | `skills/backend/rules/api-http.md`       |
| Backend handlers.rs (comments, tracing, audit log)    | `skills/backend/rules/handlers.md`       |
| Backend SQLx queries, migrations                      | `skills/backend/rules/sqlx.md`           |
| Backend errors, validation, bigint serde              | `skills/backend/rules/error-serde.md`    |
| Backend logging, audit, tracing                       | `skills/backend/rules/logging.md`        |
| Backend app wiring, startup                           | `skills/backend/rules/app.md`            |
| Backend module scaffolding                            | `skills/backend/rules/scaffold.md`       |
| Any frontend work                                     | `skills/frontend/SKILL.md`               |
| Frontend component decisions (shadcn, reui, topui)    | `skills/frontend/UI-SKILL.md`            |
| Frontend feature architecture (hooks, views, columns) | `skills/frontend/rules/architecture.md`  |
| Frontend auth pages (signin, signup)                  | `skills/frontend/rules/signin.md`        |
| Frontend stores and API calls                         | `skills/frontend/rules/stores.md`        |
| Frontend types                                        | `skills/frontend/rules/types.md`         |
| Frontend i18n                                         | `skills/frontend/rules/i18n.md`          |
| Frontend topui components                             | `skills/frontend/rules/topui.md`         |
| Frontend lib/ and hooks/ utilities                    | `skills/frontend/rules/lib-utils.md`     |
| Frontend log pages                                    | `skills/frontend/rules/logging-pages.md` |

**IMPORTANT:** Do not skip reading the skill. The skill files are the primary source of truth for conventions in this repository.

---

## How to Use Skills

Skills are Markdown documents that describe conventions, patterns, and constraints.

When you read a skill:

1. Note the **boundaries** (what not to do).
2. Note the **reference implementations** (which existing files to imitate).
3. Note the **rule navigation** (which sub-rule file is most relevant for your task).

Read order for a typical task:

1. Top-level SKILL.md for the affected area.
2. The most relevant `rules/` sub-file for the specific concern.
3. The reference implementation in the codebase (e.g., `users` module for backend, `users` page for frontend).

---

## Validation Commands

Always validate your work before reporting it complete.

### Backend

```bash
cd backend && cargo fmt --check --all
cd backend && cargo check --workspace
cd backend && cargo clippy --workspace -- -D warnings
cd backend && cargo test --workspace
```

### Frontend

```bash
cd frontend && pnpm typecheck
```

Run both after making any changes to the affected area.

---

## No Auto-Commit Rule

**Do not create git commits unless the user explicitly asks for a commit.**

The user inspects changes before committing. Leave all changes staged-but-uncommitted so the user can review the diff.

When a commit is explicitly requested, always append this trailer to the commit message:

```
Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>
```

---

## Repository Conventions Summary

### Backend

- **Crate boundaries:** domain-_ owns traits and entities; infra-_ owns SQL and service impls; api-http owns HTTP transport only; app is the composition root.
- **Naming:** `XxxService` (trait), `XxxServiceImpl` (impl), `SqlxXxxRepository` (SQLx impl), `XxxRepository` (trait).
- **Routes:** POST body-driven: `/create`, `/get`, `/page`, `/update`, `/remove`.
- **IDs:** `i64` internally (sonyflake); use bigint serde helpers at the HTTP boundary.
- **Errors:** `AppError` / `AppResult` everywhere; business error keys in `common/src/core/biz_error.rs`.
- **SQLx:** Only in infra crates. Never in handlers or domain modules.
- **Junction tables:** `user_tenant`, `user_tenant_role`, `role_menu`, `role_perm` each have their own domain/infra modules. Work through those modules — never write raw junction inserts in unrelated handlers.
- **Auth:** Two-phase signin. System-level role templates identified by `SIGNUP_ADMIN_CODE` constant. Session tokens are opaque random strings stored in Redis — not JWT.

### Frontend

- **Route groups:** TanStack file routes in `frontend/apps/web/src/routes/` (`_auth`, `_admin`, `_member`, and public routes); keep route files thin.
- **Feature modules:** each feature in `frontend/apps/web/src/features/<feature>/` — API contracts, model/controller, UI, and helpers.
- **Extra assign dialogs:** use `use-<feature>-assign-<target>.ts` + `<feature>-assign-<target>-dialog.tsx` pattern.
- **Route files:** must be thin — import one controller hook and render one feature view.
- **API calls:** keep them in the owning feature/entity `api/` module and use the shared HTTP client.
- **Types:** keep API contracts beside the owning feature/entity; do not recreate global type buckets.
- **IDs:** always `string` (hashids) on the frontend — never parse to number.
- **i18n:** the application i18n provider with `src/shared/i18n/messages/{locale}/*.json`; all user-facing copy must be localized.
- **Error keys:** resolve backend `error_key` via `t(errorKey)` — no switch statements.
- **Components:** `packages/ui` owns shadcn/reui/topui primitives; `apps/web/src/widgets` owns application shells; features own business UI.

---

## Business Error Keys

Business error keys follow the pattern: `"errors.biz.<module>.<camelCaseName>"`

They are defined in `backend/crates/common/src/core/biz_error.rs` and map to frontend translation files at `frontend/apps/web/src/shared/i18n/messages/{locale}/errors.json` under the `biz` key.

When adding a new business error:

1. Add a constant to `biz_error.rs`.
2. Use `AppError::DataError(CONSTANT, "debug detail")` in the service.
3. Add translation entries in **both** `zh-CN/errors.json` and `en-US/errors.json`.

---

## Reference Implementations

These files are the canonical style references. Match them when implementing similar work.

| Area                  | Reference                                             |
| --------------------- | ----------------------------------------------------- |
| Backend domain module | `backend/crates/domain-base/src/user/`                |
| Backend infra module  | `backend/crates/infra-base/src/user/`                 |
| Backend HTTP module   | `backend/crates/api-http/src/base/users/`             |
| Backend app wiring    | `backend/crates/app/src/lib.rs`                       |
| Backend auth flow     | `backend/crates/infra-auth/src/service.rs`            |
| Frontend admin route  | `frontend/apps/web/src/routes/_admin.upms.users.tsx`  |
| Frontend auth feature | `frontend/apps/web/src/features/authentication/`      |
| Frontend HTTP client  | `frontend/apps/web/src/shared/api/http/client.ts`     |
| Frontend contracts    | `frontend/apps/web/src/features/*/api/*.contracts.ts` |

---

## Database and Migrations

- Two migration sets: `basemigrate` (core tables) and `webmigrate` (web/operation tables).
- Run via make targets: `make migrate-run MIGRATE_TARGET=base` (requires `DATABASE_URL`).
- Both sets share one database and must run with `ignore-missing` enabled.
- Never modify existing migration files. Always add new migration files.
- Migration file names: `<timestamp>_<descriptive_snake_case>.sql`.

---

## Things to Avoid

- Do not move HTTP DTOs into domain crates.
- Do not place SQLx queries in handlers or domain modules.
- Do not write raw junction table inserts outside of the dedicated junction modules.
- Do not use `AppError::Unauthorized` for distinguishable signin failure cases — use `AppError::DataError` with a `biz_error.rs` constant.
- Do not hardcode business metadata (role codes, role names) as string literals in service code — use constants from `common/src/core/constants.rs` or `biz_error.rs`.
- Do not create new Axios instances in frontend features — use the shared client via `src/shared/api/http/client.ts`.
- Do not create feature-local confirm modals — use the shared `useAlertDialog()` from `providers/dialog-providers`.
- Do not add per-mutation error toasts that duplicate `AxiosErrorHandler` — it's the single source of error toasts.
- Do not mix camelCase and snake_case in type definitions — API-facing types use snake_case; form value types may use camelCase.
- Do not add locale-prefixed routing to the frontend unless explicitly required.
- Do not auto-commit changes.
