# Database design

Use for PostgreSQL schema, relationships, constraints, indexes, transaction design and data evolution. Read [SQLx](sqlx.md) for Rust query/migration execution mechanics, [concurrency](concurrency.md) for workers/retries and [errors and serde](error-serde.md) for transport contracts. Follow AGENTS.md for scope and verification.

## Establish the current contract

Before changing a table, trace its create migration and later alterations, domain fields, repository reads/writes, HTTP DTOs and Web/H5 consumers. Identify ownership, invariant, existing data, expected volume and rollout compatibility. Repository migrations describe intended schema; they do not prove a deployed database has applied it. Do not infer schema ownership solely from a Rust crate name.

Use these starting points and check later migrations for the same table.

| Concern | Evidence |
| --- | --- |
| Global users and unconditional unique username/email/phone | `backend/migrations/basemigrate/20260422142946_create_users.sql` |
| Tenant/system role uniqueness split | `backend/migrations/basemigrate/20260423030100_create_roles.sql` |
| Membership uniqueness | `backend/migrations/basemigrate/20260423030000_create_user_tenants.sql` |
| Membership-role binding uniqueness | `backend/migrations/basemigrate/20260423030400_create_user_tenant_roles.sql` |
| Operation-log schema, including JSONB checks | `backend/migrations/basemigrate/20260502000000_create_operation_logs.sql` |
| A default that preserves existing choices | `backend/migrations/basemigrate/20261213000000_default_log_retention_one_week.sql` |
| Aggregate transaction | `backend/crates/infra-auth/src/repo.rs` |
| Binding replacement transaction | `backend/crates/infra-base/src/user_tenant_role/repo.rs` |
| Pool and migration composition | `backend/crates/app/src/sqlx_init.rs`, `backend/crates/app/src/sqlx_migrations.rs` |

Both migration sets are wired at startup, but `webmigrate` currently contains only `.gitkeep`; system, audit and operation logs all have base migrations. Check [log ownership](logging.md) before following code across domains. Never move historical migrations to make directory names match layers.

## Fields and lifecycle

- Match the existing BIGINT/internal `i64` identifier contract and app-generated IDs. Foreign identifiers use compatible types. Frontend IDs remain opaque strings through the HTTP serde boundary.
- Use types that preserve meaning and precision: existing status fields use SMALLINT, timestamps use TIMESTAMPTZ; exact quantities need an exact numeric representation when required. Do not introduce floating-point storage for exact amounts or text storage for dates merely to simplify a DTO.
- Specify nullability, defaults and missing/clear semantics. Database defaults apply when a column is omitted; they do not define frontend patch behavior. Keep update DTO, entity and SQL semantics aligned.
- Keep queried relational identities/constraints in typed columns. JSONB fits structured variable payloads such as log snapshots, not a substitute for all relational modeling. Validate the payload shape required by its consumers.
- Define creation/update timestamps and soft/hard-delete lifecycle explicitly. `updated_at DEFAULT NOW()` does not update itself on later writes. Preserve existing schema comments describing non-obvious status values, nullable scope and lifecycle.

## Tenant scope and relationships

Tenant-owned data needs a direct tenant key or a verified ownership path through a relationship. Scope reads, updates, deletes and joins accordingly; validate both ends of assignments. A client-supplied ID is not authorization. Users are global identities; user_tenants represents membership. Do not add tenant_id to every table indiscriminately.

Nullable tenant_id for system roles/menus is deliberate. Define system-row visibility and uniqueness separately from tenant rows. The roles schema has distinct partial unique indexes for tenant and system codes; ordinary nullable composite uniqueness must not be assumed to enforce the same contract.

Model junction uniqueness and lifecycle explicitly. Preserve the dedicated junction owners and explicit aggregate transaction exception. For hierarchies, specify root semantics, cross-tenant parent checks, cycle prevention and child behavior on deletion; a parent foreign key alone cannot prevent cycles.

Business validation belongs in domain/services; database constraints protect storage invariants and concurrent writers. Current schemas contain primary keys, UNIQUE and CHECK constraints. Preserve necessary integrity; do not remove constraints merely to reduce SQL or duplicate application checks mechanically.

Decide foreign keys from actual relationship lifecycle, all write/delete paths and migration impact. If using one, define ON DELETE behavior deliberately; cascades must match ownership. Without one, identify how creation, deletion and concurrent operations avoid orphaned references.

## Uniqueness and soft deletion

