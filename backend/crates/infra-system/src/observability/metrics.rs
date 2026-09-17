use domain_system::SystemSnapshot;
use prometheus::{
    Encoder, Gauge, HistogramOpts, HistogramVec, IntCounterVec, IntGauge, Opts, Registry,
    TextEncoder,
};
use std::collections::BTreeMap;

/// One registry per application instance; no default/global registration.
pub struct AppMetrics {
    registry: Registry,
    requests: IntCounterVec,
    duration: HistogramVec,
    pub in_flight: IntGauge,
    snapshot: BTreeMap<&'static str, Gauge>,
    jobs: IntCounterVec,
    job_duration: HistogramVec,
}

impl AppMetrics {
    pub fn new() -> Result<Self, prometheus::Error> {
        let registry = Registry::new();
        let requests = IntCounterVec::new(
            Opts::new(
                "stackloom_http_requests_total",
                "Responses by route template and HTTP status",
            ),
            &["method", "route", "status"],
        )?;
        // Response-header latency, not complete SSE/WebSocket body lifetime.
        let duration = HistogramVec::new(
            HistogramOpts::new(
                "stackloom_http_request_duration_seconds",
                "Time until response headers are available",
            )
            .buckets(vec![
                0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1.0, 2.5, 5.0, 10.0,
            ]),
            &["method", "route"],
        )?;
        let in_flight = IntGauge::new(
            "stackloom_http_requests_in_flight",
            "Requests waiting for response headers",
        )?;
        let mut snapshot = BTreeMap::new();
        for name in [
            "process_memory_bytes",
            "process_cpu_percent",
            "uptime_seconds",
            "db_pool_size",
            "db_pool_idle",
            "db_pool_max",
            "redis_pool_size",
            "redis_pool_idle",
            "redis_pool_max",
            "snapshot_timestamp_seconds",
        ] {
            let gauge = Gauge::new(
                format!("stackloom_{name}"),
                format!("Latest runtime {name}"),
            )?;
            registry.register(Box::new(gauge.clone()))?;
            snapshot.insert(name, gauge);
        }
        let jobs = IntCounterVec::new(
            Opts::new("stackloom_jobs_total", "Completed job attempts"),
            &["task", "result"],
        )?;
        let job_duration = HistogramVec::new(
            HistogramOpts::new("stackloom_job_duration_seconds", "Job attempt duration"),
            &["task"],
        )?;
        registry.register(Box::new(requests.clone()))?;
        registry.register(Box::new(duration.clone()))?;
        registry.register(Box::new(in_flight.clone()))?;
        registry.register(Box::new(jobs.clone()))?;
        registry.register(Box::new(job_duration.clone()))?;
        Ok(Self {
            registry,
            requests,
            duration,
            in_flight,
            snapshot,
            jobs,
            job_duration,
        })
    }

    pub fn observe_request(&self, method: &str, route: &str, status: u16, seconds: f64) {
        self.requests
            .with_label_values(&[method, route, &status.to_string()])
            .inc();
        self.duration
            .with_label_values(&[method, route])
            .observe(seconds);
    }

    pub fn observe_job(&self, job: &'static str, success: bool, seconds: f64) {
        self.jobs
            .with_label_values(&[job, if success { "success" } else { "failure" }])
            .inc();
        self.job_duration.with_label_values(&[job]).observe(seconds);
    }

    pub fn update_snapshot(
        &self,
        s: &SystemSnapshot,
        db_pool_max: f64,
        redis_connections: f64,
        redis_idle: f64,
        redis_max: f64,
    ) {
        for (field, value) in [
            ("process_memory_bytes", s.process_memory_bytes as f64),
            ("process_cpu_percent", s.process_cpu_percent as f64),
            ("uptime_seconds", s.uptime_secs as f64),
            ("db_pool_size", s.db_pool_size as f64),
            ("db_pool_idle", s.db_pool_idle as f64),
            ("db_pool_max", db_pool_max),
            ("redis_pool_size", redis_connections),
            ("redis_pool_idle", redis_idle),
            ("redis_pool_max", redis_max),
            (
                "snapshot_timestamp_seconds",
                std::time::SystemTime::now()
                    .duration_since(std::time::UNIX_EPOCH)
                    .unwrap_or_default()
                    .as_secs_f64(),
            ),
        ] {
            self.snapshot[field].set(value);
        }
    }

    pub fn encode(&self) -> Result<Vec<u8>, prometheus::Error> {
        let mut bytes = Vec::new();
        TextEncoder::new().encode(&self.registry.gather(), &mut bytes)?;
        Ok(bytes)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn registries_are_independent_and_export_counters_histograms() {
        let metrics = AppMetrics::new().unwrap();
        metrics.observe_request("GET", "/users/{id}", 403, 0.02);
        metrics.observe_job("notification", false, 0.1);
        let text = String::from_utf8(metrics.encode().unwrap()).unwrap();
        assert!(text.contains(
            "stackloom_http_requests_total{method=\"GET\",route=\"/users/{id}\",status=\"403\"} 1"
        ));
        assert!(text.contains("stackloom_http_request_duration_seconds_bucket"));
        assert!(text.contains("result=\"failure\""));
        assert!(
            !String::from_utf8(AppMetrics::new().unwrap().encode().unwrap())
                .unwrap()
                .contains("/users/{id}")
        );
    }
}
