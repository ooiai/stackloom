# Monitoring and observability

Start at the surface the user names. Prefix public client requests with the configured gateway path. The table lists Axum paths.

| Surface | Backend owner | Web owner under `frontend/apps/web/src/features/` |
| --- | --- | --- |
| Local system snapshot | POST `/sys/monitor/metrics`, `api-http/src/system/monitor/` and `infra-system/src/monitor/` | `system-monitoring/model/use-monitor-controller.ts` |
| Cluster directory and selected snapshot | POST `/sys/monitor/cluster_metrics`, `ClusterMonitorService` and `infra-system/src/monitor/cluster.rs` | `system-monitoring/model/use-monitor-controller.ts` |
| Grafana and Prometheus status | POST `/sys/observability/status`, `infra-system/src/observability/client.rs` | `observability/model/use-observability.ts` |
| Prometheus scrape | Separate configured listener, GET `/metrics` in `backend/crates/app/src/observability.rs` | No page request to the scrape port |

## Trace collection and display

- Check `backend/crates/common/src/config/cluster_monitor.rs` and `backend/crates/app/src/cluster_monitor.rs`. Application samples include process/pool context. The separate `backend/crates/app/src/bin/monitor-agent.rs` takes its own configuration and requires a native host. A container sample cannot establish native host coverage.
- Preserve bounded node identity, directory and snapshot lifetimes, ordering, stale/duplicate identity handling and selection across refresh. Inspect Redis publication and the read path together. Multiple local reporters exercise identity handling, not multiple physical hosts.
- Web cluster access uses `SYSTEM:MONITOR:CLUSTER_METRICS`. Observability uses `SYSTEM:OBSERVABILITY:READ`. Confirm session, exact action/URI permissions, role bindings and readiness before attributing a denial to polling. Use [permission seeds](sqlx.md#permission-seeds) for data changes.
- Preserve user, tenant, page and selected node in the relevant query key. Switching nodes must isolate late responses. A revoked permission, error or stale sample must not keep showing the previous privileged snapshot. Keep configured, healthy, available and fresh states distinct. Expose only intended public links. Keep provider credentials and private endpoints server-side.

## Web selection and trends

The same controller owns local and cluster queries. Selecting a reporter stops local polling. While switching on the same page, a placeholder can retain the directory but must clear selected data, snapshot, Redis pool and freshness. Render a snapshot only for the matching selection and a fresh sample. A 403 stops directory polling. Check switching while an earlier request is still pending.

`frontend/apps/web/src/features/system-monitoring/lib/snapshot-history.ts` keeps up to 20 distinct samples. Missing source or timestamp clears history. A source change or time reversal starts a new series. Repeated timestamps for the same source add no points. From `frontend/apps/web/` use `node --test scripts/monitor-history.test.mjs` for history logic and `e2e/cluster-monitor.spec.ts` for selection and denial.

## Evidence

For cluster access and revocation use `cargo test -p api-http cluster_monitor_role_permission_and_revocation` from `backend/`. For directory behavior or provider UI, select `backend/crates/infra-system/src/monitor/cluster/tests.rs` or Web `e2e/observability.spec.ts`. The ignored Redis lifecycle test needs an isolated `STACKLOOM_TEST_REDIS_URL` and writes expiring keys. Report actual Redis, host and provider evidence separately from browser fixtures.
