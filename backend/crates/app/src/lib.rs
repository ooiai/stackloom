use apalis::layers::WorkerBuilderExt;
use apalis::prelude::{Data, Monitor, WorkerBuilder, WorkerFactoryFn};
use apalis_redis::{RedisStorage, connect as connect_apalis_redis};
use api_http::{
    AuthHttpState, BaseHttpState, OpenApiHttpState, SharedHttpState, SysHttpState, WebHttpState,
    auth_router, base_router, openapi_router, shared_router, system_router, web_router,
};
use common::config::env_config::{EnvConfig, LiveConfig};
use domain_base::RoleService;

use neocrates::{
    axum::{self, Router, http::HeaderValue, middleware, routing::get},
    chrono::{DateTime, Timelike, Utc},
    hyper::{
        Method, StatusCode,
        header::{ACCEPT, AUTHORIZATION, CONTENT_TYPE, HeaderName},
    },
    middlewares::{models::MiddlewareConfig, token_store},
    rediscache::RedisPool,
    tokio::{self, net::TcpListener},
    tower::ServiceBuilder,
    tower_http::{cors::CorsLayer, trace::TraceLayer},
    tracing,
};
use std::{collections::HashMap, sync::Arc};

use crate::{
    email_init::EmailInit, redis_init::RedisInit, sms_init::SmsInit, sqlx_init::SqlxInit,
    sqlx_migrations::SqlxMigrations,
};
use infra_auth::{
    AuthServiceImpl, GitHubOAuthProvider, GoogleOAuthProvider, OAuthServiceImpl,
    SqlxOAuthRepository, WeChatOAuthProvider,
};
use infra_base::{
    AuditLogServiceImpl, DictServiceImpl, LogRetentionService, MenuServiceImpl,
    NotificationRuleFireJob, NotificationRuleJobScheduler, NotificationServiceImpl,
    OperationLogServiceImpl, PermServiceImpl, RoleServiceImpl, SharedContextServiceImpl,
    SqlxLogRetentionPolicyRepository, SqlxNotificationRepository, StatsServiceImpl,
    SystemLogServiceImpl, TenantApplyServiceImpl, TenantServiceImpl, UserServiceImpl,
    UserTenantRoleServiceImpl, UserTenantServiceImpl,
};
use infra_system::{MonitorServiceImpl, StorageBrowseServiceImpl, SysModule};

pub mod cluster_monitor;

mod diesel_init;
mod diesel_migrations;
pub mod email_init;
mod observability;
mod redis_init;
mod sms_init;
mod sqlx_init;
mod sqlx_migrations;

fn build_cors_layer<'a>(origins: impl IntoIterator<Item = &'a str>) -> CorsLayer {
    let allowed_origins = origins
        .into_iter()
        .map(|origin| {
            origin
                .parse::<HeaderValue>()
                .expect("Failed to parse origin...")
        })
        .collect::<Vec<_>>();

    CorsLayer::new()
        .allow_origin(allowed_origins)
        .allow_credentials(true)
        .allow_methods([
            Method::GET,
            Method::POST,
            Method::PUT,
            Method::PATCH,
            Method::DELETE,
        ])
        .allow_headers([
            AUTHORIZATION,
            ACCEPT,
            CONTENT_TYPE,
            HeaderName::from_static("x-client-id"),
            HeaderName::from_static("scope"),
            HeaderName::from_static("x-device-info"),
            HeaderName::from_static("x-device-id"),
            HeaderName::from_static("x-signature"),
            HeaderName::from_static("x-timestamp"),
            HeaderName::from_static("x-req-id"),
        ])
}

// Beijing time (UTC+8): start at 04:00, only within 02:00–06:00.
const LOG_CLEANUP_WINDOW_UTC: std::ops::Range<u32> = 18..22;

fn next_log_cleanup(now: DateTime<Utc>) -> DateTime<Utc> {
    let today = now.date_naive().and_hms_opt(20, 0, 0).unwrap().and_utc();
    if today > now {
        today
    } else {
        today + neocrates::chrono::Duration::days(1)
    }
}

#[cfg(test)]
mod tests {
    use neocrates::{
        axum::{
            Router,
            body::Body,
            http::{Method, Request, StatusCode, header},
            routing::post,
        },
        tower::ServiceExt,
    };

    use super::{DateTime, LOG_CLEANUP_WINDOW_UTC, Utc, build_cors_layer, next_log_cleanup};

