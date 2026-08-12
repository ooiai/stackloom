# H5 Shared Platform Task 4 Plan

## Scope and assumptions

- Implement only Task 4 from `.superpowers/sdd/h5_shared_platform_implementation_plan/task-4-brief.md`.
- Work in the current checkout; do not create a worktree, stage, commit, or touch Task 1-3 implementation files.
- Preserve the existing Web auth API/contract exports and callers while delegating public auth requests to the new shared auth package.
- Keep `@ooiai/stackloom-http` dependency-neutral: it defines ports only and must not import `@ooiai/stackloom-auth`.
- The Web token store uses `stackloom:web:token`, the H5 store uses `stackloom:h5:token`, and the Web store can read the legacy `token` entry without exposing that entry to H5.
- Backend validation is configuration-owned, attaches only to the auth router, and leaves the shared neocrates interceptor and Bearer path unchanged.

## Plan

1. Add focused frontend contract tests first for exact Web/H5 profiles, Basic/client headers, storage namespace isolation, and legacy Web-token compatibility.
   - Verify RED: `cd frontend && pnpm --filter @ooiai/stackloom-auth test` must fail because package behavior is absent.
2. Add focused backend tests first for accepted Web/H5 pairs, mismatches, unknown/missing identities, verified double-base64 literals, and CORS preflight headers.
   - Verify RED: `cd backend && cargo test -p api-http auth_client_identity -- --nocapture` and `cargo test -p app cors_allows_auth_client_headers -- --nocapture` must fail because validation/CORS helpers are absent.
3. Implement the minimum dependency-neutral HTTP ports and shared auth profiles, browser token store, and auth API. Adapt the existing Web auth API/contracts without changing its public call shapes.
   - Verify GREEN: auth package tests/typecheck and Web focused tests/typecheck.
4. Implement the structured backend auth-client registry, flatten its six Basic values into the existing neocrates allowlist, validate Basic plus `X-Client-ID` at the auth router, and insert `AuthClientIdentity` with configured scope.
   - Verify GREEN: focused common/api-http tests and unchanged Bearer interceptor wiring.
5. Generate all six configuration values from their literals, independently double-decode each value in a focused test/helper, update both YAML files, and allow exact `X-Client-ID` and `Scope` CORS headers.
   - Verify GREEN: focused config encoding checks and app preflight assertion.
6. Update only required workspace package metadata and the real pnpm lockfile, then run the complete Task 4 command set plus surgical architecture/dependency checks.
   - Verify: package tests/typechecks, Web tests, Rust fmt and focused tests; inspect `git diff` to confirm no unrelated files, staging, or commits.
7. Write `.superpowers/sdd/h5_shared_platform_implementation_plan/task-4-report.md` with RED/GREEN evidence, changed files, self-review, and remaining concerns.

## Review Fix Round 1

1. Add a failing common-config test covering the tracked Docker production config and remove compile-time dependence on the gitignored development config.
   - Verify RED: `cd backend && cargo test -p common auth_client_config_values -- --nocapture` fails on Docker's legacy `auth-basics` schema.
2. Add failing auth-package tests for corrupt ciphertext, malformed JSON, invalid token shapes, and Web/H5 legacy-clear isolation.
   - Verify RED: `cd frontend && pnpm --filter @ooiai/stackloom-auth test` fails because reads throw or accept invalid data and Web clear leaves the legacy key.
3. Add a failing Web test proving automatic refresh sends the Web profile's `Authorization`, `X-Client-ID`, and `Scope` headers through a shared tested header mechanism.
   - Verify RED: `cd frontend && pnpm --filter @ooiai/stackloom-web test` fails because the automatic refresh request omits client ID and scope.
4. Make the minimum scoped implementation changes: update Docker config, validate token data defensively, make only Web clear remove legacy storage, make runtime dev-config validation optional, and reuse the shared auth header builder for automatic refresh.
   - Verify GREEN: rerun the three focused RED commands until they pass.
5. Run the requested affected validation set and append exact fix-round evidence and concerns to the Task 4 report.
   - Verify: auth/Web tests and typechecks, focused common/api-http/app tests, affected/workspace cargo checks, diff/status review; no commit, stage, worktree, neocrates edit, or full workspace test.
