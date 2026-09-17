use infra_system::observability::metrics::AppMetrics;
use neocrates::axum::{
    extract::{MatchedPath, Request, State},
    middleware::Next,
    response::Response,
};
use std::{sync::Arc, time::Instant};

/// A drop guard also releases the gauge when request futures are cancelled.
struct InFlight(Arc<AppMetrics>);
impl Drop for InFlight {
    fn drop(&mut self) {
        self.0.in_flight.dec();
    }
}

pub async fn record(
    State(metrics): State<Arc<AppMetrics>>,
    request: Request,
    next: Next,
) -> Response {
    let method = match request.method().as_str() {
        "GET" => "GET",
        "POST" => "POST",
        "PUT" => "PUT",
        "PATCH" => "PATCH",
        "DELETE" => "DELETE",
        "HEAD" => "HEAD",
        "OPTIONS" => "OPTIONS",
        _ => "OTHER",
    };
    let route = request
        .extensions()
        .get::<MatchedPath>()
        .map(|p| p.as_str().to_owned())
        .unwrap_or_else(|| "unmatched".into());
    metrics.in_flight.inc();
    let _guard = InFlight(metrics.clone());
    let started = Instant::now();
    let response = next.run(request).await;
    metrics.observe_request(
        method,
        &route,
        response.status().as_u16(),
        started.elapsed().as_secs_f64(),
    );
    response
}

#[cfg(test)]
mod tests {
    use super::*;
    use neocrates::tokio;
    use neocrates::{
        axum::{
            Router,
            body::Body,
            http::{Request, StatusCode},
            middleware,
            routing::get,
        },
        tower::ServiceExt,
    };

    #[neocrates::tokio::test]
    async fn metrics_normalize_paths_and_count_responses_once() {
        let metrics = Arc::new(AppMetrics::new().unwrap());
        let router = Router::new()
            .route("/users/{id}", get(|| async { StatusCode::FORBIDDEN }))
            .route("/ok", get(|| async { StatusCode::OK }))
            .route(
                "/unauthenticated",
                get(|| async { StatusCode::UNAUTHORIZED }),
            )
            .route(
                "/failed",
                get(|| async { StatusCode::INTERNAL_SERVER_ERROR }),
            )
            .layer(middleware::from_fn_with_state(metrics.clone(), record));
        for path in [
            "/users/123",
            "/users/456",
            "/random-secret",
            "/ok",
            "/unauthenticated",
            "/failed",
        ] {
            router
                .clone()
                .oneshot(Request::builder().uri(path).body(Body::empty()).unwrap())
                .await
                .unwrap();
        }
        let output = String::from_utf8(metrics.encode().unwrap()).unwrap();
        assert!(output.contains("route=\"/users/{id}\",status=\"403\"} 2"));
        assert!(output.contains("route=\"unmatched\",status=\"404\"} 1"));
        assert!(output.contains("route=\"/ok\",status=\"200\"} 1"));
        assert!(output.contains("route=\"/unauthenticated\",status=\"401\"} 1"));
        assert!(output.contains("route=\"/failed\",status=\"500\"} 1"));
        assert!(!output.contains("/users/123"));
        assert!(!output.contains("random-secret"));
        assert_eq!(metrics.in_flight.get(), 0);
    }

    #[neocrates::tokio::test]
    async fn streaming_body_is_not_buffered_or_awaited() {
        let metrics = Arc::new(AppMetrics::new().unwrap());
        let router = Router::new()
            .route(
                "/stream",
                get(|| async {
                    Body::from_stream(futures_util::stream::pending::<
                        Result<neocrates::axum::body::Bytes, std::io::Error>,
                    >())
                }),
            )
            .layer(middleware::from_fn_with_state(metrics.clone(), record));
        let response = tokio::time::timeout(
            std::time::Duration::from_secs(1),
            router.oneshot(
                Request::builder()
                    .uri("/stream")
                    .body(Body::empty())
                    .unwrap(),
            ),
        )
        .await
        .expect("metrics must not wait for the stream body")
        .unwrap();
        assert_eq!(response.status(), StatusCode::OK);
        assert_eq!(metrics.in_flight.get(), 0);
    }
}
