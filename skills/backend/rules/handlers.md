# HTTP handlers

Reference: `backend/crates/api-http/src/base/users/handlers.rs`. Use [HTTP](api-http.md) for contracts and [logging](logging.md) for log ownership.

## Extraction and flow

Follow the module's state/auth/trace/body layout. `DetailedJson(req)` consumes the body and must be last. Include `AuthModel` for protected routes; public routes omit it deliberately. Add `RequestTraceContext` when used, including audited public operations.

Validate relevant DTO fields, normalize/map input, invoke the service, preserve required mutation auditing and map the response to `AppResult<Json<T>>`. Reads do not need mutation logs. There is no mandatory seven-step sequence: add only operations required by the contract.

```rust
req.validate()
    .map_err(|e| AppError::ValidationError(e.to_string()))?;
let cmd: CreateUserCmd = req.into();
let user = state.user_service.create(cmd).await?;
```

Keep SQL, direct repository calls and aggregate business logic out. Auth extraction alone is insufficient for tenant/resource permission; use the established authenticated scope and service checks.

## Comments and observability

Document public handler purpose and non-obvious preconditions, permissions, errors or response semantics with concise `///` comments. Preserve existing OpenAPI operation metadata and update paths/response claims when behavior changes. Do not require boilerplate argument/return sections for every trivial declaration.

Log safe structured operation context, IDs and counts. Never copy a debug dump of credentials just because a reference handler contains one. Passwords, hashes, tokens, verification codes and connection strings must not enter logs. Use comments for reasons and invariants, not narration of `validate()` or `into()`.

## Audit

Preserve existing `logging::write_mutation_logs` calls and any required audit for create/update/delete/state changes. Build snapshots through safe response projections and `logging::serialize_snapshot`. Capture before-state before mutation when required; record successful after-state after persistence. For batches preserve the existing ID/snapshot semantics.

Do not claim an atomic business-and-audit transaction when audit is written afterward. Preserve current best-effort failure semantics unless durable auditing is explicitly required; then design its persistence/recovery boundary. Do not emit success audit records for failed mutations.

For example, `base/users/handlers.rs` uses `Extension<AuthModel>` and `Extension<RequestTraceContext>` before `DetailedJson<CreateUserReq>`. It normalizes the avatar, invokes the service, projects audit data and returns `Json(())`. Keep that response consistent with the Web `Promise<void>`. The trace extension needs an actual installing middleware on the chosen group. Check router composition before adding an extractor. [Axum extraction order](https://docs.rs/axum/0.8.9/axum/extract/)
