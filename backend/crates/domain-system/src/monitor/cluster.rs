use neocrates::{
    async_trait::async_trait,
    response::error::AppResult,
    serde::{Deserialize, Serialize},
};

use super::SystemSnapshot;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(crate = "neocrates::serde", rename_all = "snake_case")]
pub enum CollectionScope {
    Application,
    Host,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(crate = "neocrates::serde")]
pub struct NodeIdentity {
    pub node_id: String,
    pub instance_id: String,
    pub run_id: String,
    pub scope: CollectionScope,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(crate = "neocrates::serde")]
pub struct PoolSnapshot {
    pub size: u32,
    pub idle: u32,
    pub max: u32,
}

/// Serialized only for the private Redis transport; HTTP owns its projection.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(crate = "neocrates::serde")]
pub struct NodeSnapshot {
    pub schema_version: u8,
    pub identity: NodeIdentity,
    pub sample_age_ms: u64,
    pub snapshot: SystemSnapshot,
    pub redis_pool: Option<PoolSnapshot>,
}

#[derive(Debug, Clone)]
pub struct ClusterNode {
    pub id: String,
    pub identity: NodeIdentity,
    pub last_seen_ms: u64,
    pub online: bool,
    pub conflict: bool,
}

#[derive(Debug, Clone)]
pub struct ClusterQuery {
    pub selected_id: Option<String>,
    pub offset: usize,
    pub limit: usize,
}

pub struct ClusterMetrics {
    pub configured: bool,
    pub available: bool,
    pub environment: Option<String>,
    pub cluster: Option<String>,
    pub nodes: Vec<ClusterNode>,
    pub total: usize,
    pub online_count: usize,
    pub offline_count: usize,
    pub conflict_count: usize,
    pub capacity_reached: bool,
    pub selected: Option<ClusterNode>,
    pub sample: Option<NodeSnapshot>,
    pub sample_fresh: bool,
    pub observed_at_ms: u64,
}

#[async_trait]
pub trait ClusterMonitorService: Send + Sync {
    async fn read(&self, query: ClusterQuery) -> AppResult<ClusterMetrics>;
}
