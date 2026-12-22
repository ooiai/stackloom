# API calls and state

The filename is retained for existing links; there is no top-level stores directory in the refactored apps. Requests and DTOs live in the owning feature/entity `api/`; controller state lives in `model/`.

## Transport ownership

- Web: use `frontend/apps/web/src/shared/api/http/client.ts`; example `frontend/apps/web/src/features/user-management/api/user.api.ts`.
- H5: features use `h5Http` / `h5AuthApi` from `@/entities/session`; factory configuration stays in `frontend/apps/h5/src/shared/api/h5-runtime.ts`. Example `frontend/apps/h5/src/features/notifications/api/notification.api.ts`.
- Shared HTTP/auth/object-storage mechanics use declared `@ooiai/stackloom-*` exports. Never create feature-local Axios clients or import Web runtime into H5.

Keep endpoint, method, request options and wire contracts together. Thin API functions return typed results; do not embed React state, dialogs or Query orchestration. Preserve `/apiv1` routing and the shared response envelope/refresh/signature protocol. Do not add a second response unwrap or duplicate password hashing.

H5 account UI receives controller props/callbacks from `frontend/apps/h5/src/features/account/model/use-account-controller.ts`; that controller consumes the actual `h5AuthApi` and `h5Session` public exports. Do not invent a `useSession` export or move logout/session orchestration into a view.

## Shared client contract

Trace `frontend/packages/http/src/client.ts` and `frontend/packages/http/src/request-crypto.ts` before changing a header, response type or retry. Follow [backend client resolution](../../backend/rules/auth.md).

- Use the configured profile for `Scope` and `X-Client-ID`. Preserve explicit Basic requests. The interceptor signs from the original payload, method, URI and params before encryption. Keep the original data available for replay. Preserve upload exemptions and blob downloads. JSON, encrypted binary and streaming responses have different decoding paths. For pako 3, text inflation uses `toText: true` on binary input.
- For eligible non-Basic failures with code `400008` the client coordinates refresh and replays once. Preserve session version checks on success, failure and replay. Canceled and stale requests must not clear a newer session or produce a duplicate toast. Use `skipErrorHandler` only where the caller owns the error behavior. Preserve signal forwarding and the existing semantics of `cancelPrevious`.
- For transport changes check the package tests plus relevant app adapters. Include concurrent expiry, logout during refresh, invalid response, download or stream termination according to the changed branch.

## Notification streaming

Web `frontend/apps/web/src/features/notifications/model/use-notification-bell.ts` calls the configured client's `createSSE`. Follow `frontend/packages/http/src/sse.ts`, including the profile's `clientId` and current `accessToken` in the EventSource URL. Never record full URLs containing tokens. Preserve the distinction between browser reconnect and a closed stream requiring refresh. Start on subscription, close on cleanup, and check that unmount during refresh cannot reconnect the old identity.

Events invalidate the unread count and page queries. They are signals, not the durable inbox. H5 fetches its own list. For delivery changes trace [backend dispatch and recipient filtering](../../backend/rules/concurrency.md). For client changes use `pnpm --filter @ooiai/stackloom-http test` from `frontend/` and verify the affected consumer.

## Query and mutation state

Query 5 keys are structured arrays. Include all variables that affect the returned dataset. Example in `frontend/apps/web/src/features/user-management/model/use-users-controller.ts`: `["base", "users", pageParams]` where params include filters, limit and offset. `placeholderData: keepPreviousData` can leave old rows visible during fetch. Preserve the fetching indicator and never treat placeholder rows as the confirmed response to the new filter. Compare the [H5 inbox](h5.md) where a write affects both count and page keys. See [Query keys](https://tanstack.com/query/latest/docs/framework/react/guides/query-keys).

Controllers own `useQuery`/`useMutation`, filter/page inputs, pending state, success effects and invalidation. Include the identity/scope needed to avoid stale data across account/tenant changes; reuse established query-key owners. Invalidate only affected data, including shared header/membership state where required. Do not force full reloads to hide missing cache updates.

Web's app-level `AxiosErrorHandler` owns normal HTTP error toasts. Add a catch only for real recovery/local state and avoid duplicate toasts. H5 currently uses inline feature errors plus an injectable runtime handler; do not claim the Web provider is mounted there. Resolve established `error_key` contracts through the owning translator when displaying backend business failures.

Preserve refresh coordination, cancellation and retry ownership in the shared client. Do not retry non-idempotent submissions or build another refresh loop in a controller. For auth, consult [signin](signin.md); for DTOs see [types](types.md).
