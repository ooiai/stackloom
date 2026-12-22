# Backend architecture

## Ownership

| Layer | Owns | Keep out |
| --- | --- | --- |
| `domain-*` | Entities, commands, validation/state transitions, service and repository traits | Axum DTOs/extractors, SQLx, Redis/queue clients, infra implementations |
| `infra-*` | Service/repository implementations, SQL, rows, transactions, external integrations | HTTP DTOs and router composition |
| `api-http` | DTOs, validation, auth extraction, response mapping, group routers | Business SQL, repositories, aggregate orchestration |
| `app` | Config, shared pools, migrations, service/worker construction, routers | Feature business rules and CRUD queries |
| `common` | Existing shared config, constants and cross-module utilities | A dumping ground for feature-private helpers |

`api-grpc` currently contains a placeholder. The running monolith exposes Axum routes through `api-http`. Do not create another layer or module merely to fill a template.

## Modules and names

Domain/infra modules normally use `src/<entity>/{mod,repo,service}.rs`; HTTP uses `src/<group>/<module>/{mod,req,resp,handlers}.rs`. Trace the actual exports in `lib.rs` and the state assembled by `app`. HTTP `system` mounts at `/sys`. The `/web` membership and join routes currently consume base contracts. `domain-web` and `infra-web` retain placeholder crate roots. A Web screen or URL prefix alone cannot select a Rust crate. See [log ownership](logging.md) for an example spanning two domains.

Use `XxxService` / `XxxServiceImpl`, `XxxRepository` / `SqlxXxxRepository`, and focused `CreateXxxCmd`, `UpdateXxxCmd`, `PageXxxCmd` where those operations exist. Traits expose domain inputs/results through `AppResult` and existing `Send + Sync` / async-trait conventions. Reuse `Arc` and configured resources rather than constructing clients per request.

Register the module in its crate root, parent HTTP group and app composition as applicable. Reference `backend/crates/domain-base/src/user/`, `backend/crates/infra-base/src/user/`, `backend/crates/api-http/src/base/users/` for CRUD; use auth repository bundles for atomic work.

## Junctions and scope

`user_tenant`, `user_tenant_role`, `role_menu`, `role_perm` own dedicated domain/infra modules. Use those contracts for normal binding operations. Assignment replacement must remain atomic and preserve empty-set clearing semantics. Preserve actual route names such as `/assign_roles`; do not normalize existing API spelling.

Cross-module invariants can use explicit transactional infra repository operations, as signup does in `backend/crates/infra-auth/src/repo.rs`. Do not split a transaction into separately committed junction-service calls merely to obey a generic layering rule.

Tenant-owned data requires authenticated ownership checks on reads and writes. A global user-management operation is not a tenant-scoped query template. Inspect route permission configuration and the service's actual scope; an opaque ID or an auth extractor alone does not prove authorization.

Keep business codes in existing constants/config/domain owners. Shared business metadata and cache keys/TTLs belong in `backend/crates/common/src/core/constants.rs`; error keys in `biz_error.rs`; module SQL identifiers remain in the owning infra repository. Use `SCREAMING_SNAKE_CASE` for compile-time constants and avoid duplicated business literals.

Preserve established Redis key formats and scope, including system-transient leading-colon keys and business prefixes. Keep key/TTL definitions together; changing a key requires tracing its readers, writers and invalidation, not just renaming a service literal.

Follow [database design](database-design.md), [domain-infra](domain-infra.md), [SQLx](sqlx.md) and [auth](auth.md) for operation-specific invariants.
