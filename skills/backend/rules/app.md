# Application composition

Reference `backend/crates/app/src/lib.rs`, `sqlx_init.rs`, `sqlx_migrations.rs`, `redis_init.rs`, `sms_init.rs` and `email_init.rs`.

The app crate constructs configured pools/services, group state, notification workers, middleware and routers. Keep business workflows and CRUD SQL in their owning modules. Reuse existing `neocrates` integrations and `EnvConfig`; do not make domain contracts depend on runtime config.

## Dependency order

Trace `backend/bin/monolith/src/main.rs` through configuration loading and logger initialization into `app::start(config, watch)`. For configuration changes follow [Meridian](meridian.md) from field declaration through the runtime consumer. Observability configuration is checked before base SQLx pool creation. Base and web migrations run before Redis and middleware configuration. Inspect the actual service and task dependencies before changing startup order. Critical initialization failures must remain visible. Existing Diesel helper files do not make Diesel the active CRUD persistence path; follow the SQLx startup calls.

Notification scheduling and delivery use Apalis storage/worker composition with configured concurrency. `tokio::spawn` also hosts long-lived runtime tasks; this differs from using detached tasks as durable per-request jobs. Follow [concurrency](concurrency.md). Keep shutdown/failure behavior explicit when modifying worker lifecycle; do not claim supervision that the code lacks.

## Routing and middleware

Preserve `/auth`, `/sys`, `/base`, `/shared`, `/web`, `/openapi`, `/ping` and fallback composition. Route groups own their auth/public middleware and state. Adding an endpoint includes exports and parent routing, not just a handler function.

When changing middleware, inspect layer order, CORS origins/headers, auth exclusions, signatures and request tracing together. Web/H5 send their own client profiles, including `X-Client-ID`/scope headers; a frontend profile constant does not itself enforce backend isolation.

Keep pools shared and capacity bounded; avoid creating a database/Redis client per handler. Do not run live startup as an incidental check: startup runs migrations and workers. Choose compilation or an existing focused config/router test unless runtime execution is needed and within scope.

## Config and delivery

`backend/crates/common/src/config/env_config.rs` maps the external config into application types. Trace raw serde names, defaults, registry validation and all callers. Treat `backend/config.yml.dev` as a tracked example. Check file presence and key names without printing credentials.

Root `make docker-build-backend` supplies a BuildKit named context from `NEOCRATES_PATH` (default `../neocrates`). Check [Cargo resolution](dependencies.md) independently. Production Compose uses Meridian enrollment as documented in `backend/MERIDIAN.md`. Verify the read-only profile and private per-replica state under `STACKLOOM_MERIDIAN_DIR`. Make adds the token overlay only while `meridian.secret` exists. Check both readiness probes and identity reuse after token removal. Keep the native development binding out of images. Never fabricate production config or copy secrets into documentation. The dedicated [monitoring processes](monitoring.md) have different entrypoints.
