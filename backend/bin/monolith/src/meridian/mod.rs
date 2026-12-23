mod legacy;
mod managed;
mod validation;

use common::config::env_config::EnvConfig;
pub use legacy::{import, upgrade};
use meridian_client::{Apply, Bootstrap, Enrollment, MeridianClient};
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

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct SharedProfile {
    enrollment: Enrollment,
    #[serde(default)]
    overrides: Option<Value>,
}

// The enrollment profile pins the deployment, scope and application protocol.
// Bind the resource anchor from the first authenticated snapshot across restarts.
fn pin_anchor(dir: &Path, anchor: &str) -> Result<()> {
    ensure!(
        anchor.len() == 64 && anchor.bytes().all(|b| b.is_ascii_hexdigit()),
        "invalid resource anchor"
    );
    let path = dir.join("binding");
    if !path.try_exists()? {
        let temp = dir.join("binding.tmp");
        std::fs::write(&temp, anchor)?;
        std::fs::rename(temp, &path)?;
    }
    ensure!(
        std::fs::read_to_string(path)? == anchor,
        "deployment target mismatch"
    );
    Ok(())
}

async fn connect(path: &Path) -> Result<(Profile, MeridianClient, meridian_client::Snapshot)> {
    let build = env!("CARGO_PKG_VERSION").to_owned();
    let doc: Value = serde_json::from_slice(&std::fs::read(path)?)
        .map_err(|_| anyhow::anyhow!("invalid profile"))?;
    if doc.get("enrollment").is_none() {
        let p: Profile =
            serde_json::from_value(doc).map_err(|_| anyhow::anyhow!("invalid profile"))?;
        let mut client = MeridianClient::new(p.client.clone(), build)?.with_automatic_rotation();
        let first = client.start().await?;
        return Ok((p, client, first));
    }
    let shared: SharedProfile =
        serde_json::from_value(doc).map_err(|_| anyhow::anyhow!("invalid enrollment profile"))?;
    ensure!(
        shared.enrollment.contract.version == "2",
        "automatic enrollment requires v2"
    );
    let dir = shared.enrollment.state_dir.clone();
    let mut client = MeridianClient::enroll(shared.enrollment, build).await?;
    let first = client.start().await?;
    let anchor = first.sets["binding"]["anchor"]
        .as_str()
        .context("missing resource anchor")?;
    pin_anchor(&dir, anchor)?;
    let mut overrides = shared.overrides.unwrap_or_else(|| json!({}));
    ensure!(
        overrides.is_object()
            && (overrides.get("cluster_monitor").is_none()
                || overrides["cluster_monitor"].is_object()),
        "invalid overrides"
    );
    overrides["cluster_monitor"]["instance_id"] = json!(client.bootstrap().instance);
    let p = Profile {
        client: client.bootstrap().clone(),
        deployment: json!({}),
        resources_sha256: anchor.to_owned(),
        overrides: Some(overrides),
    };
    Ok((p, client, first))
}

pub async fn start(path: &Path) -> Result<()> {
    let (p, client, first) = connect(path).await?;
    let (cfg, initial) = configuration(&p, &first)?;
    let cfg = Arc::new(cfg);
    neocrates::logger::init(cfg.log.clone());
    app::start_with_config_watch(cfg, move |mail| {
        let health = client.health();
        let task = tokio::spawn(client.watch(move |next| {
            apply_snapshot(&p, &first.contract, &initial, next, &mail).unwrap_or(Apply::Invalid)
        }));
        Some(app::ConfigWatch {
            task,
            healthy: Box::new(move || health.snapshot().healthy),
        })
    })
    .await;
    Ok(())
}

// A pending restart blocks the entire release, including otherwise hot fields.
fn apply_snapshot(
    profile: &Profile,
    contract: &meridian_client::Contract,
    initial: &Value,
    next: &meridian_client::Snapshot,
    mail: &Sender<Arc<EmailConfig>>,
) -> Result<Apply> {
    let (name, prefix) = if &next.contract == contract
        && contract.version == "2"
        && managed::mail_only(initial, &next.sets)
    {
        (
            managed::mail_header(&next.sets, "from_name")?,
            managed::mail_header(&next.sets, "subject_prefix")?,
        )
    } else {
        let (config, known) = configuration(profile, next)?;
        if &next.contract != contract || known != *initial {
            return Ok(Apply::Restart);
        }
        (config.email.from_name, config.email.subject_prefix)
    };
    update_mail(mail, name, prefix);
    Ok(Apply::Active)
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
    fn registered_instance_pins_first_anchor_across_restarts() {
        let dir = std::env::temp_dir().join(format!("stackloom-pin-{}", std::process::id()));
        std::fs::create_dir(&dir).unwrap();
        let anchor = "a".repeat(64);
        assert!(pin_anchor(&dir, "").is_err());
        pin_anchor(&dir, &anchor).unwrap();
        pin_anchor(&dir, &anchor).unwrap();
        assert!(pin_anchor(&dir, &"b".repeat(64)).is_err());
        std::fs::remove_file(dir.join("binding")).unwrap();
        std::fs::remove_dir(dir).unwrap();
    }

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
