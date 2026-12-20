mod managed;
use common::config::env_config::EnvConfig;
use meridian_client::{Apply, Bootstrap, MeridianClient};
use neocrates::anyhow::{self, Context, Result, ensure};
use serde::Deserialize;
use serde_json::{Value, json};
use sha2::{Digest, Sha256};
use std::{path::Path, sync::Arc};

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
const SMS_RESTART: [&str; 2] = ["sms_sign", "sms_template"];
fn sms_fields(sms: &Value) -> Option<[&'static str; 2]> {
    match sms["provider"].as_str()? {
        "aliyun" => Some(["aliyun_sign_name", "aliyun_template_code"]),
        "tencent" => Some(["tencent_sign_name", "tencent_template_id"]),
        _ => None,
    }
}
fn transfer(source: &mut Value, names: &[&str]) -> Value {
    let mut out = json!({});
    for key in names {
        if let Some(v) = source.as_object_mut().and_then(|m| m.remove(*key)) {
            out[*key] = v
        }
    }
    out
}

fn split(mut cfg: Value) -> Result<(Value, Value)> {
    let mut deployment = transfer(&mut cfg, &["rust-log", "cluster_monitor", "observability"]);
    deployment["server"] = transfer(&mut cfg["server"], &["host", "port"]);
    for key in ["pg-database", "base-database"] {
        deployment[key] = transfer(&mut cfg[key], &["max_size"]);
    }
    deployment["apalis"] = transfer(&mut cfg["apalis"], &["concurrency"]);
    let connections = transfer(
        &mut cfg,
        &["server", "pg-database", "base-database", "redis", "apalis"],
    );
    let mut messaging = transfer(&mut cfg, &["email", "sms"]);
    let hot = transfer(&mut messaging["email"], &HOT);
    for key in HOT {
        messaging[key] = hot[key].clone();
    }
    if let Some(fields) = sms_fields(&messaging["sms"]) {
        let restart = transfer(&mut messaging["sms"], &fields);
        for (path, key) in SMS_RESTART.into_iter().zip(fields) {
            ensure!(
                restart[key]
                    .as_str()
                    .is_some_and(|value| !value.trim().is_empty()),
                "missing active SMS configuration"
            );
            messaging[path] = restart[key].clone();
        }
    }
    let identity = transfer(
        &mut cfg,
        &[
            "auth",
            "auth-clients",
            "ignore-urls",
            "pms-ignore-urls",
            "captcha-slider",
            "oauth-providers",
        ],
    );
    let storage = transfer(&mut cfg, &["aws-cos"]);
    ensure!(
        cfg.as_object().is_some_and(|v| v.is_empty()),
        "unknown configuration path"
    );
    Ok((
        json!({"connections":connections,"identity":identity,"messaging":messaging,"storage":storage}),
        deployment,
    ))
}

fn resources(sets: &Value) -> String {
    let targets = json!([
        sets["connections"],
        sets["storage"],
        sets["identity"],
        sets["messaging"]["sms"],
        sets["messaging"]["email"]
    ]);
    format!(
        "{:x}",
        Sha256::digest(serde_json::to_vec(&targets).unwrap())
    )
}

