#[cfg(test)]
mod tests;

use common::config::env_config::{EnvConfig, MailHeaders};
use meridian_client::Meridian;
use neocrates::{anyhow::Result, email::email_service::EmailConfig};
use std::{path::Path, sync::Arc};
use tokio::sync::watch::Sender;

pub(super) fn config() -> &'static Meridian<EnvConfig> {
    meridian_client::application!(EnvConfig, EnvConfig::validate)
}

pub async fn start(path: &Path) -> Result<()> {
    let (cfg, watch) = config().load(path).await?;
    neocrates::logger::init(cfg.log.clone());
    app::start_with_config_watch(Arc::new(cfg), move |mail| {
        let (task, health) = watch.spawn_section("email", move |headers| {
            update_mail(&mail, headers);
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

fn update_mail(mail: &Sender<Arc<EmailConfig>>, headers: MailHeaders) {
    mail.send_if_modified(|current| headers.apply(current));
}
