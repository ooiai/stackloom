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

The Makefile defaults to `web`. Pass the owning set explicitly. From repository root, available workflows are `make migrate-add MIGRATE_TARGET=base name=<name>`, `make migrate-info MIGRATE_TARGET=base`, and authorized `make migrate-run MIGRATE_TARGET=base`; use `web` for the other set. Inspect `DATABASE_URL` target without exposing credentials before a database mutation. Writing a migration does not require executing it against a live database.

`sqlx::migrate!` embeds migrations at compile time. A newly added file can escape incremental rebuild detection. Check the rebuilt artifact if startup behavior is in scope. Always compare migration versions across both directories because the configured database and migration history are shared. See the [SQLx 0.8 macro documentation](https://docs.rs/sqlx/0.8.6/sqlx/macro.migrate.html).

Default verification follows AGENTS.md. Source review checks schema/row/DTO consistency; database execution is separate evidence. Preserve migration bytes and report environment blockers instead of claiming an unrun migration passed.

## Permission seeds

Before adding or changing `perms` seeds, inspect `backend/migrations/basemigrate/20260423030300_create_perms.sql`, the relevant rows in `backend/migrations/basemigrate/20260507180000_seed_initial_data.sql` and later migrations, the permission-tree repository, role bindings/cache and exact frontend consumers.

- Use uppercase, single-colon hierarchy codes, e.g. `SYSTEM` → `SYSTEM:AWS` → `SYSTEM:AWS:STS`. Deeper branches may add levels. Menu codes such as `TOOLS::GRAFANA` follow a separate convention; legacy permission anomalies such as `SYSTEM::MONITOR` are not templates and must not be renamed incidentally.
- The tree is stored in `parent_id`, not derived from `code`. Resolve the existing root in its actual tenant/global scope, create or reuse its module node, then link each leaf to that module. Grouping nodes have no API `action`/`method`; leaves retain the actual routed URI and method. Set sort values consistent with sibling seeds. A new module's leaves must not be seeded as roots.
- Global permission lookup uses `tenant_id IS NULL`; do not pick a same-code tenant node. Existing unique indexes reserve soft-deleted codes too. Do not silently restore deleted nodes, overwrite conflicting IDs/hierarchies or add role grants. Preserve existing permission IDs and role bindings during authorized corrections.
- Keep exact frontend permission codes and API authorization semantics aligned. For a code change, inspect and refresh the affected permission-code cache through the existing authorized flow; startup currently warms URI-action caches only. New names or menu visibility do not grant platform access.
- Check actual parent joins, rerun behavior and unaffected role bindings in focused seed verification. A row count or matching code string alone does not prove the requested permission tree. Keep the existing migration safety policy; an explicit exception for one file does not authorize rewriting other migrations or SQLx checksums.
