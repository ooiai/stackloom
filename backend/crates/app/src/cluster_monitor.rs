use std::{sync::Arc, time::Duration};

use common::{config::cluster_monitor::ClusterMonitorConfig, core::constants::MONITOR_REPORT_SECS};
use domain_system::{
    MonitorService,
    monitor::cluster::{CollectionScope, NodeIdentity, NodeSnapshot, PoolSnapshot},
};
use infra_system::monitor::{SystemMetricsCollector, cluster::RedisClusterMonitor};
use neocrates::{
    rediscache::RedisPool,
    tokio::{self, task::JoinHandle},
    tracing,
};

pub enum SampleSource {
    Application {
        monitor: Arc<dyn MonitorService>,
        redis: Arc<RedisPool>,
    },
    Host(SystemMetricsCollector),
}

pub struct ReportTask(JoinHandle<()>);
impl Drop for ReportTask {
    fn drop(&mut self) {
        self.0.abort();
    }
}

/// Best-effort telemetry: no offline queue, business SQL, or foreground request work.
pub fn start(
    config: ClusterMonitorConfig,
    store: Arc<RedisClusterMonitor>,
    source: SampleSource,
) -> ReportTask {
    ReportTask(tokio::spawn(async move {
        let jitter = neocrates::rand::random::<u16>() as u64 % 1_000;
        tokio::time::sleep(Duration::from_millis(jitter)).await;
        let mut delay = MONITOR_REPORT_SECS;
        loop {
            let sample = match &source {
                SampleSource::Application { monitor, redis } => {
                    let pool = redis.get_pool_status();
                    monitor.get_metrics().await.ok().map(|snapshot| {
                        (
                            snapshot,
                            CollectionScope::Application,
                            Some(PoolSnapshot {
                                size: pool.connections,
                                idle: pool.idle_connections,
                                max: pool.max_size,
                            }),
                        )
                    })
                }
                SampleSource::Host(collector) => {
                    Some((collector.get_snapshot().await, CollectionScope::Host, None))
                }
            };
            if let Some((snapshot, scope, redis_pool)) = sample {
                // A not-yet-sampled collector must not publish a healthy zero snapshot.
                if let Some(at) = snapshot.sampled_at {
                    let sample = NodeSnapshot {
                        schema_version: 1,
                        identity: NodeIdentity {
                            node_id: config.node_id.clone(),
                            instance_id: config.instance_id.clone(),
                            run_id: snapshot.source_id.clone(),
                            scope,
                        },
                        sample_age_ms: at.elapsed().as_millis().min(u64::MAX as u128) as u64,
                        snapshot,
                        redis_pool,
                    };
                    if store.publish(&sample).await.is_err() {
                        tracing::warn!(
                            "Cluster monitor report unavailable; retrying with bounded backoff"
                        );
                        delay = (delay * 2).min(30);
                    } else {
                        delay = MONITOR_REPORT_SECS;
                    }
                }
            }
            tokio::time::sleep(Duration::from_secs(delay)).await;
        }
    }))
}
