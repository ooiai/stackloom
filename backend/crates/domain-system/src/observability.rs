use neocrates::async_trait::async_trait;

#[derive(Debug, Clone)]
pub struct MonitoringStatus {
    pub grafana: ServiceStatus,
    pub prometheus: ServiceStatus,
    pub targets: Vec<TargetStatus>,
    pub targets_available: bool,
}

#[derive(Debug, Clone)]
pub struct ServiceStatus {
    pub configured: bool,
    pub healthy: bool,
    pub public_url: Option<String>,
}

#[derive(Debug, Clone)]
pub struct TargetStatus {
    pub job: String,
    pub instance: String,
    pub health: String,
    pub last_scrape: String,
}

#[async_trait]
pub trait ObservabilityService: Send + Sync {
    async fn status(&self) -> MonitoringStatus;
}
