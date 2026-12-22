# Logging and audit ownership

Use for tracing, `system_logs`, `audit_logs` and `operation_logs`. Reference `backend/crates/api-http/src/base/logging.rs` and the corresponding domain/infra modules.

| Data | Owner under `backend/crates/` | Migration set |
| --- | --- | --- |
| Request/system summaries | `domain-system/src/system_log` contracts, `infra-base/src/system_log` implementation, `api-http/src/request_logging.rs` | `basemigrate` |
| Security/audit events | `domain-system/src/audit_log` contracts, `infra-base/src/audit_log` implementation | `basemigrate` |
| Business operation summaries | `domain-base/src/operation_log` contracts, `infra-base/src/operation_log` implementation, `api-http/src/base/logging.rs` | `basemigrate` |

Operation logs are created by `backend/migrations/basemigrate/20260502000000_create_operation_logs.sql`; do not infer migration ownership from the web crate name.

Do not combine the three stores or scatter raw inserts through handlers. Generic tracing primitives remain in the existing shared infrastructure. Preserve `trace_id`/`request_id` correlation and tenant/actor context where relevant.

Use structured, purpose-specific snapshots and safe response projections. Never log credentials, passwords/hashes, tokens, verification codes or raw sensitive bodies. Existing debug dumps are not safe-copy templates. Avoid duplicate error logging where middleware already records propagated errors.

Preserve required audit calls and their failure semantics. Record success after business persistence; do not let a best-effort log failure imply the write rolled back. If stronger durability is required, design that invariant explicitly. Follow [handlers](handlers.md) for snapshot placement and [concurrency](concurrency.md) for background delivery.

The router in `backend/crates/api-http/src/base/logs/mod.rs` mounts POST `/base/logs/system/page`, `/base/logs/audit/page` and `/base/logs/operation/page`. Match the [Web explorer](../../frontend/rules/logging-pages.md) to these exact paths.

## Retention and cleanup

- POST `/base/logs/retention/get` and `/base/logs/retention/update` use `log_type`. The policy is global per log type. Inspect `backend/crates/api-http/src/base/logs/retention/handlers.rs` and `backend/crates/infra-base/src/log_retention_policy/repo.rs`. A missing row reads as `retention_days: null`. A stored NULL explicitly retains all. Check persistence to distinguish the two.
- The [seven-day seed](database-design.md) uses `ON CONFLICT (log_type) DO NOTHING` for `system_log`, `audit_log` and `operation_log`. Existing values, including NULL, survive. A policy update writes settings, not an immediate purge.
- `backend/crates/app/src/lib.rs` schedules cleanup at 04:00 Beijing time and skips late wakeups outside `LOG_CLEANUP_WINDOW_UTC`. From `backend/`, `cargo test -p app log_cleanup_runs_daily_at_four_in_beijing` covers timing only.
- `backend/crates/infra-base/src/log_retention_policy/mod.rs` skips NULL and deletes rows with `created_at < cutoff` before updating `last_cleanup_at`. To verify deletion, use isolated authorized data around the cutoff and confirm unaffected log types. Do not trigger cleanup on a shared database to validate the editor.
