#[cfg(test)]
mod tests;

use app::email_init::EmailInit;
use common::config::env_config::{DatabaseConfig, EnvConfig};
use meridian_client::Meridian;
use neocrates::anyhow::{Context, Result, anyhow, ensure};
use serde_json::{Value, json};
use std::{
    ffi::OsString,
    fs,
    path::Path,
    sync::{Arc, LazyLock},
};

pub(super) fn config() -> &'static Meridian<EnvConfig> {
    meridian_client::application!(EnvConfig, EnvConfig::validate)
}

const DATABASES: [&str; 2] = ["base-database", "pg-database"];

// The SDK projects snapshots before serde runs. Accept either representation here
// and always publish a single connection URL.
fn reader() -> &'static Meridian<EnvConfig> {
    static READER: LazyLock<Meridian<EnvConfig>> = LazyLock::new(|| {
        let mut fields = EnvConfig::meridian_fields();
        for group in DATABASES {
            let url_path = format!("{group}.url");
            for (path, rule) in &mut fields {
                if *path == url_path {
                    rule["optional"] = json!(true);
                }
            }
            for (key, mut rule) in DatabaseConfig::split_fields() {
                rule["optional"] = json!(true);
                fields.push((format!("{group}.{key}"), rule));
            }
        }
        Meridian::new(
            fields,
            EnvConfig::MERIDIAN_V1_HASH,
            env!("CARGO_PKG_VERSION"),
            |value| {
                let cfg: EnvConfig = meridian_client::application::decode(value)?;
                cfg.validate()?;
                Ok(cfg)
            },
        )
        .expect("invalid Meridian database configuration")
    });
    &READER
}

fn merge_databases(mut bundle: Value) -> Result<Value> {
    for group in DATABASES {
        let db: DatabaseConfig =
            meridian_client::application::decode(bundle["sets"][group].take())?;
        bundle["sets"][group] = json!({"url":db.url,"max_size":db.max_size});
        bundle["schema"][group] = config().schema.schema()[group].clone();
    }
    Ok(bundle)
}

// Opt in only these fields. New secrets remain write-only by default.
fn allow_secret_view(schema: &mut Value) -> Result<()> {
    let fields: &[(&str, &[&str])] = &[
        ("access", &["auth-clients"]),
        (
            "aws-cos",
            &[
                "aliyun_accesskey_id",
                "aliyun_accesskey_secret",
                "aliyun_role_arn",
                "minio_accesskey_id",
                "minio_accesskey_secret",
                "rustfs_accesskey_id",
                "rustfs_accesskey_secret",
            ],
        ),
        ("email", &["smtp_username", "smtp_password"]),
        (
            "oauth-providers",
            &[
                "github_client_id",
                "github_client_secret",
                "google_client_id",
                "google_client_secret",
                "wechat_app_id",
                "wechat_app_secret",
            ],
        ),
        (
            "sms",
            &[
                "aliyun_access_key_id",
                "aliyun_access_key_secret",
                "tencent_app_id",
                "tencent_secret_id",
                "tencent_secret_key",
            ],
        ),
    ];
    for &(group, names) in fields {
        for &name in names {
            let field = &mut schema[group]["fields"][name];
            ensure!(
                field["access"] == "secret" && field["mode"] == "coordinated",
                "invalid secret field {group}.{name}"
            );
            if group == "access" {
                ensure!(
                    field["private"] == json!(["basic_tag", "basic_auth", "basic_refresh_token"]),
                    "unexpected private columns"
                );
            }
            field["revealable"] = json!(true);
        }
    }
    Ok(())
}

pub(super) async fn command(mut args: impl Iterator<Item = OsString>) -> Result<bool> {
    let Some(command) = args.next() else {
        return Ok(false);
    };
    let input = args.next().context("expected input file")?;
    let output = args.next().context("expected output file")?;
    ensure!(args.next().is_none(), "unexpected command arguments");
    let bundle = if command == "meridian-import" {
        let yaml: serde_yaml::Value =
            serde_yaml::from_slice(&fs::read(input)?).map_err(|_| anyhow!("invalid YAML"))?;
        reader().import(serde_json::to_value(yaml)?)?
    } else if command == "meridian-upgrade" {
        reader().upgrade(Path::new(&input)).await?
    } else {
        neocrates::anyhow::bail!("expected meridian-import or meridian-upgrade")
    };
    let mut bundle = merge_databases(bundle)?;
    allow_secret_view(&mut bundle["schema"])?;
    let mut options = fs::OpenOptions::new();
    #[cfg(unix)]
    std::os::unix::fs::OpenOptionsExt::mode(&mut options, 0o600);
    serde_json::to_writer(options.write(true).create_new(true).open(output)?, &bundle)?;
    Ok(true)
}

pub async fn start(path: &Path) -> Result<()> {
    let (cfg, watch) = reader().load(path).await?;
    neocrates::logger::init(cfg.log.clone());
    let (updates, live) = tokio::sync::watch::channel(Arc::new(cfg));
    app::start_with_live_config(live, move |sender| {
        let mail = EmailInit::on_change(sender);
        let (task, health) = watch.spawn_config(move |next| {
            mail((&next.email).into())?;
            updates.send_replace(Arc::new(next));
            Ok(())
        });
        Some(app::ConfigWatch {
            task,
            healthy: Box::new(move || health.snapshot().healthy),
        })
    })
    .await;
    Ok(())
}
