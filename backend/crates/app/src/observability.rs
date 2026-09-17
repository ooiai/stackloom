use domain_system::MonitorService;
use infra_system::observability::metrics::AppMetrics;
use neocrates::{
    axum::{
        Router,
        extract::State,
        http::{StatusCode, header},
        routing::get,
    },
    rediscache::RedisPool,
    tokio::{self, net::TcpListener, task::JoinHandle},
    tracing,
};
use std::{sync::Arc, time::Duration};

/// Tasks live exactly as long as the main server future, including cancellation.
pub struct MetricsTasks(Vec<JoinHandle<()>>);
impl Drop for MetricsTasks {
    fn drop(&mut self) {
        for task in &self.0 {
            task.abort();
        }
    }
}

pub async fn start(
    bind: std::net::SocketAddr,
    metrics: Arc<AppMetrics>,
    monitor: Arc<dyn MonitorService>,
    redis: Arc<RedisPool>,
    db_pool_max: u16,
) -> std::io::Result<MetricsTasks> {
    let listener = TcpListener::bind(bind).await?;
    let router = Router::new()
        .route("/metrics", get(export))
        .with_state(metrics.clone());
    let server = tokio::spawn(async move {
        if let Err(error) = neocrates::axum::serve(listener, router).await {
            tracing::error!(%error, "metrics listener exited");
        }
    });
    let collector = tokio::spawn(async move {
        let mut interval = tokio::time::interval(Duration::from_secs(5));
        interval.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
        loop {
            interval.tick().await;
            // get_metrics only reads the shared sysinfo snapshot and SQLx pool counters.
            match monitor.get_metrics().await {
                Ok(snapshot) => {
                    let status = redis.get_pool_status();
                    metrics.update_snapshot(
                        &snapshot,
                        db_pool_max as f64,
                        status.connections as f64,
                        status.idle_connections as f64,
                        status.max_size as f64,
                    );
                }
                Err(error) => tracing::warn!(%error, "runtime metrics sample failed"),
            }
        }
    });
    Ok(MetricsTasks(vec![server, collector]))
}

async fn export(
    State(metrics): State<Arc<AppMetrics>>,
) -> Result<([(header::HeaderName, &'static str); 1], Vec<u8>), StatusCode> {
    metrics
        .encode()
        .map(|bytes| {
            (
                [(
                    header::CONTENT_TYPE,
                    "text/plain; version=0.0.4; charset=utf-8",
                )],
                bytes,
            )
        })
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)
}
