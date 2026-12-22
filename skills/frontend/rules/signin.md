# Frontend authentication flows

Read the owning app's `src/features/authentication/`, shared `frontend/packages/auth/src/` and backend auth rule when changing the protocol. Keep existing branded Web layout and H5 mobile layout unless redesign is requested.

## Preserve the complete flow

Local validation -> configured slider captcha -> tenant options -> membership selection -> account signin -> token persistence -> safe redirect. Preserve the backend's distinction between probing captcha for options and consuming it for signin. Do not remove captcha/tenant selection or assume the frontend's active-membership filter replaces backend validation.

Web controllers live in `frontend/apps/web/src/features/authentication/model/`, using Web's configured runtime in `src/shared/api/http/client.ts`. H5 uses `frontend/apps/h5/src/features/authentication/model/use-signin-controller.ts` and `@/entities/session`. Shared `client-profile.ts` supplies distinct Web/H5 namespaces; do not mix stores, refresh callbacks or Basic tags.

Keep password payload encoding in the existing shared helper/protocol; do not double-hash or change algorithms during UI work. Never persist passwords/captcha proofs with session tokens. Preserve auth-loss cleanup and refresh coordination.

Use each app's `src/shared/routing/return-to.ts` to constrain redirects to safe local destinations. Do not replace validated return paths with raw query input or universally redirect to `/upms/users`.

## Session transitions

- `frontend/packages/auth/src/client-profile.ts` pairs `STACKLOOM_WEB` with `stackloom:web` and `STACKLOOM_H5` with `stackloom:h5`. Keep client ID, scope and Basic tags consistent with [server resolution](../../backend/rules/auth.md). `token-store.ts` migrates legacy `token` only for Web when its namespaced entry is missing. Invalid entries must not fall back to another identity.
- Follow `frontend/apps/web/src/shared/api/http/session.ts` and `frontend/apps/h5/src/entities/session/model/h5-session.ts` to `frontend/packages/auth/src/session-store.ts`. Identity `set` and `clear` increment the version and notify subscribers. In each app's `src/app/providers/`, Web `query-providers.tsx` and H5 `h5-providers.tsx` replace the browser QueryClient on version change and clear router caches. Preserve per-request SSR clients.
- Routine `refresh(token, expectedVersion)` updates tokens without triggering an identity reset. A stale version returns false. Verify a late refresh after logout or tenant change cannot restore the previous account. Also check that refreshing or signing out in one client leaves the other client's session usable.
- `frontend/apps/web/e2e/client-session-isolation.spec.ts` is opt-in live coverage. It requires approved API origin, H5 URL, a suitable account, live flag and a captcha-disabled test configuration. Keep the origin guard and artifact restrictions. Report a skip as untested. Do not alter deployed captcha settings to run it.

## App differences

Web and H5 signin both use controller-owned controlled values and Zod; Web CRUD's TanStack Form pattern is not a universal auth requirement. Preserve each app's provider/error composition, including H5 inline errors. H5 `use-auth-verification` and `ProtectedH5Route` gate rendering on client mount and local token presence, not a server verification request. A token pair in storage alone does not prove authorized backend access.

Web `frontend/apps/web/src/features/authentication/ui/captcha-slider.tsx` wraps `rc-slider-captcha`. H5 `frontend/apps/h5/src/features/authentication/ui/captcha-slider.tsx` owns a native range input and an in-flight guard. Preserve one verification per completed gesture, disabled behavior, cleanup on rejection and keyboard support. Verify both the slider callback and the server's acceptance of the proof. A visual reset alone proves neither.

Preserve signup, invite, recovery and tenant-switch behavior only in apps where implemented; do not create missing H5 screens to achieve imagined parity. Web and H5 message catalogs remain independent.

For a changed auth contract select the directly affected success/failure cases: captcha failure/expiry, inactive membership, refresh failure, logout, or unsafe return path as relevant. Reuse existing tests/session where possible; never bypass an online captcha and label the flow verified.
