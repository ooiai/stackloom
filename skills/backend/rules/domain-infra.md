# Domain and infra operations

Read [architecture](architecture.md) for ownership; references are `backend/crates/domain-base/src/user/` and `backend/crates/infra-base/src/user/`.

## Contracts and validation

- Entities represent business state; commands represent use-case inputs. Keep HTTP request/response types separate. Domain traits return `AppResult` with entities or focused results, never SQL rows, executors or transactions.
- Service implementations in infra validate inputs, enforce scope and state transitions, load existing data and delegate persistence. Domain validation must protect non-HTTP callers too. Reuse meaningful validation instead of mechanically repeating every check.
- Keep current ID generation ownership consistent. Some request-to-command conversions, including users, already generate sonyflake IDs; other flows generate them in services. Do not generate twice or relocate working ownership without a requirement.
- Preserve omitted, null and supplied update semantics through DTO, command, entity and SQL. `Option<Option<T>>` in a Rust type alone does not prove JSON null remains distinguishable; see [errors and serde](error-serde.md).
- Commands may reuse a practical pagination/filter shape. Add a separate repository query type only when persistence needs actually differ.

## Writes and transactions

- Read current state in the correct scope before enforcing transitions. A service uniqueness lookup improves feedback; a database constraint or atomic operation protects concurrent correctness.
- Use a single transaction for a multi-table invariant. Expose a domain operation such as a signup bundle or binding replacement, and keep SQLx transaction mechanics inside infra repositories.
- Existing transaction references: `backend/crates/infra-auth/src/repo.rs` and `backend/crates/infra-base/src/user_tenant_role/repo.rs`. Explicit aggregate transactions may touch junction tables; ordinary unrelated services must not bypass their owners.
- Keep network calls, email, Redis, object storage and queue publishing outside an open database transaction. Apply cache changes after successful commit; define recovery for required post-commit effects.
- Preserve not-found, batch, soft/hard-delete and duplicate-input semantics. Do not add both deletion modes or generic CRUD methods when the module does not need them.
- Avoid read-modify-write races for counters/status transitions; use conditional writes or locks where the invariant requires them. See [concurrency](concurrency.md).

## Persistence mapping

Infra row mapping converts database fields into domain values. Repository lookups can return `Option<T>`; services decide caller-visible absence semantics. Use the existing `AppError` mapping, explicit columns and bound SQL parameters. Keep secret storage fields out of response DTOs and audit snapshots.

Verify the changed invariant and its callers, not a fixed number of layers or files. Transaction correctness requires relevant database evidence when tested; a mock or successful compile does not establish atomicity.

For membership roles, `replace_for_user` in `backend/crates/infra-base/src/user_tenant_role/repo.rs` serializes grants by user. A nonempty first grant can create a membership in the authenticated tenant only when the account has no membership history. An empty list clears existing bindings without joining a tenant. Check who may address that membership and grant each role before replacement. A transaction protects write consistency, while authorization and concurrent replacement semantics require their own checks.