fn assemble(sets: &Value, deployment: &Value) -> Result<Value> {
    let mut out = json!({});
    for group in ["connections", "identity", "messaging", "storage"] {
        for (key, v) in sets[group].as_object().context("missing group")? {
            if group == "messaging"
                && (HOT.contains(&key.as_str()) || SMS_RESTART.contains(&key.as_str()))
            {
                continue;
            }
            ensure!(out.get(key).is_none(), "duplicate field");
            out[key] = v.clone();
        }
    }
    for k in HOT {
        let value = &sets["messaging"][k];
        ensure!(
            value.is_null()
                || value.as_str().is_some_and(|v| v.len() <= 128
                    && !v.chars().any(char::is_control)
                    && !v.contains(['<', '>'])),
            "invalid mail header"
        );
        out["email"][k] = value.clone();
    }
    if let Some(fields) = sms_fields(&out["sms"]) {
        for (path, key) in SMS_RESTART.into_iter().zip(fields) {
            ensure!(out["sms"].get(key).is_none(), "duplicate SMS field");
            out["sms"][key] = sets["messaging"][path].clone();
        }
    }
    for (k, v) in deployment.as_object().context("deployment")? {
        if let Some(parent) = out.get_mut(k) {
            for (name, child) in v.as_object().context("deployment field")? {
                ensure!(parent.get(name).is_none(), "duplicate deployment field");
                parent[name] = child.clone();
            }
        } else {
            out[k] = v.clone();
        }
    }
    let (actual, local) = split(out.clone())?;
    ensure!(&actual == sets && &local == deployment, "field ownership");
    Ok(out)
}
// Keep file-mode deserialization backward compatible. Reject ignored fields in managed snapshots.
fn check_fields(value: &Value, allowed: &str) -> Result<()> {
    if let Some(obj) = value.as_object() {
        ensure!(
            obj.keys()
                .all(|k| allowed.split_ascii_whitespace().any(|f| f == k)),
            "unknown nested configuration field"
        );
    }
    Ok(())
}
fn decode(v: Value) -> Result<EnvConfig> {
    check_fields(&v["server"], "prefix debug host port")?;
    check_fields(&v["pg-database"], "url max_size")?;
    check_fields(&v["base-database"], "url max_size")?;
    check_fields(&v["redis"], "url")?;
    check_fields(&v["apalis"], "url concurrency")?;
    check_fields(
        &v["aws-cos"],
        "cos_type aliyun_accesskey_id aliyun_accesskey_secret aliyun_role_arn aliyun_expiration aliyun_role_session_name aliyun_endpoint aliyun_region_id aliyun_bucket aliyun_base_url rustfs_accesskey_id rustfs_accesskey_secret rustfs_endpoint rustfs_region_id rustfs_bucket rustfs_expiration rustfs_base_url minio_accesskey_id minio_accesskey_secret minio_endpoint minio_region_id minio_bucket minio_expiration minio_base_url",
    )?;
    check_fields(
        &v["sms"],
        "debug provider aliyun_access_key_id aliyun_access_key_secret aliyun_sign_name aliyun_template_code tencent_secret_id tencent_secret_key tencent_app_id tencent_region tencent_sign_name tencent_template_id",
    )?;
    check_fields(
        &v["email"],
        "debug smtp_host smtp_port smtp_username smtp_password from_email from_name subject_prefix",
    )?;
    check_fields(
        &v["oauth-providers"],
        "google_client_id google_client_secret google_redirect_uri github_client_id github_client_secret github_redirect_uri wechat_app_id wechat_app_secret wechat_redirect_uri frontend_callback_url",
    )?;
    check_fields(&v["auth"], "enabled expires_at refresh_expires_at")?;
    check_fields(&v["captcha-slider"], "enabled provider")?;
    check_fields(
        &v["cluster_monitor"],
        "environment cluster node_id instance_id",
    )?;
    check_fields(&v["observability"], "metrics_bind grafana prometheus")?;
    check_fields(
        &v["rust-log"],
        "level target thread-ids line-number file pretty sql-log",
    )?;
    for name in ["prometheus", "grafana"] {
        check_fields(&v["observability"][name], "public_url internal_url")?;
    }
    for client in v["auth-clients"].as_array().context("auth clients")? {
        check_fields(
            client,
            "client_id scope basic_tag basic_auth basic_refresh_token allowed_origins",
        )?;
    }
    let cfg: EnvConfig =
        serde_json::from_value(v).map_err(|_| anyhow::anyhow!("invalid EnvConfig"))?;
    let clients = cfg.auth_clients.clients();
    let mut ids = std::collections::HashSet::new();
    ensure!(
        !clients.is_empty()
            && clients
                .iter()
                .all(|c| !c.client_id.is_empty() && ids.insert(&c.client_id)),
        "invalid auth client identity"
    );
    let sms = &cfg.sms;
    let required = match sms.provider.as_str() {
        "aliyun" => [
            &sms.aliyun_access_key_id,
            &sms.aliyun_access_key_secret,
            &sms.aliyun_sign_name,
            &sms.aliyun_template_code,
        ]
        .as_slice()
        .iter()
        .all(|v| v.is_some()),
        "tencent" => [
            &sms.tencent_secret_id,
            &sms.tencent_secret_key,
            &sms.tencent_app_id,
            &sms.tencent_sign_name,
            &sms.tencent_template_id,
        ]
        .iter()
        .all(|v| v.is_some()),
        _ => false,
    };
    ensure!(
        required
            && cfg.base_database.max_size > 0
            && cfg.apalis.concurrency > 0
            && !cfg.server.prefix.is_empty(),
        "invalid service configuration"
    );
    ensure!(
        cfg.cluster_monitor.as_ref().is_none_or(|m| m.validate()),
        "invalid cluster identifiers"
    );
    Ok(cfg)
}

pub fn import(path: &Path) -> Result<Value> {
    let yaml: serde_yaml::Value = serde_yaml::from_slice(&std::fs::read(path)?)
        .map_err(|_| anyhow::anyhow!("invalid YAML"))?;
    let mut input = serde_json::to_value(yaml)?;
    for key in HOT {
        if input["email"].get(key).is_none() {
            input["email"][key] = Value::Null;
        }
    }
    let (sets, deployment) = split(input.clone())?;
    let output = assemble(&sets, &deployment)?;
    ensure!(output == input, "roundtrip");
    decode(output)?;
    managed::bundle(input, deployment, resources(&sets))
}
fn load(path: &Path) -> Result<Profile> {
    serde_json::from_slice(&std::fs::read(path)?).map_err(|_| anyhow::anyhow!("invalid profile"))
}

