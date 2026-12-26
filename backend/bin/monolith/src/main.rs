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
    let (cfg, watch) = if let Some(path) = &profile {
        let (cfg, watch) = meridian::config()
            .load(path)
            .await
            .context("Meridian startup failed to connect or load initial configuration")?;
        (cfg, Some(watch))
    } else {
        let cfg = loader::load_config::<EnvConfig>()
            .context("Meridian connection skipped (file mode): config.yml not found or invalid")?;
        (cfg, None)
    };
    logger::init(cfg.log.clone());
    if let Some(path) = profile {
        meridian::log_binding(&path);
    } else {
        tracing::info!("Meridian connection skipped (file mode)");
    }
    Ok((cfg, watch))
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
