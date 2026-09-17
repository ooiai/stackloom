use super::resp::StatusResp;
use crate::system::SysHttpState;
use neocrates::{
    axum::{Extension, Json, extract::State},
    middlewares::models::AuthModel,
    response::error::AppResult,
};

pub async fn status(
    State(state): State<SysHttpState>,
    Extension(_auth_user): Extension<AuthModel>,
) -> AppResult<Json<StatusResp>> {
    Ok(Json(state.observability_service.status().await.into()))
}

#[cfg(test)]
mod tests {
    use super::*;
    use common::config::observability::ObservabilityConfig;
    use domain_system::observability::ObservabilityService;
    use infra_system::observability::client::MonitoringClient;
    use neocrates::{
        axum::{
            Router,
            body::{Body, to_bytes},
            http::{Request, StatusCode},
            middleware,
            routing::post,
        },
        middlewares::{
            interceptor::interceptor,
            models::{CACHE_AUTH_TOKEN, CACHE_PERMS, MiddlewareConfig},
            token_store::{default_in_memory_store, store_set},
        },
        serde_json::{self, json},
        tokio,
        tower::ServiceExt,
    };
    use std::sync::{
        Arc,
        atomic::{AtomicUsize, Ordering},
    };

    const URI: &str = "/sys/observability/status";

    fn request(token: Option<&str>) -> Request<Body> {
        let mut request = Request::builder()
            .method("POST")
            .uri(URI)
            .header("x-real-ip", "127.0.0.1");
        if let Some(token) = token {
            request = request.header("Authorization", format!("Bearer {token}"));
        }
        request.body(Body::empty()).unwrap()
    }

    // Exercise the production dependency's session/URI interceptor, not the
    // app's client-namespace wrapper or full SysHttpState handler wiring.
    #[neocrates::tokio::test]
    async fn observability_session_and_role_authorization() {
        let store = default_in_memory_store();
        let calls = Arc::new(AtomicUsize::new(0));
        let client = MonitoringClient::new(ObservabilityConfig::default()).unwrap();
        let app = Router::new()
            .route(
                URI,
                post({
                    let calls = calls.clone();
                    move |Extension(_auth): Extension<AuthModel>| {
                        let calls = calls.clone();
                        let client = client.clone();
                        async move {
                            calls.fetch_add(1, Ordering::SeqCst);
                            Json(StatusResp::from(client.status().await))
                        }
                    }
                }),
            )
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

        let role_key = format!("{CACHE_PERMS}7");
        store_set(store.as_ref(), &role_key, &vec![URI], None)
            .await
            .unwrap();
        for uid in [41, 82] {
            let auth: AuthModel = serde_json::from_value(json!({
                "uid": uid, "tid": 1, "ouid": 1, "rids": [7]
            }))
            .unwrap();
            store_set(
                store.as_ref(),
                &format!("{CACHE_AUTH_TOKEN}test"),
                &auth,
                None,
            )
            .await
            .unwrap();
            let response = app.clone().oneshot(request(Some("test"))).await.unwrap();
            assert_eq!(response.status(), StatusCode::OK);
            let body = to_bytes(response.into_body(), 4096).await.unwrap();
            let value: serde_json::Value = serde_json::from_slice(&body).unwrap();
            assert_eq!(
                value,
                json!({
                    "grafana": {"configured": false, "healthy": false, "public_url": null},
                    "prometheus": {"configured": false, "healthy": false, "public_url": null},
                    "targets": [], "targets_available": false
                })
            );
        }
        assert_eq!(calls.load(Ordering::SeqCst), 2);

        // Revoke the URI in the role cache; the existing session must lose access.
        for permissions in [vec![], vec!["SYSTEM:OBSERVABILITY", "admin.tools.grafana"]] {
            store_set(store.as_ref(), &role_key, &permissions, None)
                .await
                .unwrap();
            let response = app.clone().oneshot(request(Some("test"))).await.unwrap();
            assert_eq!(response.status(), StatusCode::FORBIDDEN);
        }
        for token in [None, Some("unknown")] {
            let response = app.clone().oneshot(request(token)).await.unwrap();
            assert_eq!(response.status(), StatusCode::UNAUTHORIZED);
        }
        store
            .set_raw(&format!("{CACHE_AUTH_TOKEN}expired"), "{}", Some(0))
            .await
            .unwrap();
        let response = app.oneshot(request(Some("expired"))).await.unwrap();
        assert_eq!(response.status(), StatusCode::UNAUTHORIZED);
        assert_eq!(calls.load(Ordering::SeqCst), 2);
    }
}
