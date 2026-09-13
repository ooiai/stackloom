# SQLx, schema and migrations

References: `backend/crates/infra-base/src/user/repo.rs`, `backend/crates/infra-auth/src/repo.rs`, `backend/crates/app/src/sqlx_migrations.rs`, and root `Makefile`.

## Queries and scope

Business SQL and row mapping belong in infra repositories. App may use SQLx to initialize pools/migrations; domain/HTTP contracts must not expose SQLx types. Reuse configured `Arc<SqlxPool>` and existing `.pool()` access, not per-service pools.

Bind request values. Use static SQL for stable queries and `QueryBuilder` for genuinely optional shapes; identifiers/order choices must come from trusted code. Select explicit columns, map rows to domain values and translate database failures to `AppError`.

Tenant-owned reads/updates/deletes must include authenticated tenant scope directly or through a verified relationship. Global/system queries need their actual privileged authorization. Preserve soft-delete predicates and whether deleted unique values may be reused. Count and data queries must use the same filters; use deterministic ordering and a stable tie-breaker for pagination.

## Design decisions

Read [database design](database-design.md) for schema types, tenant/global relationships, constraints, soft-delete uniqueness, indexes, transaction isolation, pagination/batch design, capacity and safe rollout. This file owns SQLx implementation and migration execution; avoid maintaining a second competing design policy here.

## Migration safety

Two migration sets share the configured base database: `backend/migrations/basemigrate` and `backend/migrations/webmigrate`. Startup runs base then web, with `set_ignore_missing(true)` on both. Current system, audit and operation-log migrations all live in base; webmigrate currently contains only a placeholder. Rust domain/infra ownership does not determine migration location.

Never modify an existing migration. Add `<timestamp>_<descriptive_snake_case>.sql` in the owning set. Review historical data, nullability, uniqueness, rollout order and compatibility with old readers/writers. Do not edit migration history or drop/recreate a database as an automatic checksum repair. `ignore-missing` does not bypass changed-file checksum validation.

From repository root, available workflows are `make migrate-add MIGRATE_TARGET=base name=<name>`, `make migrate-info MIGRATE_TARGET=base`, and authorized `make migrate-run MIGRATE_TARGET=base`; use `web` for the other set. Inspect `DATABASE_URL` target without exposing credentials before a database mutation. Writing a migration does not require executing it against a live database.

Default verification follows AGENTS.md. Source review checks schema/row/DTO consistency; database execution is separate evidence. Preserve migration bytes and report environment blockers instead of claiming an unrun migration passed.
