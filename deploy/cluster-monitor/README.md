# Redis cluster monitoring

`/tools/monitor` can read node snapshots from the application's existing shared Redis. Prometheus and Grafana are not required. Existing local diagnostics and observability routes remain available.

## Backend replicas

Merge `backend-config.example.yml` into each backend's selected runtime config. Keep the same Redis endpoint, `server.prefix`, `environment` and `cluster` across replicas. Give each server a stable `node_id` and each backend process on that server a distinct `instance_id`. Identifiers accept 1–64 ASCII letters, digits, dots, hyphens or underscores. No config means disabled; invalid identifiers disable only cluster monitoring and log a warning.

For [Docker enrollment](../../backend/MERIDIAN.md#docker-生产部署与自动注册), publish the settings in the target Meridian cluster. When monitoring is enabled, the SDK supplies the enrolled instance ID. No new metrics port or public endpoint is needed. Apply config changes through the normal reviewed backend rollout: restarting the business backend runs migrations and workers. Do not restart it merely to try these examples.

Each process reuses its existing collector and Redis pool. Reports start with a small jitter and run every 5 seconds after a successful report. Failure backs off up to 30 seconds. A report interrupted for 30 seconds is marked offline; snapshots expire after 60 seconds; directory entries remain up to 24 hours. The browser refreshes every 30 seconds, so visible detection includes that delay. A live reporter with an old collector sample is stale, not healthy.

## Host resources

Application snapshots describe the process and its visible system resources. Docker-visible metrics do not establish complete host resources or container quotas. Do not label them as physical-server totals.

For host collection, build the separate native executable from `backend/`:

```sh
cargo build --release -p app --bin monitor-agent
```

Copy the executable to each compatible Linux host. Prepare a private configuration based on `agent.example.yml`; use a dedicated monitoring Redis ACL when available, limited to the cluster's monitor keys and the commands used by its scripts. The private file is the only place for credentials. Run as a host service:

```sh
/path/to/monitor-agent /private/path/monitor-agent.yml
```

This entry point reads only its explicitly supplied config. It initializes one Redis connection and the collector; it does not start HTTP, SQL, migrations or business workers. Run it natively, not inside the business container. Recognized container environments are rejected. The executable is linked against workspace crates but calls none of the business initialization path.

Run one host reporter per `node_id`. Host disk/network values retain the collector's aggregation across visible mounts/interfaces; aliases, virtual interfaces and mount visibility must be checked against the target OS before interpreting totals. Uptime belongs to the collector process. No privileged Compose container, Docker socket, container quota collector or cluster-wide resource sum is added.

## Permissions and UI

The new POST `/sys/monitor/cluster_metrics` uses existing session/URI authorization. The new base migration seeds `SYSTEM:MONITOR:CLUSTER_METRICS` beneath the existing system `SYSTEM:MONITOR` permission. It grants no roles and changes no existing permission IDs/codes. Apply the new migration only through the normal database rollout; assign the permission using existing role management to trusted platform operators. Menu visibility alone does not authorize the endpoint. Do not grant ordinary tenants the ability to self-assign this platform-wide permission.

Existing authorization boundary: `api-http/src/base/roles/handlers.rs::assign_perms` passes role/permission IDs to `infra-base/src/role/repo.rs::replace_role_perms` without checking the caller's tenant or grantable permission scope. Access to that assignment endpoint must therefore remain restricted to trusted platform operators. This change does not redesign role management or establish that ordinary tenant administrators cannot self-grant when they already have assignment access. Audit deployed role grants before enabling cluster access.

The page defaults to the existing diagnostic view. Select **Cluster nodes** to view reports, then select a server/instance/run. Only the active view polls. The directory is deployment-cluster scoped and paginated (20 rows); detail reads at most one snapshot. Missing/revoked permission hides cached data. Offline, duplicate identity, missing/stale sample, empty directory and unavailable Redis are distinct states. No current-instance fallback is used for a remote selection.

A run ID changes on restart. Old and new processes cannot overwrite each other's snapshots; overlapping live runs with the same logical instance show an identity conflict. Old run rows remain visible until retention removes them. Native host reporters with the same node ID also conflict even if their instance IDs differ.

The directory contains only previously reporting processes within retention. It is not an inventory of expected deployment nodes. Compare against your deployment inventory to detect a node that never started. It is capped at 512 runs; new runs at capacity are rejected, while existing runs continue refreshing. No silent eviction of live nodes occurs. Snapshot size is capped at 128 KiB. Directory cleanup is bounded; an idle directory expires automatically.

## Cost and limits

Monitoring uses only its namespaced Redis keys, with atomic publication and bounded reads. The directory has a two-second per-process cache; details are read on demand. A one-second deadline includes Redis connection acquisition and directory-cache waiting. The shared Redis pool is unchanged. Reports do not run business-count SQL, `INFO`, or `nvidia-smi`; requests can still be recorded by existing request logging.

The Redis client uses the existing pool topology. Redis Cluster cross-slot operations are not implemented. A Redis outage affects monitoring and can already affect Redis-dependent application functions. This feature neither provides an independent availability probe nor guarantees notification delivery.

Only browser-session short trends are retained. Shared database/Redis service statistics and 24-hour log aggregates remain in local diagnostics; do not sum them across replicas. Remote GPU data, per-node HTTP QPS/percentiles, durable history and alerts are not implemented. Existing local GPU diagnostics remain unchanged.

## Verification and rollback

Use two actual hosts, with two backend instances on one host. Verify node identity, source scope, selection through different load-balancer backends, restart overlap, interrupted reporting and recovery, permission revocation, shared statistics and Redis overhead. Fault injection belongs in an isolated environment or requires operational authorization. Mock/browser and single-host Redis tests are not multi-host deployment acceptance.

Disable the optional `cluster_monitor` config through normal deployment and stop only the dedicated host-agent service to roll back. Keep existing permission/migration history, Redis business keys and observability volumes. Do not flush Redis.
