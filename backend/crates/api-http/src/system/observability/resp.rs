use domain_system::observability::{MonitoringStatus, ServiceStatus};
use serde::Serialize;

#[derive(Serialize)]
pub struct ServiceResp {
    configured: bool,
    healthy: bool,
    public_url: Option<String>,
}
impl From<ServiceStatus> for ServiceResp {
    fn from(s: ServiceStatus) -> Self {
        Self {
            configured: s.configured,
            healthy: s.healthy,
            public_url: s.public_url,
        }
    }
}
#[derive(Serialize)]
pub struct TargetResp {
    job: String,
    instance: String,
    health: String,
    last_scrape: String,
}
#[derive(Serialize)]
pub struct StatusResp {
    grafana: ServiceResp,
    prometheus: ServiceResp,
    targets: Vec<TargetResp>,
    targets_available: bool,
}
impl From<MonitoringStatus> for StatusResp {
    fn from(s: MonitoringStatus) -> Self {
        Self {
            grafana: s.grafana.into(),
            prometheus: s.prometheus.into(),
            targets_available: s.targets_available,
            targets: s
                .targets
                .into_iter()
                .map(|t| TargetResp {
                    job: t.job,
                    instance: t.instance,
                    health: t.health,
                    last_scrape: t.last_scrape,
                })
                .collect(),
        }
    }
}
