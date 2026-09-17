use neocrates::serde::Deserialize;
use std::net::SocketAddr;

/// Disabled by default. Runtime addresses are server-owned,
/// never supplied by a browser or a tenant role editor.
#[derive(Debug, Clone, Default, Deserialize)]
#[serde(default)]
pub struct ObservabilityConfig {
    pub metrics_bind: Option<SocketAddr>,
    pub grafana: Option<MonitoringEndpoint>,
    pub prometheus: Option<MonitoringEndpoint>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct MonitoringEndpoint {
    pub internal_url: String,
    pub public_url: String,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn monitoring_is_opt_in() {
        let config: ObservabilityConfig = serde_yaml::from_str("{}").unwrap();
        assert!(config.metrics_bind.is_none());
        assert!(config.grafana.is_none());
        assert!(config.prometheus.is_none());
    }

    #[test]
    fn runtime_addresses_remain_configurable() {
        let config: ObservabilityConfig = serde_yaml::from_str(
            "metrics_bind: 127.0.0.1:9464\ngrafana:\n  internal_url: http://grafana:3000/\n  public_url: https://grafana.example/\nprometheus:\n  internal_url: http://prometheus:9090/\n  public_url: https://prometheus.example/",
        ).unwrap();
        assert_eq!(
            config.metrics_bind.unwrap(),
            "127.0.0.1:9464".parse::<SocketAddr>().unwrap()
        );
        let grafana = config.grafana.unwrap();
        assert_eq!(grafana.internal_url, "http://grafana:3000/");
        assert_eq!(grafana.public_url, "https://grafana.example/");
        let prometheus = config.prometheus.unwrap();
        assert_eq!(prometheus.internal_url, "http://prometheus:9090/");
        assert_eq!(prometheus.public_url, "https://prometheus.example/");
    }

    #[test]
    fn legacy_operator_field_is_ignored() {
        let config: ObservabilityConfig = serde_yaml::from_str("operator_user_ids: [42]").unwrap();
        assert!(config.metrics_bind.is_none());
        assert!(config.grafana.is_none());
        assert!(config.prometheus.is_none());
    }
}
