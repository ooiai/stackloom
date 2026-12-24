use common::config::env_config::EnvConfig;
use neocrates::email::email_service::EmailConfig as NeocratesEmailConfig;
use std::sync::Arc;

pub struct EmailInit;

impl EmailInit {
    pub fn init(cfg: Arc<EnvConfig>) -> Arc<NeocratesEmailConfig> {
        Arc::new((&cfg.email).into())
    }
}
