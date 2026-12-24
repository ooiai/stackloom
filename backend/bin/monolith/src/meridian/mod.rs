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
    let (updates, live) = tokio::sync::watch::channel(Arc::new(cfg));
    app::start_with_live_config(live, move |sender| {
        let mail = EmailInit::on_change(sender);
        let (task, health) = watch.spawn_config(move |next| {
            mail((&next.email).into())?;
            updates.send_replace(Arc::new(next));
            Ok(())
        });
        Some(app::ConfigWatch {
            task,
            healthy: Box::new(move || health.snapshot().healthy),
        })
    })
    .await;
    Ok(())
}
