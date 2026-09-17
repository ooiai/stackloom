---
name: backend
description: Develop or review StackLoom Rust backend code, HTTP contracts, SQLx persistence, authentication, jobs and startup in backend/.
---

# StackLoom backend

Use repository AGENTS.md for scope, authorization, plans and verification. Read the matching rule and current implementation before editing; do not treat CRUD as a template for every use case.

## Load by concern

| Concern | Rule |
| --- | --- |
| Crate boundaries, naming, module ownership | [architecture](rules/architecture.md) |
| Entities, commands, services, aggregate writes | [domain and infra](rules/domain-infra.md) |
| Routes, DTOs and transport contracts | [HTTP](rules/api-http.md) |
| Extractors, documentation, tracing and audit | [handlers](rules/handlers.md) |
| Error keys, validation, IDs and nullable updates | [errors and serde](rules/error-serde.md) |
| Schema, relationships, constraints, indexes and data evolution | [database design](rules/database-design.md) |
| SQLx queries, migration execution and permission seeds | [SQLx](rules/sqlx.md) |
| Signin, signup, refresh, tenant switch and recovery | [auth](rules/auth.md) |
| Log ownership and payloads | [logging](rules/logging.md) |
| Config, pools, workers and startup | [app](rules/app.md) |
| Jobs, retries, transactions and concurrency | [concurrency](rules/concurrency.md) |
| Generate a new module from migration schema | [scaffold](rules/scaffold.md) |

## Source anchors

Paths below are repository-relative.

- CRUD: `backend/crates/domain-base/src/user/`, `backend/crates/infra-base/src/user/`, `backend/crates/api-http/src/base/users/`.
- Aggregate transactions and auth: `backend/crates/infra-auth/src/repo.rs`, `backend/crates/infra-auth/src/service.rs`.
- Junction replacement: `backend/crates/infra-base/src/user_tenant_role/repo.rs`.
- Notification jobs: `backend/crates/infra-base/src/notification/`, wired in `backend/crates/app/src/lib.rs`.
- Shared errors/constants: `backend/crates/common/src/core/biz_error.rs`, `backend/crates/common/src/core/constants.rs`.

Keep domain contracts independent of infrastructure, tenant/resource checks server-side, and transaction boundaries complete. Use the existing `neocrates` re-exports where the surrounding module does. Preserve HTTP IDs and error contracts for both frontend consumers. Verify the affected crate/contract under AGENTS.md; never claim database or runtime behavior from compilation alone.
