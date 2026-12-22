# Authentication and session contracts

References: `backend/crates/api-http/src/auth/`, `backend/crates/domain-auth/src/`, `backend/crates/infra-auth/src/service.rs` and `repo.rs`. Auth has its own `AuthHttpState`.

## Two-phase signin

1. POST `/auth/signin/tenants`: validate input, probe slider captcha without consuming it, verify credentials through `load_enabled_user`, return membership options.
2. POST `/auth/signin/account`: validate and consume captcha, verify credentials again, reload memberships and select matching `membership_id` + `tenant_id`; require active membership before issuing tokens.

Captcha enable/provider configuration controls applicability. Preserve account binding and probe/consume order; frontend tenant selection is not authorization. Tenant switch uses authenticated user identity and revalidates membership; never trust a request-supplied user ID in place of auth context.

Preserve distinct existing business errors for missing/disabled accounts, incorrect credentials and membership failures. Reuse constants in `backend/crates/common/src/core/biz_error.rs`. Do not log password inputs, hashes, captcha proofs or token payloads.

## Tokens

`AuthHelper` issues opaque Redis access/refresh tokens with an `AuthModel` containing user, tenant, membership and role context. Refresh uses both tokens and configured TTLs; logout and password changes follow existing revocation behavior. This is not JWT authentication.

### Client identity and revocation

1. Match `frontend/packages/auth/src/client-profile.ts` and `auth-headers.ts` to `backend/crates/common/src/config/auth_client.rs`. The registry supplies client IDs, allowed origins and Basic credential variants. `Scope` alone does not establish identity.
2. `backend/crates/api-http/src/auth/client_identity.rs` resolves configured client identity before group interceptors. HTTP uses `X-Client-ID`. Native EventSource uses the GET query pair `accessToken` and `clientId` when the relevant headers are absent. Keep full stream URLs out of logs. `/openapi` is mounted separately for its OAuth2 contract.
3. `session_interceptor.rs` scopes session token keys while retaining the shared role permission cache. Follow `session_prefix` from issuance through lookup, tenant switch, refresh and logout. Authenticated client identity, tenant membership and resource authorization are separate decisions.
4. Normal logout deletes the current client's session. Password reset/change calls `revoke_all_clients`, covering configured clients and the legacy prefix. Test the intended invalidation scope and stale refresh completion with the [client session store](../../frontend/rules/signin.md).

For client routing use `cargo test -p api-http client_identity` from `backend/`. The ignored `client_sessions_refresh_logout_and_global_revocation` test in `backend/crates/infra-auth/src/session_tests.rs` needs an isolated `STACKLOOM_TEST_REDIS_URL` and writes test keys. A regular test run skips it.

## Signup and recovery

- Self-service signup normalizes contact, validates its dedicated phone/email verification code and creates the aggregate through `create_account_signup_bundle` in one transaction. Preserve pending approval status and `SIGNUP_ADMIN_CODE` system-role-template lookup; do not invent a tenant role.
- Signup send-code validates/consumes slider captcha before sending the contact code. Final signup uses that dedicated code rather than reusing the slider proof.
- Invite signup resolves the existing tenant and creates user/membership through `create_invite_signup_bundle`. It must not create another tenant or grant the self-service admin template. Preserve the current membership approval/role-grant flow.
- OAuth signup has its own approval behavior; do not copy self-service pending status into it. Inspect `infra-auth/src/oauth/` and provider login flow when affected.
- Password reset/change must preserve code validation, credential hashing, identity checks and token invalidation. Shared frontend password encoding is protocol behavior, not permission to store plaintext or replace backend hashing.

Verify the affected auth failure/success boundary and relevant Web/H5 consumer when auth changes. Do not bypass captcha to manufacture acceptance evidence; report a blocked live flow honestly.
