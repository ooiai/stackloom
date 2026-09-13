# Authentication and session contracts

References: `backend/crates/api-http/src/auth/`, `backend/crates/domain-auth/src/`, `backend/crates/infra-auth/src/service.rs` and `repo.rs`. Auth has its own `AuthHttpState`.

## Two-phase signin

1. POST `/auth/signin/tenants`: validate input, probe slider captcha without consuming it, verify credentials through `load_enabled_user`, return membership options.
2. POST `/auth/signin/account`: validate and consume captcha, verify credentials again, reload memberships and select matching `membership_id` + `tenant_id`; require active membership before issuing tokens.

Captcha enable/provider configuration controls applicability. Preserve account binding and probe/consume order; frontend tenant selection is not authorization. Tenant switch uses authenticated user identity and revalidates membership; never trust a request-supplied user ID in place of auth context.

Preserve distinct existing business errors for missing/disabled accounts, incorrect credentials and membership failures. Reuse constants in `backend/crates/common/src/core/biz_error.rs`. Do not log password inputs, hashes, captcha proofs or token payloads.

## Tokens

`AuthHelper` issues opaque Redis access/refresh tokens with an `AuthModel` containing user, tenant, membership and role context. Refresh uses both tokens and configured TTLs; logout and password changes follow existing revocation behavior. This is not JWT authentication.

Changing Redis keys, serialized auth context, token lifetime or refresh semantics requires tracing `AuthHelper`, the middleware and both frontend adapters. Web/H5 have distinct frontend profiles in `frontend/packages/auth/src/client-profile.ts`; this does not prove backend sessions are app-isolated. StackLoom currently calls `AuthHelper`, not Lanningcloud's `AppSessionStore`. Do not transplant that session architecture as a documentation correction.

## Signup and recovery

- Self-service signup normalizes contact, validates its dedicated phone/email verification code and creates the aggregate through `create_account_signup_bundle` in one transaction. Preserve pending approval status and `SIGNUP_ADMIN_CODE` system-role-template lookup; do not invent a tenant role.
- Signup send-code validates/consumes slider captcha before sending the contact code. Final signup uses that dedicated code rather than reusing the slider proof.
- Invite signup resolves the existing tenant and creates user/membership through `create_invite_signup_bundle`. It must not create another tenant or grant the self-service admin template. Preserve the current membership approval/role-grant flow.
- OAuth signup has its own approval behavior; do not copy self-service pending status into it. Inspect `infra-auth/src/oauth/` and provider login flow when affected.
- Password reset/change must preserve code validation, credential hashing, identity checks and token invalidation. Shared frontend password encoding is protocol behavior, not permission to store plaintext or replace backend hashing.

Verify the affected auth failure/success boundary and relevant Web/H5 consumer when auth changes. Do not bypass captcha to manufacture acceptance evidence; report a blocked live flow honestly.
