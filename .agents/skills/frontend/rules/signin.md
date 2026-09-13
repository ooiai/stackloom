# Frontend authentication flows

Read the owning app's `src/features/authentication/`, shared `frontend/packages/auth/src/` and backend auth rule when changing the protocol. Keep existing branded Web layout and H5 mobile layout unless redesign is requested.

## Preserve the complete flow

Local validation -> configured slider captcha -> tenant options -> membership selection -> account signin -> token persistence -> safe redirect. Preserve the backend's distinction between probing captcha for options and consuming it for signin. Do not remove captcha/tenant selection or assume the frontend's active-membership filter replaces backend validation.

Web controllers live in `frontend/apps/web/src/features/authentication/model/`, using Web's configured runtime in `src/shared/api/http/client.ts`. H5 uses `frontend/apps/h5/src/features/authentication/model/use-signin-controller.ts` and `@/entities/session`. Shared `client-profile.ts` supplies distinct Web/H5 namespaces; do not mix stores, refresh callbacks or Basic tags.

Keep password payload encoding in the existing shared helper/protocol; do not double-hash or change algorithms during UI work. Never persist passwords/captcha proofs with session tokens. Preserve auth-loss cleanup and refresh coordination.

Use each app's `src/shared/routing/return-to.ts` to constrain redirects to safe local destinations. Do not replace validated return paths with raw query input or universally redirect to `/upms/users`.

## App differences

Web and H5 signin both use controller-owned controlled values and Zod; Web CRUD's TanStack Form pattern is not a universal auth requirement. Preserve each app's provider/error composition, including H5 inline errors. H5 `use-auth-verification` and `ProtectedH5Route` gate rendering on client mount and local token presence, not a server verification request. A token pair in storage alone does not prove authorized backend access.

Preserve signup, invite, recovery and tenant-switch behavior only in apps where implemented; do not create missing H5 screens to achieve imagined parity. Web and H5 message catalogs remain independent.

For a changed auth contract select the directly affected success/failure cases: captcha failure/expiry, inactive membership, refresh failure, logout, or unsafe return path as relevant. Reuse existing tests/session where possible; never bypass an online captcha and label the flow verified.
