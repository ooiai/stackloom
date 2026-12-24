mod meridian;
use common::config::env_config::EnvConfig;
use meridian_client::managed::Profile;
use neocrates::{anyhow, helper::core::loader, logger, tokio};
use std::env;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    let meridian = meridian::config();
    if meridian.command(env::args_os().skip(1)).await? {
        return Ok(());
    }
    let (config, watch) = if let Some(profile) = Profile::discover(
        env::var_os("STACKLOOM_CONFIG_SOURCE"),
        env::var_os("STACKLOOM_CLIENT_BOOTSTRAP"),
        ".meridian/local-1.json",
    )? {
        let (cfg, watch) = meridian.load(&profile).await?;
        (cfg, Some(watch))
    } else {
        let cfg = loader::load_config::<EnvConfig>().ok_or_else(|| {
            anyhow::anyhow!("Failed to load configuration: config.yml not found or invalid")
        })?;
        (cfg, None)
    };
    logger::init(config.log.clone());
    app::start(config, watch).await;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;

    #[test]
    fn explicit_sources_override_local_binding_and_incomplete_bindings_fail_closed() {
        let local = ".meridian/local-1.json";
        let path = "/run/custom.json";
        assert_eq!(
            Profile::discover(Some("file".into()), None, local).unwrap(),
            None
        );
        assert_eq!(
            Profile::discover(Some("meridian".into()), Some(path.into()), local).unwrap(),
            Some(PathBuf::from(path))
        );
        assert!(Profile::discover(Some("meridian".into()), None, local).is_err());
        assert!(Profile::discover(None, Some(path.into()), local).is_err());
    }
}
