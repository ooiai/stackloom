#[cfg(test)]
mod tests;

use common::config::env_config::EnvConfig;

pub(super) fn config() -> &'static meridian_client::Meridian<EnvConfig> {
    meridian_client::application!(EnvConfig, EnvConfig::validate)
}
