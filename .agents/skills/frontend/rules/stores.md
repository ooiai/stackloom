# API calls and state

The filename is retained for existing links; there is no top-level stores directory in the refactored apps. Requests and DTOs live in the owning feature/entity `api/`; controller state lives in `model/`.

## Transport ownership

- Web: use `frontend/apps/web/src/shared/api/http/client.ts`; example `frontend/apps/web/src/features/user-management/api/user.api.ts`.
- H5: features use `h5Http` / `h5AuthApi` from `@/entities/session`; factory configuration stays in `frontend/apps/h5/src/shared/api/h5-runtime.ts`. Example `frontend/apps/h5/src/features/notifications/api/notification.api.ts`.
- Shared HTTP/auth/object-storage mechanics use declared `@ooiai/stackloom-*` exports. Never create feature-local Axios clients or import Web runtime into H5.

Keep endpoint, method, request options and wire contracts together. Thin API functions return typed results; do not embed React state, dialogs or Query orchestration. Preserve `/apiv1` routing and the shared response envelope/refresh/signature protocol. Do not add a second response unwrap or duplicate password hashing.

H5 account UI receives controller props/callbacks from `frontend/apps/h5/src/features/account/model/use-account-controller.ts`; that controller consumes the actual `h5AuthApi` and `h5Session` public exports. Do not invent a `useSession` export or move logout/session orchestration into a view.

## Query and mutation state

Controllers own `useQuery`/`useMutation`, filter/page inputs, pending state, success effects and invalidation. Include the identity/scope needed to avoid stale data across account/tenant changes; reuse established query-key owners. Invalidate only affected data, including shared header/membership state where required. Do not force full reloads to hide missing cache updates.

Web's app-level `AxiosErrorHandler` owns normal HTTP error toasts. Add a catch only for real recovery/local state and avoid duplicate toasts. H5 currently uses inline feature errors plus an injectable runtime handler; do not claim the Web provider is mounted there. Resolve established `error_key` contracts through the owning translator when displaying backend business failures.

Preserve refresh coordination, cancellation and retry ownership in the shared client. Do not retry non-idempotent submissions or build another refresh loop in a controller. For auth, consult [signin](signin.md); for DTOs see [types](types.md).
