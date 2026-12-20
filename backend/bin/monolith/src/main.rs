mod meridian;
use common::config::env_config::EnvConfig;
use neocrates::{anyhow, helper::core::loader, logger, tokio};
use std::{
    env,
    path::{Path, PathBuf},
    sync::Arc,
};

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    if let Some(arg) = env::args_os().nth(1) {
        anyhow::ensure!(
            arg == "meridian-import" || arg == "meridian-upgrade",
            "expected meridian-import <yaml> <new-file>"
        );
        let mut args = env::args_os().skip(2);
        let input = PathBuf::from(args.next().ok_or_else(|| anyhow::anyhow!("input"))?);
        let doc = if arg == "meridian-upgrade" {
            meridian::upgrade(&input).await?
        } else {
            meridian::import(&input)?
        };
        let mut options = std::fs::OpenOptions::new();
        #[cfg(unix)]
        std::os::unix::fs::OpenOptionsExt::mode(&mut options, 0o600);
        let file = options
            .write(true)
            .create_new(true)
            .open(args.next().ok_or_else(|| anyhow::anyhow!("output"))?)?;
        serde_json::to_writer(file, &doc)?;
        return Ok(());
    }
    let bootstrap = env::var_os("STACKLOOM_CLIENT_BOOTSTRAP");
    if let Some(profile) = config_profile(
        env::var("STACKLOOM_CONFIG_SOURCE").as_deref(),
        bootstrap.as_deref().map(Path::new),
        Path::new(".meridian"),
    )? {
        return meridian::start(&profile).await;
    }
    let config = loader::load_config::<EnvConfig>().ok_or_else(|| {
        anyhow::anyhow!("Failed to load configuration: config.yml not found or invalid")
    })?;
    logger::init(config.log.clone());
    app::start_server(Arc::new(config)).await;
    Ok(())
}

fn config_profile(
    source: Result<&str, &env::VarError>,
    bootstrap: Option<&Path>,
    local: &Path,
) -> anyhow::Result<Option<PathBuf>> {
    match (source, bootstrap) {
        (Ok("meridian"), Some(path)) => Ok(Some(path.to_owned())),
        (Ok("file"), _) => Ok(None),
        (Err(env::VarError::NotPresent), None) => {
            // An incomplete local binding must never silently select another database.
            Ok(local.try_exists()?.then(|| local.join("local-1.json")))
        }
        _ => anyhow::bail!("Invalid StackLoom configuration source or bootstrap"),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn explicit_sources_override_local_binding_and_incomplete_bindings_fail_closed() {
        let unset = Err(&env::VarError::NotPresent);
        let dir = Path::new(".");
        let external = Path::new("/run/meridian/profile.json");
        assert_eq!(
            config_profile(unset, None, dir).unwrap(),
            Some(dir.join("local-1.json"))
        );
        let missing = env::temp_dir().join(format!("stackloom-unbound-{}", std::process::id()));
        assert_eq!(config_profile(unset, None, &missing).unwrap(), None);
        assert_eq!(config_profile(Ok("file"), None, dir).unwrap(), None);
        assert_eq!(
            config_profile(Ok("meridian"), Some(external), dir)
                .unwrap()
                .as_deref(),
            Some(external)
        );
        assert!(config_profile(Ok("meridian"), None, dir).is_err());
        assert!(config_profile(unset, Some(external), dir).is_err());
    }
}
