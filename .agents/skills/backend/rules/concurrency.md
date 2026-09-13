# Transactions, jobs and concurrency

Use when changes affect concurrent writes, retry behavior, scheduling, caches or external I/O. References: `backend/crates/infra-base/src/notification/`, `backend/crates/infra-auth/src/repo.rs`, `backend/crates/infra-base/src/user_tenant_role/repo.rs`, `backend/crates/app/src/lib.rs`.

## Correctness

- Define the complete invariant before choosing a transaction, conditional write or uniqueness constraint. Independently committed service calls are not atomic.
- Use database uniqueness/atomic state as the authority for concurrent deduplication. A pre-check or Redis `exists` followed by `set` is not sufficient.
- Keep transactions short, lock rows in a consistent order where needed and keep external I/O outside. Publish required effects after commit with a deliberate retry/recovery contract.
- Cache invalidation follows successful persistence. Preserve tenant/key scope and TTL ownership. Do not hide a stale-cache or post-commit publish failure as if the database write rolled back.

## Runtime capacity and delivery

Use existing Apalis notification infrastructure for corresponding durable/retryable work. Preserve queue payload/version, retry and scheduling semantics. Do not replace durable work with a detached request task. Long-lived worker bootstrap and explicitly best-effort login/log telemetry may use existing `tokio::spawn` patterns; document loss semantics instead of promising delivery.

Bound batch sizes, in-flight provider calls, worker concurrency and retries using the owning configuration. Reuse database/Redis pools and consider aggregate capacity across workers and replicas. Do not add broad configurability when a current limit already serves the need.

Retry only operations safe to repeat or protected by an idempotency contract. Bound attempts/time and avoid retry storms across nested layers. Define cancellation/shutdown behavior when changing worker lifecycle. Avoid unlimited fan-out and sleeping retries while holding database locks.

## Verification

For a concrete concurrency change, select focused cases for duplicate execution, partial failure, cross-tenant isolation or transaction rollback as applicable. Review actual SQL/worker behavior; mocked calls and static checks cannot prove database isolation or durable delivery. Apply AGENTS.md rather than starting a full stress/observability program for every backend edit.