    #[test]
    fn log_cleanup_runs_daily_at_four_in_beijing() {
        let at_four: DateTime<Utc> = "2027-01-01T04:00:00+08:00".parse().unwrap();
        let tomorrow: DateTime<Utc> = "2027-01-02T04:00:00+08:00".parse().unwrap();
        for (now, expected) in [
            ("2026-12-31T23:00:00+08:00", at_four),
            ("2027-01-01T03:59:59.999+08:00", at_four),
            ("2027-01-01T04:00:00+08:00", tomorrow),
            ("2027-01-01T06:00:00+08:00", tomorrow),
        ] {
            assert_eq!(next_log_cleanup(now.parse().unwrap()), expected);
        }
        for hour in 0..24 {
            let beijing_hour = (hour + 8) % 24;
            assert_eq!(
                LOG_CLEANUP_WINDOW_UTC.contains(&hour),
                (2..6).contains(&beijing_hour)
            );
        }
    }

    #[neocrates::tokio::test]
    async fn cors_allows_auth_client_headers() {
        let origins = [
            "http://127.0.0.1:6620",
            "http://admindev.ooiai.com",
            "http://h5dev.ooiai.com",
        ];
        let app = Router::new()
            .route("/auth/signin/tenants", post(|| async { StatusCode::OK }))
            .layer(build_cors_layer(origins));

        for origin in ["http://admindev.ooiai.com", "http://h5dev.ooiai.com"] {
            let response = app
                .clone()
                .oneshot(
                    Request::builder()
                        .method(Method::OPTIONS)
                        .uri("/auth/signin/tenants")
                        .header(header::ORIGIN, origin)
                        .header(header::ACCESS_CONTROL_REQUEST_METHOD, "POST")
                        .header(
                            header::ACCESS_CONTROL_REQUEST_HEADERS,
                            "x-client-id,scope,x-device-info,x-device-id,x-signature,x-timestamp,x-req-id",
                        )
                        .body(Body::empty())
                        .expect("valid preflight request"),
                )
                .await
                .expect("preflight response");

            assert_eq!(response.status(), StatusCode::OK);
            assert_eq!(
                response.headers().get(header::ACCESS_CONTROL_ALLOW_ORIGIN),
                Some(&origin.parse().expect("valid origin")),
            );
            let allowed = response
                .headers()
                .get(header::ACCESS_CONTROL_ALLOW_HEADERS)
                .and_then(|value| value.to_str().ok())
                .unwrap_or_default()
                .to_ascii_lowercase();
            assert!(
                allowed.contains("x-client-id"),
                "allowed headers: {allowed}"
            );
            assert!(allowed.contains("scope"), "allowed headers: {allowed}");
            assert!(
                allowed.contains("x-device-info"),
                "allowed headers: {allowed}"
            );
            assert!(
                allowed.contains("x-device-id"),
                "allowed headers: {allowed}"
            );
            assert!(
                allowed.contains("x-timestamp"),
                "allowed headers: {allowed}"
            );
            assert!(allowed.contains("x-req-id"), "allowed headers: {allowed}");
            assert!(
                allowed.contains("x-signature"),
                "allowed headers: {allowed}"
            );
        }

        let response = app
            .oneshot(
                Request::builder()
                    .method(Method::OPTIONS)
                    .uri("/auth/signin/tenants")
                    .header(header::ORIGIN, "http://untrusted.example")
                    .header(header::ACCESS_CONTROL_REQUEST_METHOD, "POST")
                    .header(header::ACCESS_CONTROL_REQUEST_HEADERS, "x-client-id,scope")
                    .body(Body::empty())
                    .expect("valid preflight request"),
            )
            .await
            .expect("preflight response");

        assert!(
            response
                .headers()
                .get(header::ACCESS_CONTROL_ALLOW_ORIGIN)
                .is_none()
        );
    }
}

/// Start the HTTP server
///
/// # Arguments
///
/// * `cfg` - An Arc pointer to the environment configuration
///
pub async fn start_server(cfg: Arc<EnvConfig>) {
    start_with_config(cfg, |_| {}).await
}

pub async fn start_with_config(
    cfg: Arc<EnvConfig>,
    on_ready: impl FnOnce(tokio::sync::watch::Sender<Arc<neocrates::email::email_service::EmailConfig>>),
) {
    start_with_config_watch(cfg, move |sender| {
        on_ready(sender);
        None
    })
    .await
}

