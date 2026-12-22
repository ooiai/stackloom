# HTTP contracts

References: `backend/crates/api-http/src/base/users/`, its parent `base/mod.rs`, and `backend/crates/app/src/lib.rs`.

## Routes and state

- Keep existing body-driven CRUD routes: POST `/create`, `/get`, `/page`, `/update`, `/remove`. Action, OAuth, SSE and shared routes follow their existing protocol; do not force every endpoint into CRUD.
- App mounts `/auth`, `/sys`, `/base`, `/shared`, `/web`, `/openapi`. Frontend clients use `/apiv1/...` through the configured proxy; inspect proxy routing before changing prefixes.
- Keep module routers in `mod.rs`, DTOs in `req.rs`/`resp.rs`, handlers in `handlers.rs`. Parent state holds service contracts and necessary existing shared config. Auth uses `AuthHttpState`, not `BaseHttpState`.
- Check auth/public middleware and permission registration as well as handler extractors. Preserve server-side scope checks for tenant resources and privileged global operations.

## DTOs and handlers

Validate shape with `validator::Validate` where applicable; map failures to `AppError::ValidationError`. Normalize transport inputs, map to domain commands, call the service, then project response DTOs. Business orchestration and SQL remain outside handlers. Follow [handlers](handlers.md) for body extractors and audit.

Keep actual snake_case request/response fields. Do not rename existing exceptions or third-party contracts to satisfy a style rule. Use existing bigint serde helpers for IDs and safe response projections; details in [error-serde](error-serde.md).

Users pagination accepts optional `keyword`, `status`, `limit`, `offset` and returns `items`/`total`; preserve endpoint-specific bounds and defaults. Batch removal takes `ids`. Mutations may return `Json(())`; do not invent a created-entity response or second response envelope when the client expects void. The shared HTTP runtime owns envelope handling.

Use `From` for infallible conversions and explicit fallible normalization where needed. Public DTOs must not expose password hashes, tokens unrelated to auth issuance, raw SQL rows or provider credentials. Object-reference normalization belongs at the existing boundary in `backend/crates/api-http/src/object_storage.rs`.

For contract changes trace backend route/DTO -> shared transport/auth package if affected -> Web/H5 owning API -> controller/UI/error translations. Update only consuming apps, but inspect both before declaring a shared change compatible.

## Picking the group

- `/base/notifications` manages notification workflows. `/shared/notifications` serves the signed-in recipient. Preserve GET `/stream` and the POST page, unread, read and archive actions. Match [HTTP and SSE clients](../../frontend/rules/stores.md).
- `/sys/aws` issues storage credentials and signed URLs and accepts remote upload requests. `/base/storage` serves the administrative browser. Trace [object ownership](../../frontend/rules/storage.md) before choosing a DTO.
- Verify which layers cover the new route. `app/src/lib.rs` applies client identity before nesting `/openapi`. Group-level auth and request tracing differ. Check missing/wrong client, authenticated but unauthorized access, and valid access when changing protection.
