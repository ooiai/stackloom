# Backend client session isolation

> Subsequent execution is owned by [the final acceptance plan](tanstack_final_acceptance_plan.md). This file preserves scope and historical evidence, not current service status.

## Scope and contracts

- Existing AuthHelper replaces one token pair per prefix/user. Web/H5 share that prefix, so signing into H5 revokes Web.
- Retain AuthHelper, opaque tokens, same-client replacement, TTLs, role permission keys, captcha, tenant validation, and independent OAuth2 OpenAPI tokens.
- Use validated configured client IDs for session namespaces. Do not trust arbitrary request IDs or choose an app from Origin. Match Basic credentials to client ID; Bearer tokens must resolve inside the declared configured client namespace.
- Legacy sessions lack client ownership: no fallback to unscoped tokens. Users must sign in again once. Do not delete unrelated Redis keys or alter SQL migrations.
- Logout/switch/refresh affect only the current client. Password change/reset revoke every configured client plus legacy sessions. Existing AuthHelper concurrency semantics remain unchanged; this is not a new multi-device session subsystem.

## Steps and acceptance

1. Trace HTTP identity, domain callers, AuthHelper and interceptor token store → establish all account/OAuth session issuance, refresh, logout, password revocation consumers.
2. Add shared deterministic configured-client namespace and interceptor adapter → focused tests prove auth-key isolation, unknown/mismatched clients denied, permission cache unchanged, legacy tokens not accepted.
3. Pass validated client ID into domain auth operations; reuse scoped AuthHelper prefixes and all-client revocation → affected Rust compilation/tests; no frontend wire changes.
4. Restart only task backend after ownership check → live Web/H5 simultaneous login; H5 logout must preserve Web authorized API; wrong-client bearer/refresh rejected; same-client refresh works. Verify all-client revocation using isolated test Redis namespace, not by changing administrator password.
5. Review/stage only owned diff; update results and limitations. Do not commit/deploy or modify shared neocrates checkout/registry.

## Verification record

- Implemented configured-client prefixes, HTTP identity propagation, scoped TokenStore adapter, domain/service consumers and all-client revocation. Role permission keys and independent OpenAPI OAuth2 tokens remain unchanged. No SQL/schema/migration or shared neocrates edits.
- OAuth provider state now binds provider + client; old in-flight states must restart login. Ordinary token/header wire fields unchanged. Protected Bearer/query-token calls require a configured X-Client-ID; no unscoped legacy token fallback.
- `cargo check -p app` passed. API auth unit tests: 3 passed. Common configured-prefix test: 1 passed. OAuth state binding test: 1 passed.
- Real Redis test `client_sessions_refresh_logout_and_global_revocation`: passed under a unique prefix. Verified cross-client coexistence, wrong-client refresh denial, same-client token replacement, refresh rotation, independent logout, and all-client/legacy access+refresh revocation. Test-created user-index keys cleaned up; no administrator password/database edits.
- Live Chromium test added at frontend/apps/web/e2e/client-session-isolation.spec.ts, opt-in credentials/API origin supplied only at execution. Trace/video/screenshots disabled; API route guard aborts destinations outside the explicitly approved origin. Initial approval rejection distinguished local UI origin from credential/API destination; read-only config evidence and restrictive test guard supplied before approval succeeded.
- Live test first failed because it submitted before the disabled captcha configuration loaded; corrected test to await real config response, without bypassing captcha. Subsequent run passed in 20 seconds: Web login, H5 login, Web profile 200 after H5 login, wrong-client bearer 401, Web refresh success, H5 profile 200 after Web refresh, H5 logout 200, Web profile/users still available after H5 logout, Web logout and cleared local session.
- URLs: local UI http://admindev.ooiai.com and http://h5dev.ooiai.com mapped to existing local OpenResty; all API requests https://stackloom.digidoug.tech. H5 mobile context 390×844 with touch. No CORS or deployment config changes.
- Limitations: actual third-party provider callback and real password change/reset not executed; OAuth state contract unit test and real Redis revocation function tested instead. Current account exposed one active membership, so real A→B tenant switch was not executed. Existing same-client AuthHelper concurrency semantics not redesigned.
- Final backend restarted with OAuth state binding included; base/web migration initialization successful and public /apiv1/ping HTTP 200. Final API auth tests and new Rust-file formatting checks passed. Existing Cargo unused-neocrates-patch and apalis future-compatibility warnings remain unrelated and unchanged.

## Remaining live acceptance prerequisites (2026-09-14)

- Read-only PostgreSQL query against the configured local StackLoom database confirms admin has exactly one distinct active, non-deleted tenant membership. No account, organization, role or membership was changed. Initial psql environment-only connection attempted a missing local socket; explicit verified connection URI succeeded with default_transaction_read_only enabled.
- Current backend/config.yml has no OAuth provider configuration. EnvConfig defaults absent OAuth fields, and app composition registers a provider only when its credentials and redirect URI are present. No provider credentials were requested from a third party, created or changed.
- Actual A→B tenant switching requires an authorized account with at least two active tenant memberships. Real OAuth callback requires a configured provider/client, matching redirect URI, and an authorized third-party test login. Earlier unit/Redis tests remain valid but are not substitutes for these live flows.
- Await these inputs or explicit authorization for dedicated test-data setup; do not create tenants or alter admin membership just to make acceptance pass.
