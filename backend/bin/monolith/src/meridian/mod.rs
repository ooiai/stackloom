#[cfg(test)]
mod tests;

use app::email_init::EmailInit;
use common::config::env_config::EnvConfig;
use meridian_client::Meridian;
use neocrates::anyhow::Result;
use std::{path::Path, sync::Arc};

pub(super) fn config() -> &'static Meridian<EnvConfig> {
    meridian_client::application!(EnvConfig, EnvConfig::validate)
}

pub async fn start(path: &Path) -> Result<()> {
    let (cfg, watch) = config().load(path).await?;
    neocrates::logger::init(cfg.log.clone());
    app::start_with_config_watch(Arc::new(cfg), move |sender| {
        let (task, health) = watch.spawn_section("email", EmailInit::on_change(sender));
        Some(app::ConfigWatch {
            task,
            healthy: Box::new(move || health.snapshot().healthy),
        })
    })
    .await;
    Ok(())
}
