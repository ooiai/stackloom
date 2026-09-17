use neocrates::serde::Deserialize;
use std::net::SocketAddr;

/// Disabled by default. Addresses and operator identities are server-owned,
/// never supplied by a browser or a tenant role editor.
#[derive(Debug, Clone, Default, Deserialize)]
#[serde(default)]
pub struct ObservabilityConfig {
    pub metrics_bind: Option<SocketAddr>,
    pub operator_user_ids: Vec<i64>,
    pub grafana: Option<MonitoringEndpoint>,
    pub prometheus: Option<MonitoringEndpoint>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct MonitoringEndpoint {
    pub internal_url: String,
    pub public_url: String,
}

impl ObservabilityConfig {
    pub fn allows(&self, uid: i64) -> bool {
        uid > 0 && self.operator_user_ids.contains(&uid)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn monitoring_is_opt_in_and_operator_access_fails_closed() {
        let mut config: ObservabilityConfig = serde_yaml::from_str("{}").unwrap();
        assert!(config.metrics_bind.is_none());
        assert!(!config.allows(1));
        config.operator_user_ids = vec![0, 42];
        assert!(!config.allows(0));
        assert!(!config.allows(1));
        assert!(config.allows(42));
    }
}
