# StackLoom observability

## What is included

- Separate internal backend `/metrics` listener; HTTP counts, response-header latency, in-flight requests, process/connection-pool snapshots and notification job attempts.
- Prometheus historical storage and recording rules; Grafana data source, seven provisioned dashboards and eleven alert rules.
- Optional node/PostgreSQL/Redis exporters with dedicated monitoring credentials.
- Web `/tools/grafana` and `/tools/prometheus`: permission-gated status, target summary, and links to native query/dashboard/alert/contact/policy/silence management.
- No iframe, anonymous access, automatic role grants, app-password synchronization or SSO. No Loki/Tempo, GPU/container privileged collector, queue-depth estimate or HA claim.

## Security and deployment boundary

These files do not deploy themselves. Do not restart the backend incidentally: startup runs SQLx migrations and notification workers. Confirm database, Redis, host, TLS gateway and platform operators before rollout.

Prometheus and Grafana host bindings are loopback only. Exporters have no published ports. Prometheus has no user authentication in this private topology: use an authenticated TLS gateway or operator SSH tunnel for browser access. Never expose 9090/exporters/metrics directly to the Internet. Grafana uses independent accounts; create Viewer/Editor accounts as needed, reserve Admin for trusted operators. Dashboard access does not isolate data-source access.

The optional node profile mounts the host filesystem read-only and uses host PID visibility. Enable only after accepting this host-inspection scope. No Docker socket or privileged container is mounted. The monitoring bridge is not an Internet-facing network security boundary by itself; restrict host firewall and upstream network access.

Backend status access uses the existing Web session and role API permissions associated with `SYSTEM:OBSERVABILITY:READ`; no user-ID configuration is required. Grant and revoke access through existing role management. This permission exposes platform-wide monitoring: before deployment, verify that only trusted administrators can assign it, and stop rollout if ordinary tenants can self-grant it. Native Grafana/Prometheus accounts must be revoked independently.

## Setup

1. Copy `.env.example` to ignored `.env` and prepare ignored `secrets/` files with an editor/secret manager. No real credentials belong in Git or VITE variables. Grafana password is a nonempty random secret, not `admin` or an application password. Ensure each file can be read by its container UID without making the parent directory publicly accessible; Compose local file secrets retain host-file permissions.
2. Grafana secret is plain text `secrets/grafana-password`. PostgreSQL secret is plain text `secrets/postgres-password`. Redis secret is JSON mapping the exact configured Redis URL to its password, e.g. `{"redis://host.docker.internal:6379":"REPLACE_IN_SECRET_FILE"}`. Never put a password in `POSTGRES_MONITOR_URI` or `REDIS_MONITOR_ADDR`.
3. Provision a dedicated PostgreSQL monitoring login. Grant only needed monitoring views (evaluate `pg_monitor` for the configured database); no superuser/write privileges. `pg_monitor` may expose cluster-wide statistics, so use a dedicated instance or narrower grants when sharing PG across projects. This repository does not create accounts or enable `pg_stat_statements` automatically.
4. Provision dedicated Redis ACL. No key value collection/check-keys/SCAN configuration is enabled here. Verify required commands against the chosen exporter and Redis version, deny mutation and unnecessary key reads, and check ACL denial logs during the first authorized scrape. Do not copy an exporter's broad example ACL blindly.
5. Copy only enabled `prometheus/targets/*.example.json` files to matching `.json` names; edit addresses and environment labels. Missing optional files mean no target, not a healthy target. Enabling an exporter profile does not silently opt a data source into collection.
6. Merge `backend-config.example.yml` into the backend's selected config for runtime addresses only. No existing app config is edited by this change.

### Topology A: backend in Compose