// Upgrade only the authenticated, currently active snapshot. An old YAML backup
// must never supersede a change made after initial import.
pub async fn upgrade(path: &Path) -> Result<Value> {
    let p = load(path)?;
    let mut client = MeridianClient::new(p.client, env!("CARGO_PKG_VERSION").into())?;
    let snap = client.start().await?;
    ensure!(
        snap.contract.version == "1" && resources(&snap.sets) == p.resources_sha256,
        "deployment target mismatch"
    );
    let input = assemble(&snap.sets, &p.deployment)?;
    let mut doc = managed::bundle(input, p.deployment, p.resources_sha256)?;
    doc["base"] = json!(snap.release_id);
    Ok(doc)
}

fn configuration(p: &Profile, snapshot: &meridian_client::Snapshot) -> Result<EnvConfig> {
    let sets = &snapshot.sets;
    let raw = match snapshot.contract.version.as_str() {
        "1" => {
            ensure!(
                p.resources_sha256 == resources(sets),
                "deployment target mismatch"
            );
            assemble(sets, &p.deployment)?
        }
        "2" => {
            ensure!(
                sets["binding"]["anchor"].as_str() == Some(&p.resources_sha256),
                "deployment target mismatch"
            );
            managed::assemble(
                sets,
                p.overrides.as_ref().context("missing instance overrides")?,
            )?
        }
        _ => anyhow::bail!("unsupported contract"),
    };
    decode(raw)
}

pub async fn start(path: &Path) -> Result<()> {
    let p = load(path)?;
    let mut client = MeridianClient::new(p.client.clone(), env!("CARGO_PKG_VERSION").into())?;
    let first = client.start().await?;
    let cfg = Arc::new(configuration(&p, &first)?);
    neocrates::logger::init(cfg.log.clone());
    app::start_with_config(cfg, move |mail| {
        tokio::spawn(client.watch(move |next| {
            let Ok(config) = configuration(&p, next) else {
                return Apply::Invalid;
            };
            if next.contract != first.contract || managed::restart_required(&first.sets, &next.sets)
            {
                return Apply::Restart;
            }
            mail.send_replace(app::email_init::EmailInit::init(Arc::new(config)));
            Apply::Active
        }));
    })
    .await;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn restart_fields_follow_selected_provider() {
        let raw = json!({"server":{},"apalis":{},"pg-database":{},"base-database":{},"email":{"from_name":null,"subject_prefix":null},"sms":{"provider":"aliyun","aliyun_sign_name":"app","aliyun_template_code":"sms","tencent_sign_name":"inactive"}});
        let (mut sets, deployment) = split(raw.clone()).unwrap();
        assert_eq!(assemble(&sets, &deployment).unwrap(), raw);
        assert_eq!(sets["messaging"]["sms_sign"], "app");
        let pinned = resources(&sets);
        sets["messaging"]["sms_sign"] = json!("update");
        assert_eq!(resources(&sets), pinned);
        assert_eq!(
            assemble(&sets, &deployment).unwrap()["sms"]["aliyun_sign_name"],
            "update"
        );
        sets["messaging"]["subject_prefix"] = json!("bad\r\nheader");
        assert!(assemble(&sets, &deployment).is_err());
    }
    #[test]
    fn ownership_and_hot_update() {
        let mut raw = json!({"server":{"host":"localhost","prefix":"stackloom","port":1},"apalis":{"url":"cache","concurrency":1},"pg-database":{"url":"pg","max_size":1},"base-database":{"url":"base","max_size":3},"email":{"debug":true,"from_name":"A","subject_prefix":null}});
        let (mut sets, mut local) = split(raw.clone()).unwrap();
        assert_eq!(assemble(&sets, &local).unwrap(), raw);
        assert_eq!(sets["connections"]["server"]["prefix"], "stackloom");
        let pinned = resources(&sets);
        sets["messaging"]["from_name"] = json!("B");
        assert_eq!(resources(&sets), pinned);
        raw["email"]["from_name"] = json!("B");
        assert_eq!(assemble(&sets, &local).unwrap(), raw);
        sets["connections"]["redis"] = json!({"url":"other"});
        assert_ne!(resources(&sets), pinned);
        local["server"]["prefix"] = json!("bad");
        assert!(assemble(&sets, &local).is_err());
    }
}