pub struct ConfigWatch {
    pub task: tokio::task::JoinHandle<()>,
    pub healthy: Box<dyn Fn() -> bool + Send + Sync>,
}

/// Keep service readiness independent from the optional configuration watcher.
pub async fn start_with_config_watch(
    cfg: Arc<EnvConfig>,
    on_ready: impl FnOnce(
        tokio::sync::watch::Sender<Arc<neocrates::email::email_service::EmailConfig>>,
    ) -> Option<ConfigWatch>,
) {
    let (_, live) = tokio::sync::watch::channel(cfg);
    start_with_live_config(live, on_ready).await
}

/// Startup resources use one snapshot. Request handlers can extract Extension<LiveConfig>.
pub async fn start_with_live_config(
    live: LiveConfig,
    on_ready: impl FnOnce(
        tokio::sync::watch::Sender<Arc<neocrates::email::email_service::EmailConfig>>,
    ) -> Option<ConfigWatch>,
) {
    let cfg = live.borrow().clone();
    let listener = TcpListener::bind(format!("{}:{}", cfg.server.host, cfg.server.port))
        .await
        .expect("TcpListener unable to bind port");
    let monitoring_client =
        infra_system::observability::client::MonitoringClient::new(cfg.observability.clone())
            .expect("Invalid observability configuration");
    let app_metrics = cfg.observability.metrics_bind.map(|_| {
        Arc::new(
            infra_system::observability::metrics::AppMetrics::new()
                .expect("Failed to initialize metrics registry"),
        )
    });
    tracing::info!("Monolith initialize base sqlx pool...");
    let base_pool = SqlxInit::init(cfg.base_database.clone()).await;

    tracing::info!("Monolith run base sqlx migrations...");
    SqlxMigrations::init(cfg.clone(), &base_pool).await;

    tracing::info!("Monolith load redis...");
    // initialize redis pool
    let redis_pool: Arc<RedisPool> = RedisInit::init(cfg.redis.clone()).await;
    // record server start time for uptime tracking
    let start_time = Arc::new(std::time::Instant::now());

    // module middleware config
    let middleware_config = Arc::new(MiddlewareConfig {
        token_store: token_store::redis_store(redis_pool.clone(), &cfg.server.prefix),
        ignore_urls: cfg.ignore_urls.clone(),
        pms_ignore_urls: cfg.pms_ignore_urls.clone(),
        auth_basics: cfg.auth_clients.auth_basics(),
        prefix: cfg.server.prefix.to_string(),
        enable_auth: cfg.auth.enabled,
    });
    // build app state
    tracing::info!("Monolith build app state...");
    // the cors layer
    let server_origin = format!("http://{}:{}", cfg.server.host, cfg.server.port);
    let cors = build_cors_layer(
        std::iter::once(server_origin.as_str()).chain(cfg.auth_clients.allowed_origins()),
    );
    // the trace layer
    let trace_layer = ServiceBuilder::new().layer(TraceLayer::new_for_http());
    // SMS Config initialization
    let sms_config = SmsInit::init(cfg.clone());
    // Email Config initialization
    let (email_sender, email_config) = tokio::sync::watch::channel(EmailInit::init(cfg.clone()));
    let system_log_service = Arc::new(SystemLogServiceImpl::new(base_pool.clone()));
    let audit_log_service = Arc::new(AuditLogServiceImpl::new(base_pool.clone()));
    let operation_log_service = Arc::new(OperationLogServiceImpl::new(base_pool.clone()));
    let user_service = Arc::new(UserServiceImpl::new(base_pool.clone()));
    let dict_service = Arc::new(DictServiceImpl::new(base_pool.clone()));
    let tenant_service = Arc::new(TenantServiceImpl::new(base_pool.clone()));
    let menu_service = Arc::new(MenuServiceImpl::new(
        base_pool.clone(),
        redis_pool.clone(),
        cfg.server.prefix.clone(),
    ));
    let role_service = Arc::new(RoleServiceImpl::new(
        base_pool.clone(),
        redis_pool.clone(),
        cfg.server.prefix.clone(),
    ));
    tracing::info!("warming perm action caches...");
    role_service.warm_perm_action_caches().await;
    let perm_service = Arc::new(PermServiceImpl::new(base_pool.clone()));
    let user_tenant_service = Arc::new(UserTenantServiceImpl::new(base_pool.clone()));
    let user_tenant_role_service = Arc::new(UserTenantRoleServiceImpl::new(base_pool.clone()));
    let apalis_connection = connect_apalis_redis(cfg.apalis.url.as_str())
        .await
        .expect("Failed to connect notification Apalis Redis");
    let notification_job_storage = RedisStorage::new(apalis_connection);
    let notification_job_scheduler = Arc::new(NotificationRuleJobScheduler::new(
        notification_job_storage.clone(),
    ));
    let notification_service = Arc::new(NotificationServiceImpl::new(
        base_pool.clone(),
        Some(notification_job_scheduler),
    ));
    notification_service
        .sync_time_rule_jobs()
        .await
        .expect("Failed to sync notification time rule jobs");
    let notification_worker_service = notification_service.clone();
    let notification_worker_storage = notification_job_storage.clone();
    let notification_worker_name = format!(
        "notification-rule-fires-{}-{}",
        cfg.server.port,
        neocrates::uuid::Uuid::new_v4()
    );
    let notification_worker_concurrency = cfg.apalis.concurrency;
    let notification_metrics = app_metrics.clone();
    let worker = tokio::spawn(async move {
        let monitor = Monitor::new().register(
            WorkerBuilder::new(notification_worker_name)
                .concurrency(notification_worker_concurrency)
                .data(notification_worker_service)
                .data(notification_metrics)
                .backend(notification_worker_storage)
                .build_fn(process_notification_rule_fire_job),
        );

        if let Err(err) = monitor.run().await {
            tracing::error!(error = %err, "notification rule fire worker exited");
        }
    });
    let shared_context_service = Arc::new(SharedContextServiceImpl::new(
        base_pool.clone(),
        user_service.clone(),
        tenant_service.clone(),
        user_tenant_service.clone(),
        user_tenant_role_service.clone(),
        role_service.clone(),
        redis_pool.clone(),
        cfg.server.prefix.clone(),
    ));
    let oauth_repo = Arc::new(SqlxOAuthRepository::new(base_pool.clone()));

    // Build enabled OAuth providers from config. Only providers with all three credentials
    // set are registered; unconfigured providers are simply absent from the map.
    let mut oauth_providers: HashMap<String, Arc<dyn infra_auth::OAuthProvider>> = HashMap::new();
    {
        let op = &cfg.oauth_providers;
        if let (Some(id), Some(secret), Some(uri)) = (
            op.google_client_id.clone(),
            op.google_client_secret.clone(),
            op.google_redirect_uri.clone(),
        ) {
            oauth_providers.insert(
                "google".to_string(),
                Arc::new(GoogleOAuthProvider {
                    client_id: id,
                    client_secret: secret,
                    redirect_uri: uri,
                }),
            );
        }
        if let (Some(id), Some(secret), Some(uri)) = (
            op.github_client_id.clone(),
            op.github_client_secret.clone(),
            op.github_redirect_uri.clone(),
        ) {
            oauth_providers.insert(
                "github".to_string(),
                Arc::new(GitHubOAuthProvider {
                    client_id: id,
                    client_secret: secret,
                    redirect_uri: uri,
                }),
            );
        }
        if let (Some(id), Some(secret), Some(uri)) = (
            op.wechat_app_id.clone(),
            op.wechat_app_secret.clone(),
            op.wechat_redirect_uri.clone(),
        ) {
            oauth_providers.insert(
                "wechat".to_string(),
                Arc::new(WeChatOAuthProvider {
                    app_id: id,
                    app_secret: secret,
                    redirect_uri: uri,
                }),
            );
        }
    }

    let auth_service = Arc::new(AuthServiceImpl::new(
        base_pool.clone(),
        redis_pool.clone(),
        sms_config.clone(),
        email_config.clone(),
        cfg.server.prefix.clone(),
        cfg.auth_clients.clone(),
        cfg.auth.expires_at,
        cfg.auth.refresh_expires_at,
        cfg.captcha_slider.enabled,
        cfg.captcha_slider.provider.clone(),
        Some(oauth_repo.clone()),
    ));
    let oauth_service = Arc::new(OAuthServiceImpl::new(
        oauth_repo.clone(),
        redis_pool.clone(),
        cfg.server.prefix.clone(),
        oauth_providers,
    ));

    // build base http state
    let web_http_state = WebHttpState {
        user_tenant_service: user_tenant_service.clone(),
        tenant_service: tenant_service.clone(),
        shared_context_service: shared_context_service.clone(),
        redis_pool: redis_pool.clone(),
        cfg: cfg.clone(),
        notification_service: notification_service.clone(),
    };
    let log_retention_repo = Arc::new(SqlxLogRetentionPolicyRepository::new(base_pool.clone()));
    let tenant_apply_service = Arc::new(TenantApplyServiceImpl::new(base_pool.clone()));
    let stats_service = Arc::new(StatsServiceImpl::new(base_pool.clone()));

    // Initialize LogRetentionService for scheduled cleanup jobs
    tracing::info!("Monolith initializing LogRetentionService...");
    let pg_pool: sqlx::PgPool = sqlx::PgPool::connect(&cfg.base_database.url)
        .await
        .expect("Failed to create PgPool for LogRetentionService");
    let log_retention_service = Arc::new(LogRetentionService::new(
        Box::new(SqlxLogRetentionPolicyRepository::new(base_pool.clone())),
        pg_pool,
    ));
    let sys = SysModule::new(cfg.as_ref().clone(), redis_pool.as_ref().clone());
    let storage_browse_service = Arc::new(StorageBrowseServiceImpl::new(cfg.as_ref().clone()));

    let base_http_state = BaseHttpState {
        cfg: cfg.clone(),
        redis_pool: redis_pool.clone(),
        user_service: user_service.clone(),
        dict_service: dict_service,
        tenant_service: tenant_service.clone(),
        menu_service: menu_service.clone(),
        role_service: role_service.clone(),
        perm_service,
        user_tenant_service: user_tenant_service.clone(),
        user_tenant_role_service: user_tenant_role_service.clone(),
        shared_context_service: shared_context_service.clone(),
        object_storage_service: sys.object_storage_service.clone(),
        storage_browse_service,
        system_log_service: system_log_service.clone(),
        audit_log_service: audit_log_service.clone(),
        operation_log_service: operation_log_service.clone(),
        log_retention_repo,
        notification_service: notification_service.clone(),
        tenant_apply_service,
        stats_service,
        oauth_service: oauth_service.clone(),
    };
    let shared_http_state = SharedHttpState {
        cfg: cfg.clone(),
        menu_service,
        shared_context_service,
        user_tenant_service,
        object_storage_service: sys.object_storage_service.clone(),
        notification_service: notification_service.clone(),
    };
    let auth_http_state = AuthHttpState {
        auth_service,
        oauth_service: oauth_service.clone(),
        notification_service: notification_service.clone(),
        system_log_service: system_log_service.clone(),
        sms_config: sms_config.clone(),
        email_config: email_config.clone(),
        redis_pool: redis_pool.clone(),
        cfg: cfg.clone(),
    };

    let (monitor_service, _metrics_task) =
        MonitorServiceImpl::new(base_pool.clone(), redis_pool.clone(), start_time);
    let monitor_service = Arc::new(monitor_service);
    let _metrics_tasks = if let (Some(bind), Some(metrics)) =
        (cfg.observability.metrics_bind, app_metrics.clone())
    {
        match observability::start(
            bind,
            metrics,
            monitor_service.clone(),
            redis_pool.clone(),
            cfg.base_database.max_size,
        )
        .await
        {
            Ok(tasks) => Some(tasks),
            Err(error) => {
                tracing::error!(%error, "metrics listener unavailable; business server continues");
                None
            }
        }
    } else {
        None
    };
    let cluster_monitor_service =
        Arc::new(infra_system::monitor::cluster::RedisClusterMonitor::new(
            redis_pool.clone(),
            &cfg.server.prefix,
            cfg.cluster_monitor.clone(),
        ));
    let _cluster_reporter = cfg
        .cluster_monitor
        .clone()
        .filter(|config| {
            let valid = config.validate();
            if !valid {
                tracing::warn!("Invalid cluster monitor identifiers; monitoring disabled");
            }
            valid
        })
        .map(|config| {
            cluster_monitor::start(
                config,
                cluster_monitor_service.clone(),
                cluster_monitor::SampleSource::Application {
                    monitor: monitor_service.clone(),
                    redis: redis_pool.clone(),
                },
            )
        });
    let sys_http_state = SysHttpState {
        cfg: cfg.clone(),
        redis_pool: redis_pool.clone(),
        aws_sts_service: sys.aws_sts_service.clone(),
        object_storage_service: sys.object_storage_service.clone(),
        sms_config,
        email_config,
        system_log_service,
        monitor_service,
        observability_service: monitoring_client,
        cluster_monitor_service,
    };

    let openapi_http_state = OpenApiHttpState {
        oauth_repo: oauth_repo.clone(),
    };

    let worker = Arc::new(worker);
    let readiness_db = base_pool.clone();
    let readiness_redis = redis_pool.clone();
    let readiness_key = format!("{}:readiness", cfg.server.prefix);
    let router = Router::new()
        .route("/ping", get(ping))
        .route(
            "/ready",
            get(move || async move {
                let healthy = tokio::time::timeout(std::time::Duration::from_secs(3), async {
                    !worker.is_finished()
                        && readiness_db.health_check().await.is_ok()
                        && readiness_redis.exists(&readiness_key).await.is_ok()
                })
                .await
                .unwrap_or(false);
                if healthy {
                    StatusCode::OK
                } else {
                    StatusCode::SERVICE_UNAVAILABLE
                }
            }),
        )
        .nest(
            "/auth",
            auth_router(auth_http_state, middleware_config.clone()),
        )
        .nest(
            "/sys",
            system_router(sys_http_state, middleware_config.clone()),
        )
        .nest(
            "/base",
            base_router(base_http_state, middleware_config.clone()),
        )
        .nest(
            "/shared",
            shared_router(shared_http_state, middleware_config.clone()),
        )
        .nest(
            "/web",
            web_router(web_http_state, middleware_config.clone()),
        )
        // Resolve the app client before group interceptors. OpenAPI owns its
        // separate OAuth2 token contract and is intentionally added afterward.
        .layer(middleware::from_fn_with_state(
            cfg.clone(),
            api_http::auth::client_identity::auth_client_identity_middleware,
        ))
        .nest("/openapi", openapi_router(openapi_http_state))
        .fallback(handler_404)
        .layer(axum::Extension(live))
        .layer(trace_layer)
        .layer(cors);
    let router = match app_metrics {
        Some(metrics) => router.layer(middleware::from_fn_with_state(
            metrics,
            api_http::metrics::record,
        )),
        None => router,
    };

    tracing::info!("Monolith scheduling daily log cleanup at 04:00 Beijing time (UTC+8)");
    tokio::spawn(async move {
        loop {
            let now = Utc::now();
            let delay = (next_log_cleanup(now) - now).to_std().unwrap();
            tokio::time::sleep(delay).await;

            // A suspended process can wake up after the maintenance window.
            if !LOG_CLEANUP_WINDOW_UTC.contains(&Utc::now().hour()) {
                continue;
            }

            tracing::info!("Executing scheduled log cleanup job...");
            if let Err(e) = log_retention_service.cleanup_all_logs().await {
                tracing::error!("Log cleanup job failed: {:?}", e);
            } else {
                tracing::info!("Log cleanup job completed successfully");
            }
        }
    });

    let router = if let Some(task) = on_ready(email_sender) {
        let watcher = Arc::new(task);
        router.route(
            "/ready/config-watch",
            get(move || async move {
                if watcher.task.is_finished() || !(watcher.healthy)() {
                    StatusCode::SERVICE_UNAVAILABLE
                } else {
                    StatusCode::OK
                }
            }),
        )
    } else {
        router
    };
    tracing::info!(
        "Monolith start server success at host:{} port:{}...",
        cfg.server.host,
        cfg.server.port
    );
    axum::serve(listener, router)
        .await
        .expect("Axum server error");
}

pub async fn ping() -> Result<String, StatusCode> {
    Ok("The ping work well...".to_owned())
}

async fn process_notification_rule_fire_job(
    job: NotificationRuleFireJob,
    service: Data<Arc<NotificationServiceImpl<SqlxNotificationRepository>>>,
    metrics: Data<Option<Arc<infra_system::observability::metrics::AppMetrics>>>,
) -> Result<(), apalis::prelude::Error> {
    let started = std::time::Instant::now();
    let result = service.fire_rule_job(job).await;
    if let Some(metrics) = &*metrics {
        metrics.observe_job(
            "notification_rule_fire",
            result.is_ok(),
            started.elapsed().as_secs_f64(),
        );
    }
    if let Err(err) = result {
        tracing::error!(error = %err, "failed to process notification rule fire job");
    }
    Ok(())
}

async fn handler_404() -> (StatusCode, &'static str) {
    (StatusCode::NOT_FOUND, "URL Not Found...")
}
