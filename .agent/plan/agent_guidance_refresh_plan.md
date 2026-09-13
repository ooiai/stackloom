# StackLoom agent guidance refresh

## Scope and acceptance

Update AGENTS.md and all maintained backend/frontend skills and rules against the current Rust backend and refactored Web/H5 applications. Read Lanningcloud guidance as a reference, without modifying that repository or copying its different Next.js paths, package names, or unverified policies. Keep business code unchanged. Preserve existing user edits and do not commit.

The tracked `.codex` path is an empty regular file, so `.codex/plan/` cannot be created without replacing it. Preserve it and use `.agent/plan/` for this task; document this fallback in AGENTS.md.

## Actionable plan

1. Audit sources: inspect current skills/rules, Lanningcloud equivalents, official GPT-6 Astra prompting and Codex skill/discovery documentation; trace backend auth, transport, domain/infra, migrations, jobs and startup plus both frontend route, feature, session, HTTP, i18n, UI and deployment boundaries. Verify each claimed reference against current files and scripts.
2. Rewrite guidance: keep AGENTS.md as the shared execution contract; make SKILL.md concise routers with valid metadata; keep domain-specific invariants in linked rules. Replace obsolete paths/examples, add H5 and monorepo/runtime guidance, preserve authorization, tenant, transaction and protocol constraints, and use risk-based validation without mandatory full suites or ceremonial gates.
3. Synchronize maintained skills into `.agents/skills/`, preserving unrelated files and detecting drift before writes. If sandbox blocks mirror writes, request the narrow authorized escalation after canonical edits are reviewable.
4. Validate documentation: skill frontmatter, local links/reference paths, Markdown fences, discovery mirror equality, stale architecture terms, command availability and `git diff --check`. Review representative backend/Web/H5 scenarios against code. Do not claim application tests, browser acceptance or Astra behavioral evaluation from documentation checks.
5. Stage only task-owned documentation changes as required by existing repository policy; report changed entrypoints, important corrections, verification and any blocked/unrun evidence.

## Initial findings

- Existing frontend skill describes Next.js and obsolete `frontend/app`, `components`, `stores`, `types`; current apps use TanStack Start and app-local feature/entity/shared layers.
- Official GPT-6 Astra guidance explicitly addresses instruction audits, scoped autonomy, skill precedence and proportionate verification.
- `skills/` and `.agents/skills/` both exist; discovery copies require consistency checks.

## Outcome

## Follow-up: database design coverage

The initial completion claim was too broad: SQLx contained only a compressed subset of database design and no dedicated database-design.md was supplied.

1. Compare Lanningcloud database design topics against current StackLoom migration history and repository queries; distinguish project-specific choices from transferable invariants.
2. Add a dedicated database-design rule covering schema/data types, relationships, tenant/global scope, constraints, indexes, transaction/concurrency design, pagination, batches, pool capacity and schema rollout. Route to it from AGENTS, backend skill, architecture and SQLx without duplicate competing policy.
3. Audit topic coverage of reference backend/frontend rules, synchronize changed mirrors with concurrent-change guards, and check links, skill format and staged diff. Keep validation static; do not change schema or run databases.

Follow-up implementation: dedicated database-design rule added, SQLx design policy routed to it, AGENTS/skill/architecture links added. Corrected operation-log migration ownership to basemigrate in SQLx/logging. Frontend declaration/inline-comment guidance added to architecture. Verified 59 guidance documents for local links, concrete source paths and fences; 29 mirror pairs match; backend skill validator and diff whitespace check passed. All 26 reference backend/frontend rule topics have an explicit owner below. Database execution and behavioral model evaluation remain unrun.

Implemented AGENTS.md plus 28 canonical skill/reference resources, including new concurrency, H5, monorepo and frontend runtime rules. All existing rule topics were reviewed and updated. Removed duplicate tutorials and foreign-host frontmatter; retained explicit backend data/auth/migration/audit constraints. SKILL.md retains required name/description and normal Codex discovery; UI-SKILL.md remains a linked reference.

The frontend discovery copies contained newer refactor guidance than canonical skills. Reviewed and preserved their valid ownership, exact-export reuse, app isolation and H5 account-controller constraints before synchronizing. Existing mirrors were compared against their Git baseline before writes. No business code or Lanningcloud files changed.

