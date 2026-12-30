//! Bounded process-scan reproduction without application services or credentials.
//! Run with `cargo run -p infra-system --example process_scan_probe -- all` or `current`.

use std::time::Duration;

use neocrates::tokio;
use sysinfo::{ProcessRefreshKind, ProcessesToUpdate, System, get_current_pid};

fn main() {
    let mode = std::env::args().nth(1).expect("expected all or current");
    assert!(matches!(mode.as_str(), "all" | "current"));
    let runtime = tokio::runtime::Runtime::new().expect("runtime initialization failed");
    runtime.block_on(async move {
        tokio::spawn(sample_processes(mode))
            .await
            .expect("sampling task failed");
    });
}

async fn sample_processes(mode: String) {
    let pid = get_current_pid().expect("current process ID unavailable");
    let mut system = System::new().expect("system metrics");
    for sample in 1..=60 {
        if mode == "all" {
            system.refresh_all();
        } else {
            system.refresh_cpu_all();
            system.refresh_memory();
            system.refresh_processes_specifics(
                ProcessesToUpdate::Some(&[pid]),
                true,
                ProcessRefreshKind::nothing().with_cpu().with_memory(),
            );
        }
        let process = system
            .process(pid)
            .expect("current process was not sampled");
        assert!(process.memory() > 0);
        assert!(process.cpu_usage().is_finite());
        if sample % 10 == 0 {
            println!(
                "mode={mode} samples={sample} tracked_processes={}",
                system.processes().len()
            );
        }
        tokio::time::sleep(Duration::from_millis(250)).await;
    }
}
