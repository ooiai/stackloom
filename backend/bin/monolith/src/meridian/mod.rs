mod legacy;
#[cfg(test)]
mod tests;

use common::config::env_config::{EnvConfig, MailHeaders};
pub use legacy::{import, upgrade};
use meridian_client::config::ConfigSchema;
use neocrates::{anyhow::Result, email::email_service::EmailConfig};
use std::{
    path::Path,
    sync::{Arc, LazyLock},
};
use tokio::sync::watch::Sender;

static CONFIG: LazyLock<ConfigSchema> = LazyLock::new(|| {
    ConfigSchema::managed(EnvConfig::meridian_fields()).expect("invalid StackLoom field mapping")
});

pub async fn start(path: &Path) -> Result<()> {
    let (cfg, watch) = CONFIG
        .load(
            path,
            env!("CARGO_PKG_VERSION"),
            EnvConfig::from_meridian,
            Some(legacy::configuration),
        )
        .await?;
    neocrates::logger::init(cfg.log.clone());
    app::start_with_config_watch(Arc::new(cfg), move |mail| {
        let health = watch.health();
        let task = tokio::spawn(watch.on_change(move |hot| {
            update_mail(&mail, serde_json::from_value(hot["email"].clone())?);
            Ok(())
        }));
        Some(app::ConfigWatch {
            task,
            healthy: Box::new(move || health.snapshot().healthy),
        })
    })
    .await;
    Ok(())
}

fn update_mail(
    mail: &Sender<Arc<EmailConfig>>,
    MailHeaders {
        from_name,
        subject_prefix,
    }: MailHeaders,
) {
    mail.send_if_modified(|current| {
        if current.from_name == from_name && current.subject_prefix == subject_prefix {
            return false;
        }
        let email = Arc::make_mut(current);
        email.from_name = from_name;
        email.subject_prefix = subject_prefix;
        true
    });
}
