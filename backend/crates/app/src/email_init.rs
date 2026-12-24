use common::config::env_config::{EnvConfig, MailHeaders};
use neocrates::{anyhow::Result, email::email_service::EmailConfig, tokio::sync::watch};
use std::sync::Arc;

pub struct EmailInit;

impl EmailInit {
    pub fn init(cfg: Arc<EnvConfig>) -> Arc<EmailConfig> {
        Arc::new((&cfg.email).into())
    }

    pub fn on_change(
        sender: watch::Sender<Arc<EmailConfig>>,
    ) -> impl Fn(MailHeaders) -> Result<()> {
        move |headers| {
            sender.send_if_modified(|current| headers.apply(current));
            Ok(())
        }
    }
}
