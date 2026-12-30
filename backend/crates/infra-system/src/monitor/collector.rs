use std::sync::Arc;
use std::time::Duration;

use domain_system::SystemSnapshot;
use neocrates::tokio;
use sysinfo::{
    Components, Disks, Networks, Pid, ProcessRefreshKind, ProcessesToUpdate, System,
    get_current_pid,
};

/// SystemMetricsCollector manages background collection of system metrics
///
/// This collector runs a background task that periodically samples system metrics
/// using the sysinfo library. By maintaining a continuous System instance and
/// refreshing it at regular intervals, we ensure accurate CPU usage readings
/// (sysinfo requires multiple refresh cycles to compute accurate percentages).
#[derive(Clone)]
pub struct SystemMetricsCollector {
    latest_snapshot: Arc<tokio::sync::RwLock<SystemSnapshot>>,
}

impl SystemMetricsCollector {
    /// Create a new SystemMetricsCollector and spawn the background task
    ///
    /// # Returns
    /// A tuple of (SystemMetricsCollector, JoinHandle for the background task)
    /// The JoinHandle can be stored to ensure the task runs for the lifetime of the app
    pub fn new(start_time: Arc<std::time::Instant>) -> (Self, tokio::task::JoinHandle<()>) {
        let source_id = neocrates::uuid::Uuid::new_v4().to_string();
        let latest_snapshot = Arc::new(tokio::sync::RwLock::new(SystemSnapshot {
            source_id: source_id.clone(),
            sampled_at_ms: 0,
            sampled_at: None,
            cpu_usage: 0.0,
            cpu_count: 0,
            cpu_usage_cores: 0.0,
            per_core_usage: vec![],
            cpu_temp_celsius: None,
            cpu_power_watts: None,
            cpu_freq_mhz: vec![],
            memory_used: 0,
            memory_total: 0,
            swap_used: 0,
            swap_total: 0,
            disk_used: 0,
            disk_total: 0,
            net_rx_bytes: 0,
            net_tx_bytes: 0,
            uptime_secs: 0,
            process_memory_bytes: 0,
            process_virtual_memory_bytes: 0,
            process_cpu_percent: 0.0,
            db_pool_size: 0,
            db_pool_idle: 0,
            load_avg_1: 0.0,
            load_avg_5: 0.0,
            load_avg_15: 0.0,
            disk_read_speed: 0,
            disk_write_speed: 0,
            net_rx_speed: 0,
            net_tx_speed: 0,
            hostname: String::new(),
            os_name: String::new(),
            os_version: String::new(),
            kernel_version: String::new(),
        }));

        let snapshot_clone = latest_snapshot.clone();
        let start_time_clone = start_time.clone();

        let handle = tokio::spawn(async move {
            // Initial setup: create System instance and do first refresh
            let process_id = get_current_pid().ok();
            let mut sys = match System::new() {
                Ok(system) => system,
                Err(err) => {
                    neocrates::tracing::error!(error = %err, "failed to initialize system metrics");
                    return;
                }
            };
            refresh_system_metrics(&mut sys, process_id);

            // Wait a bit to ensure the first refresh is complete and initial data is collected
            tokio::time::sleep(Duration::from_millis(100)).await;

            // Static system info — collected once, stable for lifetime of the process
            let hostname = System::host_name().unwrap_or_default();
            let os_name = System::name().unwrap_or_default();
            let os_version = System::os_version().unwrap_or_default();
            let kernel_version = System::kernel_version().unwrap_or_default();

            // Previous cumulative values used to compute per-second deltas
            let mut prev_net_rx: u64 = 0;
            let mut prev_net_tx: u64 = 0;
            let mut prev_disk_read: u64 = 0;
            let mut prev_disk_write: u64 = 0;

            // RAPL CPU package energy counter state (Intel only; None on unsupported/no-permission)
            const RAPL_ENERGY_PATH: &str =
                "/sys/class/powercap/intel-rapl:0/energy_uj";
            const RAPL_MAX_RANGE_PATH: &str =
                "/sys/class/powercap/intel-rapl:0/max_energy_range_uj";
            let rapl_max_range: u64 = std::fs::read_to_string(RAPL_MAX_RANGE_PATH)
                .ok()
                .and_then(|s| s.trim().parse().ok())
                .unwrap_or(u64::MAX);
            let mut prev_cpu_energy_uj: Option<u64> = None;

            // Main loop: refresh at regular intervals
            let mut interval = tokio::time::interval(Duration::from_secs(1));

            loop {
                interval.tick().await;

                // Refresh system info - by this point, CPU data will be accurate
                refresh_system_metrics(&mut sys, process_id);

                let uptime_secs = start_time_clone.elapsed().as_secs();

                // Collect disk info
                let disks = Disks::new_with_refreshed_list();
                let disks = disks.as_deref().unwrap_or_default();
                let (disk_used, disk_total, disk_total_read, disk_total_write) =
                    disks
                        .iter()
                        .fold((0u64, 0u64, 0u64, 0u64), |(used, total, dr, dw), d| {
                            let d_total = d.total_space();
                            let d_avail = d.available_space();
                            let d_used = d_total.saturating_sub(d_avail);
                            let usage = d.usage();
                            (
                                used + d_used,
                                total + d_total,
                                dr + usage.total_read_bytes,
                                dw + usage.total_written_bytes,
                            )
                        });

                // Per-second disk I/O speed deltas
                let disk_read_speed = disk_total_read.saturating_sub(prev_disk_read);
                let disk_write_speed = disk_total_write.saturating_sub(prev_disk_write);
                prev_disk_read = disk_total_read;
                prev_disk_write = disk_total_write;

                // Collect network info
                let networks = Networks::new_with_refreshed_list();
                let networks = networks.iter().flatten();
                let (net_rx_bytes, net_tx_bytes) =
                    networks.fold((0u64, 0u64), |(rx, tx), (_, data)| {
                        (rx + data.total_received(), tx + data.total_transmitted())
                    });

                // Per-second speed deltas
                let net_rx_speed = net_rx_bytes.saturating_sub(prev_net_rx);
                let net_tx_speed = net_tx_bytes.saturating_sub(prev_net_tx);
                prev_net_rx = net_rx_bytes;
                prev_net_tx = net_tx_bytes;

                // Collect process info
                let (process_memory_bytes, process_virtual_memory_bytes, process_cpu_percent) =
                    process_id
                        .and_then(|pid| sys.process(pid))
                        .map(|p| (p.memory(), p.virtual_memory(), p.cpu_usage()))
                        .unwrap_or((0, 0, 0.0));

                // Collect CPU core info
                let cpus = sys.cpus();
                let cpu_count = cpus.len() as u32;
                let per_core_usage = cpus.iter().map(|cpu| cpu.usage()).collect();
                let cpu_usage = sys.global_cpu_usage();
                let cpu_usage_cores = if cpu_count > 0 {
                    (cpu_usage * cpu_count as f32) / 100.0
                } else {
                    0.0
                };

                // Collect CPU frequency (in MHz)
                let cpu_freq_mhz = cpus.iter().map(|cpu| cpu.frequency()).collect();

                // Attempt to collect CPU temperature (if available)
                let cpu_temp_celsius = {
                    let components = Components::new_with_refreshed_list();
                    components
                        .iter()
                        .flatten()
                        .find(|c| c.label().to_lowercase().contains("package"))
                        .and_then(|c| c.temperature())
                };

                // Attempt to read Intel RAPL CPU package power (Linux only).
                // Returns None if RAPL is unavailable or permission is denied.
                // delta_µJ / 1_000_000 = watts for a ~1 s sample interval.
                let cpu_power_watts: Option<f32> = std::fs::read_to_string(RAPL_ENERGY_PATH)
                    .ok()
                    .and_then(|s| s.trim().parse::<u64>().ok())
                    .and_then(|current_uj| {
                        let watts = prev_cpu_energy_uj.map(|prev| {
                            let delta = if current_uj >= prev {
                                current_uj - prev
                            } else {
                                rapl_max_range.saturating_sub(prev).saturating_add(current_uj)
                            };
                            delta as f32 / 1_000_000.0
                        });
                        prev_cpu_energy_uj = Some(current_uj);
                        watts
                    });

                // Swap memory
                let swap_used = sys.used_swap();
                let swap_total = sys.total_swap();

                // Load average
                let load = System::load_average().unwrap_or_default();

                let snapshot = SystemSnapshot {
                    source_id: source_id.clone(),
                    sampled_at_ms: std::time::SystemTime::now()
                        .duration_since(std::time::UNIX_EPOCH)
                        .unwrap_or_default()
                        .as_millis() as u64,
                    sampled_at: Some(std::time::Instant::now()),
                    cpu_usage,
                    cpu_count,
                    cpu_usage_cores,
                    per_core_usage,
                    cpu_temp_celsius,
                    cpu_power_watts,
                    cpu_freq_mhz,
                    memory_used: sys.used_memory(),
                    memory_total: sys.total_memory(),
                    swap_used,
                    swap_total,
                    disk_used,
                    disk_total,
                    net_rx_bytes,
                    net_tx_bytes,
                    uptime_secs,
                    process_memory_bytes,
                    process_virtual_memory_bytes,
                    process_cpu_percent,
                    db_pool_size: 0, // Will be updated by the service layer
                    db_pool_idle: 0, // Will be updated by the service layer
                    load_avg_1: load.one,
                    load_avg_5: load.five,
                    load_avg_15: load.fifteen,
                    disk_read_speed,
                    disk_write_speed,
                    net_rx_speed,
                    net_tx_speed,
                    hostname: hostname.clone(),
                    os_name: os_name.clone(),
                    os_version: os_version.clone(),
                    kernel_version: kernel_version.clone(),
                };

                *snapshot_clone.write().await = snapshot;
            }
        });

        (Self { latest_snapshot }, handle)
    }

