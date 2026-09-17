use common::config::cluster_monitor::ClusterMonitorConfig;
use infra_system::monitor::{SystemMetricsCollector, cluster::RedisClusterMonitor};
use neocrates::{
    anyhow::{self, bail},
    helper::core::loader,
    logger,
    rediscache::{RedisConfig, RedisPool},
    serde::Deserialize,
    tokio,
};
use std::{
    path::Path,
    sync::Arc,
    time::{Duration, Instant},
};

/// Separate native host process. No business config, SQL pools, migrations or workers.
#[derive(Deserialize)]
struct AgentConfig {
    prefix: String,
    redis_url: String,
    cluster_monitor: ClusterMonitorConfig,
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    let args: Vec<String> = std::env::args().collect();
    if args.len() != 2 {
        bail!("Usage: monitor-agent /path/to/agent.yml");
    }
    // Do not label ordinary container-visible data as native host data.
    if Path::new("/.dockerenv").exists()
        || Path::new("/run/.containerenv").exists()
        || std::env::var_os("container").is_some()
    {
        bail!("Host monitor-agent must run natively on the host, outside a container");
    }
    let config: AgentConfig = loader::load_named_config(Path::new(&args[1]))
        .ok_or_else(|| anyhow::anyhow!("Invalid monitor-agent configuration"))?;
    if !config.cluster_monitor.validate() || config.prefix.is_empty() {
        bail!("Invalid monitor-agent identifiers");
    }
    logger::init(logger::LogConfig::default());
    let redis = Arc::new(
        RedisPool::new(RedisConfig {
            url: config.redis_url,
            max_size: 1,
            min_idle: Some(1),
            connection_timeout: Duration::from_secs(2),
            idle_timeout: None,
            max_lifetime: None,
        })
        .await
        .map_err(|_| anyhow::anyhow!("Monitor-agent Redis connection unavailable"))?,
    );
    let store = Arc::new(RedisClusterMonitor::new(
        redis,
        &config.prefix,
        Some(config.cluster_monitor.clone()),
    ));
    let (collector, task) = SystemMetricsCollector::new(Arc::new(Instant::now()));
    let _reporter = app::cluster_monitor::start(
        config.cluster_monitor,
        store,
        app::cluster_monitor::SampleSource::Host(collector),
    );
    #[cfg(unix)]
    {
        let mut terminate =
            tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())?;
        tokio::select! { result = tokio::signal::ctrl_c() => result?, _ = terminate.recv() => {} }
    }
    #[cfg(not(unix))]
    tokio::signal::ctrl_c().await?;
    task.abort();
    Ok(())
}
