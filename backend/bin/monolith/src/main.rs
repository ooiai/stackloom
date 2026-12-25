mod meridian;
use common::config::env_config::EnvConfig;
use meridian_client::managed::{Profile, Watch};
use neocrates::{
    anyhow::{Context, Result},
    helper::core::loader,
    logger, tokio, tracing,
};
use std::{env, process::ExitCode};

#[tokio::main]
async fn main() -> Result<ExitCode> {
    if meridian::config().command(env::args_os().skip(1)).await? {
        return Ok(ExitCode::SUCCESS);
    }
    let (config, watch) = match load_config().await {
        Ok(loaded) => loaded,
        Err(error) => {
            logger::init(Default::default());
            if !tracing::enabled!(tracing::Level::ERROR) {
                return Err(error);
            }
            tracing::error!("{error:#}");
            return Ok(ExitCode::FAILURE);
        }
    };
    logger::init(config.log.clone());
    if watch.is_some() {
        tracing::info!("Connected to Meridian and validated initial configuration");
    } else {
        tracing::info!("Meridian connection skipped (file mode)");
    }
    app::start(config, watch).await;
    Ok(ExitCode::SUCCESS)
}

async fn load_config() -> Result<(EnvConfig, Option<Watch<EnvConfig>>)> {
    let profile = Profile::discover(
        env::var_os("STACKLOOM_CONFIG_SOURCE"),
        env::var_os("STACKLOOM_CLIENT_BOOTSTRAP"),
        ".meridian/local-1.json",
    )
    .context("Meridian startup failed to select configuration source")?;
    if let Some(profile) = profile {
        let (cfg, watch) = meridian::config()
            .load(&profile)
            .await
            .context("Meridian startup failed to connect or load initial configuration")?;
        Ok((cfg, Some(watch)))
    } else {
        let cfg = loader::load_config::<EnvConfig>()
            .context("Meridian connection skipped (file mode): config.yml not found or invalid")?;
        Ok((cfg, None))
    }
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