    /// Get the latest system snapshot without blocking
    ///
    /// # Returns
    /// A cloned copy of the latest SystemSnapshot
    pub async fn get_snapshot(&self) -> SystemSnapshot {
        self.latest_snapshot.read().await.clone()
    }
}

fn refresh_system_metrics(system: &mut System, process_id: Option<Pid>) {
    system.refresh_cpu_all();
    system.refresh_memory();
    if let Some(pid) = process_id {
        // The snapshot consumes only this process's CPU and memory metrics.
        system.refresh_processes_specifics(
            ProcessesToUpdate::Some(&[pid]),
            true,
            ProcessRefreshKind::nothing().with_cpu().with_memory(),
        );
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    #[cfg(target_os = "linux")]
    fn test_refresh_system_metrics_tracks_only_current_process() {
        let pid = get_current_pid().expect("current process ID");
        let mut system = System::new().expect("system metrics");
        for _ in 0..2 {
            refresh_system_metrics(&mut system, Some(pid));
            assert_eq!(system.processes().len(), 1);
            let process = system.process(pid).expect("current process metrics");
            assert!(process.memory() > 0);
            assert!(process.cpu_usage().is_finite());
            assert!(system.total_memory() > 0);
            assert!(!system.cpus().is_empty());
        }
    }

    #[test]
    #[cfg(target_os = "linux")]
    fn test_refresh_system_metrics_without_pid_does_not_scan_process_details() {
        let mut system = System::new().expect("system metrics");
        refresh_system_metrics(&mut system, None);
        assert!(system.processes().is_empty());
        assert!(system.total_memory() > 0);
        assert!(!system.cpus().is_empty());
    }

    #[tokio::test]
    #[cfg(target_os = "linux")]
    async fn test_collector_publishes_system_and_process_metrics() {
        let (collector, handle) = SystemMetricsCollector::new(Arc::new(std::time::Instant::now()));
        let result = tokio::time::timeout(Duration::from_secs(5), async {
            loop {
                let snapshot = collector.get_snapshot().await;
                if snapshot.cpu_count > 0 {
                    return snapshot;
                }
                tokio::time::sleep(Duration::from_millis(20)).await;
            }
        })
        .await;
        handle.abort();
        let snapshot = result.expect("collector did not publish a snapshot");
        assert!(snapshot.memory_total > 0);
        assert!(snapshot.process_memory_bytes > 0);
        assert!(snapshot.process_cpu_percent.is_finite());
        assert_eq!(snapshot.per_core_usage.len(), snapshot.cpu_count as usize);
        assert_eq!(snapshot.cpu_freq_mhz.len(), snapshot.cpu_count as usize);
    }

    #[tokio::test]
    async fn test_collector_initialization() {
        let start_time = Arc::new(std::time::Instant::now());
        let (collector, _handle) = SystemMetricsCollector::new(start_time);

        let snapshot = collector.get_snapshot().await;
        // First snapshot should be all zeros (hasn't been updated yet)
        assert_eq!(snapshot.cpu_usage, 0.0);

        // Wait for the collector to update
        tokio::time::sleep(Duration::from_millis(200)).await;

        let _snapshot2 = collector.get_snapshot().await;
        // After the initial delay and first real refresh, values should be available
        // (though they might still be low on idle systems)
        assert!(true); // Just verify no panic
    }
}
