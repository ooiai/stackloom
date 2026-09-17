use common::core::constants::MONITOR_PAGE_SIZE;
use domain_system::monitor::cluster::ClusterQuery;
use serde::Deserialize;

#[derive(Deserialize)]
// The session middleware also injects authenticated context into JSON bodies.
#[serde(default)]
pub struct ClusterMetricsReq {
    pub selected_id: Option<String>,
    pub offset: usize,
    pub limit: usize,
}

impl Default for ClusterMetricsReq {
    fn default() -> Self {
        Self {
            selected_id: None,
            offset: 0,
            limit: MONITOR_PAGE_SIZE,
        }
    }
}

impl From<ClusterMetricsReq> for ClusterQuery {
    fn from(req: ClusterMetricsReq) -> Self {
        Self {
            selected_id: req.selected_id,
            offset: req.offset,
            limit: req.limit,
        }
    }
}
