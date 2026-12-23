mod legacy;
mod managed;
mod validation;

use common::config::env_config::EnvConfig;
pub use legacy::{import, upgrade};
use meridian_client::{Apply, Bootstrap, MeridianClient};
use neocrates::anyhow::{self, Context, Result, ensure};
use neocrates::email::email_service::EmailConfig;
use serde::Deserialize;
use serde_json::{Value, json};
use std::{path::Path, sync::Arc};
use tokio::sync::watch::Sender;
use validation::{decode, validate_header};

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Profile {
    client: Bootstrap,
    deployment: Value,
    resources_sha256: String,
    #[serde(default)]
    overrides: Option<Value>,
}

const HOT: [&str; 2] = ["from_name", "subject_prefix"];
fn load(path: &Path) -> Result<Profile> {
    serde_json::from_slice(&std::fs::read(path)?).map_err(|_| anyhow::anyhow!("invalid profile"))
}

fn configuration(p: &Profile, snapshot: &meridian_client::Snapshot) -> Result<(EnvConfig, Value)> {
    let (raw, sets) = match snapshot.contract.version.as_str() {
        "1" => legacy::configuration(p, snapshot)?,
        "2" => {
            let sets = managed::known_fields(&snapshot.sets)?;
            ensure!(
                sets["binding"]["anchor"].as_str() == Some(&p.resources_sha256),
                "deployment target mismatch"
            );
            let raw = managed::assemble(
                &sets,
                p.overrides.as_ref().context("missing instance overrides")?,
            )?;
            (raw, sets)
        }
        _ => anyhow::bail!("unsupported contract"),
    };
    Ok((decode(raw)?, managed::restart_fields(sets)))
}

pub async fn start(path: &Path) -> Result<()> {
    let p = load(path)?;
    let mut client = MeridianClient::new(p.client.clone(), env!("CARGO_PKG_VERSION").into())?
        .with_automatic_rotation();
    let first = client.start().await?;
    let (cfg, initial) = configuration(&p, &first)?;
    let cfg = Arc::new(cfg);
    neocrates::logger::init(cfg.log.clone());
    app::start_with_config_watch(cfg, move |mail| {
        let health = client.health();
        let task = tokio::spawn(client.watch(move |next| {
            if next.contract == first.contract
                && next.contract.version == "2"
                && managed::mail_only(&initial, &next.sets)
            {
                let (Ok(name), Ok(prefix)) = (
                    managed::mail_header(&next.sets, "from_name"),
                    managed::mail_header(&next.sets, "subject_prefix"),
                ) else {
                    return Apply::Invalid;
                };
                update_mail(&mail, name, prefix);
                return Apply::Active;
            }
            let Ok((config, known)) = configuration(&p, next) else {
                return Apply::Invalid;
            };
            if next.contract != first.contract || known != initial {
                return Apply::Restart;
            }
            update_mail(&mail, config.email.from_name, config.email.subject_prefix);
            Apply::Active
        }));
        Some(app::ConfigWatch {
            task,
            healthy: Box::new(move || health.snapshot().healthy),
        })
    })
    .await;
    Ok(())
}

// Compare with the active snapshot, since a rollback can restore the startup values.
fn update_mail(
    mail: &Sender<Arc<EmailConfig>>,
    from_name: Option<String>,
    subject_prefix: Option<String>,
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

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn mail_watch_tracks_applied_fields_and_preserves_in_flight_sends() {
        let original = Arc::new(EmailConfig {
            debug: true,
            smtp_host: "localhost".into(),
            smtp_port: 587,
            smtp_username: None,
            smtp_password: None,
            from_email: "demo@example.test".into(),
            from_name: Some("A".into()),
            subject_prefix: None,
        });
        let (tx, mut rx) = tokio::sync::watch::channel(original.clone());
        let apply = |name: &str, prefix: Option<&str>| {
            update_mail(&tx, Some(name.into()), prefix.map(str::to_owned));
        };
        apply("A", None);
        assert!(!rx.has_changed().unwrap());
        assert!(Arc::ptr_eq(&original, &rx.borrow()));

        apply("B", None);
        assert!(rx.has_changed().unwrap());
        let sent = rx.borrow_and_update().clone();
        assert_eq!(sent.from_name.as_deref(), Some("B"));
        assert_eq!(original.from_name.as_deref(), Some("A"));
        apply("B", None);
        assert!(!rx.has_changed().unwrap());

        apply("B", Some("New"));
        assert_eq!(
            rx.borrow_and_update().subject_prefix.as_deref(),
            Some("New")
        );
        assert!(sent.subject_prefix.is_none());
        apply("A", None);
        assert!(rx.has_changed().unwrap());
        let restored = rx.borrow();
        assert_eq!(restored.from_name, original.from_name);
        assert_eq!(restored.subject_prefix, original.subject_prefix);
    }
}
