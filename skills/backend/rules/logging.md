# Logging and audit ownership

Use for tracing, `system_logs`, `audit_logs` and `operation_logs`. Reference `backend/crates/api-http/src/base/logging.rs` and the corresponding domain/infra modules.

| Data | Owner | Migration set |
| --- | --- | --- |
| Request/system summaries | `domain-system` / `infra-system`, middleware adapter in HTTP | `basemigrate` |
| Security/audit events | `domain-system` / `infra-system`, business audit adapter | `basemigrate` |
| Business operation summaries | `domain-web` / `infra-web`, shared mutation helper | `basemigrate` |

Operation logs are created by `backend/migrations/basemigrate/20260502000000_create_operation_logs.sql`; do not infer migration ownership from the web crate name.

Do not combine the three stores or scatter raw inserts through handlers. Generic tracing primitives remain in the existing shared infrastructure. Preserve `trace_id`/`request_id` correlation and tenant/actor context where relevant.

Use structured, purpose-specific snapshots and safe response projections. Never log credentials, passwords/hashes, tokens, verification codes or raw sensitive bodies. Existing debug dumps are not safe-copy templates. Avoid duplicate error logging where middleware already records propagated errors.

Preserve required audit calls and their failure semantics. Record success after business persistence; do not let a best-effort log failure imply the write rolled back. If stronger durability is required, design that invariant explicitly. Follow [handlers](handlers.md) for snapshot placement and [concurrency](concurrency.md) for background delivery.

Query endpoints remain paginated POST routes: inspect `/sys/logs/...` and `/base/operation_logs/...` registrations. Keep response data safe for authorized viewers and frontend detail rendering.
