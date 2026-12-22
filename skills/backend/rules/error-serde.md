# Errors, validation and serialization

## Error ownership

Use `neocrates::response::error::{AppError, AppResult}` throughout existing layers. Do not add per-module error/result hierarchies. HTTP validates shape; domain/service validates business transitions; infra maps persistence/provider errors without leaking raw internals.

Business error keys live in `backend/crates/common/src/core/biz_error.rs` as `errors.biz.<module>.<camelCaseName>`. Reuse constants with `AppError::DataError(KEY, debug_detail)`. Keep distinct established signin failures distinct; do not collapse them into `Unauthorized`. Genuine authentication/authorization failures may still use the existing unauthorized contract.

Frontend error translation uses `error_key`. When adding a key, update `zh-CN/errors.json` and `en-US/errors.json` in every consuming app's `src/shared/i18n/messages/`. Web and H5 do not share message inventories. Do not expose debug details as user-facing text or convert all infrastructure failures into validation errors.

## IDs and JSON

- Internal IDs are `i64`. HTTP DTOs use `neocrates::helper::core::serde_helpers`, following current scalar, optional and vector cases in the matching `req.rs`/`resp.rs`.
- Request examples include `deserialize_i64` and `deserialize_vec_i64`; response IDs use their existing serialize helpers. Verify actual helper encoding rather than assuming decimal strings and hashids are interchangeable.
- Frontend IDs remain opaque `string` / `string[]`, including parent, tenant and membership IDs. Never pass them through `Number`, `parseInt` or floating-point serialization.
- Keep IDs separate from numeric counts/status values. Use the existing snake_case wire names and response envelope; do not add blanket renaming attributes.

## Nullable updates

Omitted means retain; null means clear only where the endpoint contract supports clearing; a value means replace. Trace JSON deserialization through command/entity/SQL and the frontend payload builder. Default Serde behavior can collapse null and absence even for nested options. Do not claim three-state behavior from `Option<Option<T>>` alone; verify it with a focused serialization case when changing such contracts, and use the established helper or explicit deserializer where required.

Validate supplied fields without unintentionally rejecting omitted fields, clearing passwords or resetting hidden values. Response projections must omit password hashes and unrelated internal state. See `backend/crates/api-http/src/base/users/req.rs` and `resp.rs` as concrete shapes, not proof that every edge case has been tested.

For stored object fields, inspect `normalize_object_ref`, `normalize_optional_object_ref` and `normalize_optional_nullable_object_ref` in `backend/crates/api-http/src/object_storage.rs`. Choose the one matching the wire field and preserve omitted/clear/replace semantics through the client payload. Check [storage consumers](../../frontend/rules/storage.md) for URL rendering.
