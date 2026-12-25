---
name: backend
description: Use for StackLoom Rust backend changes and reviews, including Axum contracts, tenant authorization, PostgreSQL design, SQLx migrations, workers and startup.
---

# StackLoom backend

Start at the changed handler, worker, query or schema. Follow the relevant row below to its implementation. For an endpoint, check group middleware and service wiring in `backend/crates/app/src/lib.rs` before inferring access from the handler.

## Load by concern

| Concern | Rule |
| --- | --- |
| Cargo resolution, feature flags, neocrates patch and verification | [dependencies](rules/dependencies.md) |
| Crate boundaries, naming, module ownership | [architecture](rules/architecture.md) |
| Entities, commands, services, aggregate writes | [domain and infra](rules/domain-infra.md) |
| Routes, DTOs and transport contracts | [HTTP](rules/api-http.md) |
| Extractors, documentation, tracing and audit | [handlers](rules/handlers.md) |
| Error keys, validation, IDs and nullable updates | [errors and serde](rules/error-serde.md) |
| Schema, relationships, constraints, indexes and data evolution | [database design](rules/database-design.md) |
| SQLx queries, migration execution and permission seeds | [SQLx](rules/sqlx.md) |
| Signin, signup, refresh, tenant switch and recovery | [auth](rules/auth.md) |
| Log ownership, retention policies and scheduled cleanup | [logging](rules/logging.md) |
| Cluster snapshots, metrics, observability and corresponding Web surfaces | [monitoring](rules/monitoring.md) |
| Storage DTOs, signing, uploads and app clients | [storage](../frontend/rules/storage.md) |
| Config, pools, workers and startup | [app](rules/app.md) |
| Meridian binding, configuration fields and values, live updates or rollout | [Meridian](rules/meridian.md) |
| Jobs, retries, transactions and concurrency | [concurrency](rules/concurrency.md) |
| Generate a new module from migration schema | [scaffold](rules/scaffold.md) |

## Follow the affected contract

- **HTTP** — For POST `/base/users/page`, follow `backend/crates/api-http/src/base/users/` through `backend/crates/domain-base/src/user/` to `backend/crates/infra-base/src/user/repo.rs`. Match the [client adapter](../frontend/rules/stores.md), [wire types](../frontend/rules/types.md) and consuming apps. Check the result and a relevant invalid or denied request when access changes.
- **Persistence** — Start with the invariant and scope. Compare the transaction in `backend/crates/infra-auth/src/repo.rs` with binding replacement in `backend/crates/infra-base/src/user_tenant_role/repo.rs`. Test contention or rollback against the affected persistence path when that behavior changes.
- **Background work** — Follow `backend/crates/infra-base/src/notification/` from storage to the app worker. Distinguish enqueue, delivery, retries and recipient state. For logs, distinguish policy storage from [scheduled deletion](rules/logging.md).

Choose the crate that owns the changed behavior. Check the filter selected actual tests. A passing default build cannot establish worker, database or Redis behavior.
