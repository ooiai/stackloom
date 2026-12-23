use meridian_config_client_derive::MeridianConfig;
use neocrates::serde::Deserialize;

/// Optional, independent of Prometheus. Identifiers belong to deployment config.
#[derive(Debug, Clone, Deserialize, MeridianConfig)]
pub struct ClusterMonitorConfig {
    #[meridian(
        restart, nullable, format = "identifier",
        requires = ["cluster", "environment", "node_id", "instance_id"]
    )]
    pub environment: String,
    #[meridian(
        restart, nullable, format = "identifier",
        requires = ["cluster", "environment", "node_id", "instance_id"]
    )]
    pub cluster: String,
    #[meridian(
        restart, nullable, format = "identifier",
        requires = ["cluster", "environment", "node_id", "instance_id"]
    )]
    pub node_id: String,
    #[meridian(
        restart, instance_id, nullable, format = "identifier",
        requires = ["cluster", "environment", "node_id", "instance_id"]
    )]
    pub instance_id: String,
}

impl ClusterMonitorConfig {
    pub fn validate(&self) -> bool {
        [
            &self.environment,
            &self.cluster,
            &self.node_id,
            &self.instance_id,
        ]
        .into_iter()
        .all(|id| valid_identifier(id))
    }
}

pub fn valid_identifier(value: &str) -> bool {
    !value.is_empty()
        && value.len() <= 64
        && value
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || b"-_.".contains(&c))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cluster_identifiers_cannot_escape_the_redis_namespace() {
        for id in ["", "a:b", "a{b}", "*", "../node/1", "node 1"] {
            assert!(!valid_identifier(id));
        }
        assert!(!valid_identifier(&"x".repeat(65)));
        assert!(valid_identifier("prod-node_1.eu"));
    }
}
