use common::config::observability::{MonitoringEndpoint, ObservabilityConfig};
use domain_system::observability::{
    MonitoringStatus, ObservabilityService, ServiceStatus, TargetStatus,
};
use neocrates::{async_trait::async_trait, tokio::sync::Mutex};
use reqwest::{Client, Url};
use std::{
    sync::Arc,
    time::{Duration, Instant},
};

/// Shared, single-flight cache. All paths and upstreams are server-owned.
pub struct MonitoringClient {
    client: Client,
    config: ObservabilityConfig,
    cache: Mutex<Option<(Instant, MonitoringStatus)>>,
}

impl MonitoringClient {
    pub fn new(config: ObservabilityConfig) -> Result<Arc<Self>, String> {
        for endpoint in [&config.grafana, &config.prometheus].into_iter().flatten() {
            validate_url(&endpoint.internal_url)?;
            validate_url(&endpoint.public_url)?;
        }
        let client = Client::builder()
            .timeout(Duration::from_secs(3))
            .connect_timeout(Duration::from_secs(2))
            .redirect(reqwest::redirect::Policy::none())
            .build()
            .map_err(|_| "Unable to initialize monitoring client".to_owned())?;
        Ok(Arc::new(Self {
            client,
            config,
            cache: Mutex::new(None),
        }))
    }

    async fn json(&self, endpoint: &MonitoringEndpoint, path: &str) -> Option<serde_json::Value> {
        let base = format!("{}/", endpoint.internal_url.trim_end_matches('/'));
        let url = Url::parse(&base).ok()?.join(path).ok()?;
        let mut response = self
            .client
            .get(url)
            .send()
            .await
            .ok()?
            .error_for_status()
            .ok()?;
        const MAX_BYTES: usize = 1024 * 1024;
        if response
            .content_length()
            .is_some_and(|n| n > MAX_BYTES as u64)
        {
            return None;
        }
        let mut body = Vec::new();
        while let Some(chunk) = response.chunk().await.ok()? {
            if body.len() + chunk.len() > MAX_BYTES {
                return None;
            }
            body.extend_from_slice(&chunk);
        }
        serde_json::from_slice(&body).ok()
    }

    async fn health(&self, endpoint: &Option<MonitoringEndpoint>, grafana: bool) -> ServiceStatus {
        let Some(endpoint) = endpoint else {
            return ServiceStatus {
                configured: false,
                healthy: false,
                public_url: None,
            };
        };
        let data = self
            .json(
                endpoint,
                if grafana {
                    "api/health"
                } else {
                    "api/v1/status/buildinfo"
                },
            )
            .await;
        let healthy = data.is_some_and(|data| {
            if grafana {
                data["database"] == "ok"
            } else {
                data["status"] == "success"
            }
        });
        ServiceStatus {
            configured: true,
            healthy,
            public_url: Some(endpoint.public_url.clone()),
        }
    }
}

fn validate_url(value: &str) -> Result<(), String> {
    let url = Url::parse(value).map_err(|_| "Invalid observability URL".to_owned())?;
    if !matches!(url.scheme(), "http" | "https")
        || url.host_str().is_none()
        || !url.username().is_empty()
        || url.password().is_some()
        || url.query().is_some()
        || url.fragment().is_some()
    {
        return Err(
            "Observability URLs require HTTP(S), without credentials, query or fragment".into(),
        );
    }
    Ok(())
}

#[async_trait]
impl ObservabilityService for MonitoringClient {
    async fn status(&self) -> MonitoringStatus {
        let mut cache = self.cache.lock().await;
        if let Some((at, value)) = &*cache {
            if at.elapsed() < Duration::from_secs(15) {
                return value.clone();
            }
        }
        let (grafana, prometheus, targets_response) = neocrates::tokio::join!(
            self.health(&self.config.grafana, true),
            self.health(&self.config.prometheus, false),
            async {
                match &self.config.prometheus {
                    Some(endpoint) => self.json(endpoint, "api/v1/targets?state=active").await,
                    None => None,
                }
            }
        );
        let targets_data = targets_response
            .as_ref()
            .filter(|v| v["status"] == "success")
            .and_then(|v| v["data"]["activeTargets"].as_array());
        let targets = targets_data
            .into_iter()
            .flatten()
            .take(200)
            .map(|v| TargetStatus {
                job: v["labels"]["job"]
                    .as_str()
                    .unwrap_or_default()
                    .chars()
                    .take(200)
                    .collect(),
                instance: v["labels"]["instance"]
                    .as_str()
                    .unwrap_or_default()
                    .chars()
                    .take(200)
                    .collect(),
                health: v["health"].as_str().unwrap_or("unknown").to_owned(),
                last_scrape: v["lastScrape"].as_str().unwrap_or_default().to_owned(),
            })
            .collect();
        // Never forward scrape URLs, raw upstream errors, credentials or config.
        let status = MonitoringStatus {
            grafana,
            prometheus,
            targets,
            targets_available: targets_data.is_some(),
        };
        *cache = Some((Instant::now(), status.clone()));
        status
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn unsafe_monitoring_urls_are_rejected() {
        for value in [
            "file:///etc/passwd",
            "javascript:alert(1)",
            "https://user:secret@host/",
            "https://host/?token=secret",
            "https://host/#secret",
        ] {
            assert!(validate_url(value).is_err());
        }
        assert!(validate_url("http://grafana:3000/grafana/").is_ok());
    }
}
