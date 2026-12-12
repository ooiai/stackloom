use domain_system::monitor::cluster::{ClusterMetrics, ClusterMonitorService, ClusterQuery};
use neocrates::{
    async_trait::async_trait,
    axum::{
        Router,
        body::{Body, to_bytes},
        http::{Request, StatusCode},
        middleware,
        routing::post,
    },
    middlewares::{
        interceptor::interceptor,
        models::{AuthModel, CACHE_AUTH_TOKEN, CACHE_PERMS, MiddlewareConfig},
        token_store::{default_in_memory_store, store_set},
    },
    response::error::AppResult,
    serde_json::{self, json},
    tokio,
    tower::ServiceExt,
};
use std::sync::{
    Arc,
    atomic::{AtomicUsize, Ordering},
};

struct Monitor(AtomicUsize);
#[async_trait]
impl ClusterMonitorService for Monitor {
    async fn read(&self, query: ClusterQuery) -> AppResult<ClusterMetrics> {
        assert_eq!(query.limit, common::core::constants::MONITOR_PAGE_SIZE);
        self.0.fetch_add(1, Ordering::SeqCst);
        Ok(ClusterMetrics {
            configured: false,
            available: false,
            environment: None,
            cluster: None,
            nodes: vec![],
            total: 0,
            online_count: 0,
            offline_count: 0,
            conflict_count: 0,
            capacity_reached: false,
            selected: None,
            sample: None,
            sample_fresh: false,
            observed_at_ms: 0,
        })
    }
}

const URI: &str = "/sys/monitor/cluster_metrics";
fn request(token: Option<&str>, body: &str) -> Request<Body> {
    let mut builder = Request::builder()
        .method("POST")
        .uri(URI)
        .header("x-real-ip", "127.0.0.1")
        .header("content-type", "application/json");
    if let Some(token) = token {
        builder = builder.header("Authorization", format!("Bearer {token}"));
    }
    builder.body(Body::from(body.to_owned())).unwrap()
}

// Production handler + shared session/URI interceptor. Client-namespace wrapping
// has its own tests; no business database or live authentication store is used.
#[tokio::test]
async fn cluster_monitor_role_permission_and_revocation() {
    let store = default_in_memory_store();
    let monitor = Arc::new(Monitor(AtomicUsize::new(0)));
    let service: Arc<dyn ClusterMonitorService> = monitor.clone();
    let app = Router::new()
        .route(URI, post(super::handlers::cluster_metrics))
        .with_state(service)
        .layer(middleware::from_fn_with_state(
            Arc::new(MiddlewareConfig {
                token_store: store.clone(),
                ignore_urls: vec![],
                pms_ignore_urls: vec![],
                prefix: String::new(),
                auth_basics: vec![],
                enable_auth: true,
            }),
            interceptor,
        ));
    let auth: AuthModel =
        serde_json::from_value(json!({"uid": 82, "tid": 1, "ouid": 1, "rids": [7]})).unwrap();
    store_set(
        store.as_ref(),
        &format!("{CACHE_AUTH_TOKEN}operator"),
        &auth,
        None,
    )
    .await
    .unwrap();
    let role = format!("{CACHE_PERMS}7");
    // Existing monitor access and frontend permission labels alone do not grant this URI.
    for perms in [
        vec![],
        vec!["/sys/monitor/metrics"],
        vec!["SYSTEM:MONITOR:CLUSTER_METRICS"],
    ] {
        store_set(store.as_ref(), &role, &perms, None)
            .await
            .unwrap();
        assert_eq!(
            app.clone()
                .oneshot(request(Some("operator"), "{}"))
                .await
                .unwrap()
                .status(),
            StatusCode::FORBIDDEN
        );
    }
    store_set(store.as_ref(), &role, &vec![URI], None)
        .await
        .unwrap();
    let response = app
        .clone()
        .oneshot(request(Some("operator"), "{}"))
        .await
        .unwrap();
    assert_eq!(response.status(), StatusCode::OK);
    let data: serde_json::Value =
        serde_json::from_slice(&to_bytes(response.into_body(), 4096).await.unwrap()).unwrap();
    assert_eq!(data["configured"], false);
    for field in ["online_count", "offline_count", "conflict_count"] {
        assert_eq!(data[field], 0);
    }
    assert_eq!(data["snapshot"], serde_json::Value::Null);
    assert!(
        app.clone()
            .oneshot(request(Some("operator"), r#"{"limit":"invalid"}"#))
            .await
            .unwrap()
            .status()
            .is_client_error()
    );
    store_set(store.as_ref(), &role, &Vec::<String>::new(), None)
        .await
        .unwrap();
    assert_eq!(
        app.clone()
            .oneshot(request(Some("operator"), "{}"))
            .await
            .unwrap()
            .status(),
        StatusCode::FORBIDDEN
    );
    for token in [None, Some("expired")] {
        assert_eq!(
            app.clone()
                .oneshot(request(token, "{}"))
                .await
                .unwrap()
                .status(),
            StatusCode::UNAUTHORIZED
        );
    }
    assert_eq!(monitor.0.load(Ordering::SeqCst), 1);
}