A read-before-insert pre-check improves feedback but does not serialize concurrent writers. Use the appropriate unique constraint/index or atomic write as the authority; map violations to the existing error contract.

Decide whether deleted values remain reserved or can be reused, including case/normalization and nullable values. Current users uniqueness is unconditional; role-code partial indexes distinguish tenant scope, not deleted_at. Do not claim soft-deleted values are reusable simply because reads filter deleted rows. If reuse is required, review restore behavior and historical duplicates before adding an active-row partial index through a new migration.

## Indexes and query cost

Design indexes from actual predicates, joins and ordering. For tenant queries consider tenant/equality keys followed by relevant range/order columns; justify order with the access path, not a universal recipe. Account for partial predicates and existing primary/unique index coverage. Avoid redundant indexes and speculative low-selectivity indexes.

Assess write amplification, storage and build/lock cost as well as read latency. For material query-performance changes inspect representative plans and data distribution when available; compare estimated/actual rows, sorts, buffers and timing. `EXPLAIN ANALYZE` executes the statement, so use an authorized safe environment and do not run mutations incidentally. Do not make query-plan collection a gate for unrelated documentation changes.

## Transactions and contested writes

The transaction covers one complete business invariant. Keep SQLx transaction/connection/executor types inside infra; expose the operation through a domain contract. Signup bundles and binding replacement are references, not evidence that arbitrary combinations of service calls are atomic.

Choose a unique constraint, conditional update, optimistic version check or short row lock according to the conflict. When lost updates matter, compare the expected version/state and define zero-row conflict versus absence semantics. A transaction alone does not prevent every read-modify-write race. Use stable lock order and the required isolation behavior; do not raise isolation globally without a demonstrated need.

Keep the transaction short and free of provider calls, Redis, queue publication, sleeps or expensive computation. Propagate failure and allow rollback; never continue using a failed transaction. Cache changes and notifications follow commit. If an effect must survive a crash between commit and publication, design durable intent/outbox and idempotent consumption explicitly; do not claim current best-effort publishing guarantees it. Retry deadlock/serialization failures only when the complete operation is safe to repeat with bounded attempts.

## Pagination and batches

Maintain matching count/item filters and deterministic ordering with a unique tie-breaker when designing/changing page queries. Existing queries ordering by created_at alone are not proof of stable tie order. Preserve current limit/offset and items/total contracts unless a pagination change is authorized.

Bound page/batch work. For deep or continuously changing datasets, evaluate cursor pagination and count cost against product needs; a cursor must represent all ordering keys and scope. Do not replace exact totals or offset semantics silently in Web/H5 contracts.

Prefer set-based writes over per-row round trips where practical. Define duplicate/empty input and all-or-nothing versus partial-success semantics. Bound parameter count, memory, transaction duration and lock footprint. Large backfills should use resumable bounded batches with progress/recovery rather than a request transaction.

## Pool capacity

Reuse the configured pool per logical database/process. Budget all replicas, independent workers, migration tools and operational reserve against PostgreSQL capacity; shared workers using the same pool are not a second pool. Consider acquisition timeout, query/lock duration and worker concurrency together. Increasing max connections does not fix slow queries or long-held transactions. See [app](app.md) for resource ownership.

## Schema rollout and verification

Never edit existing migrations or repair checksums by rewriting migration history. Select the set from actual schema history and startup configuration; execution commands and ignore-missing behavior live in [SQLx](sqlx.md).

For populated tables prefer compatible expansion, a controlled backfill, reader/writer transition and later removal. Assess duplicate/null data, lock level, rewrite/index cost, old application compatibility and rollback/data recovery before destructive changes. Concurrent index creation requires a runner compatible with PostgreSQL transaction restrictions; inspect the configured runner before using it. Do not assume adding a default or NOT NULL is free or safe for existing rows.

For a default or seed, distinguish a missing row, an explicit NULL and a stored value. In [log retention](logging.md), the seven-day seed inserts missing policies only. Replacing NULLs with seven would turn a deliberate keep-all choice into deletion. Check fresh install, upgrade with existing choices and repeat execution for the affected rows.

Choose evidence for the invariant. For tenant uniqueness, compare competing writes in one tenant with reuse across tenants and the system scope. For a junction replacement, check the previous bindings survive a failed replacement. For an index, compare the actual query and ordering against representative data. Record the applicable case and any unverified database behavior. A migration file alone does not establish applied schema.