### Source-backed scenario review (static, not behavioral execution)

| Scenario | Source evidence and resulting rule |
| --- | --- |
| Web CRUD change | `user-management`, route composition and TanStack Form hook: API/model/UI ownership, exact public exports and stable edit defaults |
| H5 signin/protected content | Signin controller, `h5-session`, `use-auth-verification`, protected-route UI: controlled form, isolated profile, safe returnTo; current guard checks mount/local tokens only, not server validity |
| Shared package change | Package manifests and `check-app-boundaries.mjs`: app isolation, downward imports, same-layer slice isolation and public exports |
| Tenant role assignment/signup | HTTP authenticated user mapping and infra repository transactions: server scope and complete atomic operation; explicit aggregate exception to ordinary junction routing |
| SQLx scaffold/migration | Actual shell/Node script and startup migrators: schema first, existing target fails, manual HTTP/app wiring, two sets with ignore-missing, immutable old migrations |
| Frontend env/build | App Vite/Docker/Compose/server ownership: build-time public VITE values separated from Node proxy/runtime config |

### Verification

- Passed Codex quick_validate for backend/frontend canonical and discovery entrypoints.
- Passed local Markdown link, concrete repository source path, fence and obsolete architecture reference checks across 57 documents (29 canonical/root + 28 mirrors).
- Verified documented frontend package names and scripts against manifests; backend commands and migration sequence checked against Makefile/startup source.
- Passed mirror byte equality and `git diff --check`; final staging checks follow the last narrow corrections.
- No Rust/frontend test suite, build, browser, database mutation, deployment or separate Astra behavioral evaluation was run. These documentation checks do not certify runtime behavior or model performance.
- Official sources: GPT-6 Astra prompting best practices, Codex skills, Codex AGENTS.md, checked 2026-09-11 and linked in AGENTS.md. Lanningcloud supplied comparative guidance only.

## Reference rule topic coverage after follow-up

This is topic routing, not a claim that every Lanningcloud project-specific policy was adopted. Database design includes every section of the reference, adapted to verified StackLoom schema. Comment rules are owned by existing architecture/handler documents rather than duplicated.

| Reference topic | StackLoom owner |
| --- | --- |
| backend/api-http.md | `skills/backend/rules/api-http.md` |
| backend/app.md | `skills/backend/rules/app.md` |
| backend/architecture.md | `skills/backend/rules/architecture.md` |
| backend/auth.md | `skills/backend/rules/auth.md` |
| backend/comments.md | `skills/backend/rules/handlers.md` |
| backend/concurrency.md | `skills/backend/rules/concurrency.md` |
| backend/database-design.md | `skills/backend/rules/database-design.md` |
| backend/domain-infra.md | `skills/backend/rules/domain-infra.md` |
| backend/error-serde.md | `skills/backend/rules/error-serde.md` |
| backend/handlers.md | `skills/backend/rules/handlers.md` |
| backend/logging.md | `skills/backend/rules/logging.md` |
| backend/scaffold.md | `skills/backend/rules/scaffold.md` |
| backend/sqlx.md | `skills/backend/rules/sqlx.md` |
| frontend/architecture.md | `skills/frontend/rules/architecture.md` |
| frontend/comments.md | `skills/frontend/rules/architecture.md` |
| frontend/h5.md | `skills/frontend/rules/h5.md` |
| frontend/i18n.md | `skills/frontend/rules/i18n.md` |
| frontend/lib-utils.md | `skills/frontend/rules/lib-utils.md` |
| frontend/logging-pages.md | `skills/frontend/rules/logging-pages.md` |
| frontend/monorepo.md | `skills/frontend/rules/monorepo.md` |
| frontend/reui.md | `skills/frontend/rules/reui.md` |
| frontend/shadcn.md | `skills/frontend/rules/shadcn.md` |
| frontend/signin.md | `skills/frontend/rules/signin.md` |
| frontend/stores.md | `skills/frontend/rules/stores.md` |
| frontend/topui.md | `skills/frontend/rules/topui.md` |
| frontend/types.md | `skills/frontend/rules/types.md` |