Start the monitoring project once to create its network. Merge `backend-network.compose.yml` with `backend/compose.yml`. Include `backend/compose.enroll.yml` during [initial Meridian enrollment](../../backend/MERIDIAN.md#docker-生产部署与自动注册). Keep the monitoring overlay on subsequent starts. Configure backend `metrics_bind: 0.0.0.0:9464`, internal URLs `http://grafana:3000/`, `http://prometheus:9090/`, and backend scrape target `backend:9464`. Do **not** publish metrics port. `public_url` must be the operator-facing gateway/tunnel address, not container DNS.

### Topology B: backend via make server

Docker `host.docker.internal` resolves the host gateway, **not host loopback**. Bind metrics to an explicit Docker-bridge-reachable private host address and restrict it to the scraper with the host firewall, then set `backend.json` accordingly. The provided backend example uses loopback as a safe default and will intentionally not be reachable from a bridge container until this is configured. Do not change it to unrestricted `0.0.0.0` without a firewall. For native same-host Prometheus, loopback is sufficient.

Backend status-client internal URLs are host loopback ports 3001/9090 in topology B. Public URLs use the actual browser-reachable domain or local tunnel. For an HTTPS gateway set `GRAFANA_ROOT_URL`, `GRAFANA_COOKIE_SECURE=true`, and enable `GRAFANA_SUB_PATH` when serving beneath a prefix. Gateway must preserve Grafana assets, redirects and WebSocket paths; do not reuse encrypted business API response transforms. Adjacent OpenResty changes require their own reviewed configuration and reload.

## Validate and start (operator-run)

Run from this directory after configuring secrets/targets:

```sh
docker compose config --quiet
docker compose run --rm --no-deps --entrypoint /bin/promtool prometheus check config /etc/prometheus/prometheus.yml
docker compose run --rm --no-deps --entrypoint /bin/promtool --workdir /etc/prometheus prometheus test rules rules.test.yml
docker compose up -d prometheus grafana
# Enable only configured, authorized collectors:
docker compose --profile host --profile postgres --profile redis up -d
```

The second command validates config; it does not prove target connectivity. Missing target-file warnings are expected until configured. Scrape interval/timeout are centralized in `prometheus/prometheus.yml`; retention/resources are `.env` inputs. Defaults (15s scrape, 15d/5GB retention, 1GB Prometheus, 768MB Grafana) are starting limits, not capacity guarantees. Both time and size retention apply; monitor disk space with reserve for WAL/head blocks.

After reviewing the target database, apply pending base migrations through the repository's migration workflow. `20260916000200_seed_tools_and_observability.sql` consolidates the sign-key menu, Grafana/Prometheus menus and `SYSTEM → SYSTEM:OBSERVABILITY → SYSTEM:OBSERVABILITY:READ` permission hierarchy. The module has no API action/method. New installations get the canonical READ directly; upgrades correct the legacy code/parent/sort in place, preserving its ID, endpoint, status, soft-delete state and role bindings. Existing menu metadata is preserved. The migration adds no role grants or schema constraints. Missing global parents, unexpected observability ID collisions, ambiguous leaves or conflicting endpoint/module metadata abort atomically; the sign-key insert retains its original `ON CONFLICT DO NOTHING` policy. Assign the monitoring menus plus READ permission to an explicitly approved operator role via existing role management. Native monitoring accounts are independent.

Historical migration descriptions mentioning a server-side user allowlist are obsolete. Preserve those SQL files unchanged for checksum compatibility; removing the runtime allowlist requires no database migration.

The three superseded files (`20260810000000`, `20260916000000`, `20260916000100`) are removed from the active source at the user's explicit consolidation request. Existing databases keep their original successful migration rows and checksums unchanged; the new version runs idempotently. Use the app's existing `ignore_missing(true)` or `make migrate-run MIGRATE_TARGET=base` (already passes `--ignore-missing`). Direct SQLx commands without that option reject superseded versions missing from disk. Do not update/delete `_sqlx_migrations` rows, reuse an applied version number or disable checksum validation. Rebuild old executables so `sqlx::migrate!` embeds the new active files; `make server` runs `cargo run`. Do not mix old and consolidated migration directories. Rolling back to an old executable that replays removed versions requires a separately validated database/migration rollout, not copying the old files back blindly.

If upgrading from the legacy READ code, refresh affected roles through existing permission assignment and reload the Web permission context; backend startup currently warms URI-action caches, not permission-code caches. A database already using the canonical code needs no permission-code cache change solely because these files were consolidated.

## Dashboards and alerting

Provisioned dashboard UIDs: `stackloom-overview`, `stackloom-http`, `stackloom-runtime`, `stackloom-postgres`, `stackloom-redis`, `stackloom-jobs`, `stackloom-monitoring`. Each dashboard includes environment/instance filters; use native Explore for further label queries. Unconfigured exporters produce no data, not zero. PostgreSQL/Redis panels depend on their exporter version and permissions.

HTTP latency is time to response headers, including application middleware, not full stream lifetime. A cancelled request releases in-flight gauge but has no response count. Request dimensions are bounded route template, canonical method, HTTP status. Histogram has 11 finite buckets plus +Inf; approximate per-instance upper bound is route×method×(status-count + 14), not user/tenant count. Initial buckets span 5ms–10s and must be assessed against actual latency distribution before claiming SLO accuracy.

`stackloom_jobs_total` currently records notification-rule job attempts only. Business failures remain failures in metrics while preserving the worker's existing retry/return semantics. No queue-depth metric is synthesized. Metrics reset on process restart; use rate/increase, not differences between individual raw samples.

Grafana Alerting owns evaluation/delivery; no duplicate Prometheus Alertmanager chain. Rule thresholds and durations are centralized in `grafana/provisioning/alerting/rules.json`. Provisioned rules/dashboards are file-owned; edit source, validate and reload/restart Grafana under change control. Create custom rules/dashboards in Grafana UI. No Data is explicit for core availability/freshness; optional exporters and idle HTTP traffic do not generate false no-data alerts. Upstream query errors enter alert state. A fully stopped single-host monitoring stack cannot alert on itself; independent uptime monitoring is a separate requirement.

### Notifications are not configured until a receiver is verified

Use the tools Grafana links → Contact points to create an approved email/webhook receiver; configure SMTP at the Grafana server if email is selected. Then Notification policies → route `service=stackloom` to that receiver, group by `alertname` and `instance`, e.g. group wait 30s, group interval 5m, repeat interval 4h. Choose recipient and timing from operations policy. Test delivery using a non-production receiver, verify firing **and resolved** notifications, then verify silence/mute and deduplication. Never claim success based solely on a firing rule. Native UI retains contact settings/policies/silences in the Grafana volume; export reviewed provisioning through Grafana if policy-as-code is wanted. Do not commit credentials in exports.

## Maintenance and rollback

- Prometheus hot reload: after validation, `docker compose kill -s SIGHUP prometheus`; HTTP admin/lifecycle APIs remain disabled. Target file discovery picks up target-file changes.
- Stop only this stack with `docker compose stop`; never use `down -v` to stop monitoring. Application rollback can omit the optional `observability` configuration and remove the network overlay after stopping the backend appropriately. Keep the forward migration history intact; menus can be disabled without rewriting old migrations.
- Back up both named volumes and configuration/secret references using storage snapshots or a stopped, consistent copy. For SQLite Grafana, stop Grafana before filesystem backup. Preserve Grafana encryption secret settings alongside its volume. Verify restoration into a separate project before upgrading. Prometheus/Grafana storage may not support arbitrary downgrade: restore the pre-upgrade snapshot and pinned prior image rather than reusing a migrated volume blindly.
- Images are pinned by multi-platform digest, verified against registry manifests on 2026-09-16. See [Prometheus releases](https://prometheus.io/download/), [Grafana OSS](https://grafana.com/grafana/download?edition=oss&platform=docker), [PG exporter](https://github.com/prometheus-community/postgres_exporter), [Redis exporter](https://github.com/oliver006/redis_exporter). A fixed digest is reproducibility, not a vulnerability-free guarantee; review security releases before rollout.

## Acceptance boundary

Local compile/unit/mock browser/config checks do not prove real scraping, PG/Redis grants, live role migration, gateway TLS or notification delivery. Deployment acceptance must record: authorized host/topology, targets up, real request reflected in Prometheus/Grafana, persistent history after restart, notification fire/recovery/silence, ordinary-user rejection, direct-port isolation, and same-load performance comparison. Never test failure injection or stop shared services without explicit operational authorization.
