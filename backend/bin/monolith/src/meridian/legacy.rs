//! YAML import, v1 compatibility and explicit v1 → v2 upgrade.
use super::CONFIG;
use common::config::env_config::EnvConfig;
use meridian_client::{MeridianClient, config::validate_rule, managed::Profile};
use neocrates::anyhow::{self, Context, Result, ensure};
use serde_json::{Value, json};
use sha2::{Digest, Sha256};
use std::path::Path;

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
    let mut connections = transfer(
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
    // Include new application sections in the imported resource binding.
    // The SDK checks their paths against the derived schema.
    connections
        .as_object_mut()
        .unwrap()
        .append(cfg.as_object_mut().context("configuration")?);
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
        validate_rule(
            &CONFIG.schema()["messaging"]["fields"][k],
            value,
            &sets["messaging"],
        )?;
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
    EnvConfig::from_meridian(output)?;
    CONFIG.bundle(
        input,
        deployment,
        resources(&sets),
        EnvConfig::from_meridian,
    )
}
// v1 resource hashes and round trips must include only the original owned paths.
fn legacy_fields(sets: &Value) -> Result<Value> {
    let mut known = json!({});
    for (group, names) in [
        (
            "connections",
            "server pg-database base-database redis apalis",
        ),
        (
            "identity",
            "auth auth-clients ignore-urls pms-ignore-urls captcha-slider oauth-providers",
        ),
        ("storage", "aws-cos"),
        (
            "messaging",
            "email sms from_name subject_prefix sms_sign sms_template",
        ),
    ] {
        let fields = sets[group].as_object().context("missing group")?;
        known[group] = json!({});
        for key in names.split_ascii_whitespace() {
            if let Some(value) = fields.get(key) {
                known[group][key] = value.clone();
            }
        }
    }
    Ok(known)
}

// Upgrade only the authenticated, currently active snapshot. An old YAML backup
// must never supersede a change made after initial import.
pub async fn upgrade(path: &Path) -> Result<Value> {
    let p = Profile::read(path)?;
    let mut client = MeridianClient::new(p.client, env!("CARGO_PKG_VERSION").into())?;
    let snap = client.start().await?;
    ensure!(
        snap.contract.version == "1" && resources(&snap.sets) == p.resources_sha256,
        "deployment target mismatch"
    );
    let input = assemble(&snap.sets, &p.deployment)?;
    let mut doc = CONFIG.bundle(
        input,
        p.deployment,
        p.resources_sha256,
        EnvConfig::from_meridian,
    )?;
    doc["base"] = json!(snap.release_id);
    Ok(doc)
}

pub(super) fn configuration(
    p: &Profile,
    snapshot: &meridian_client::Snapshot,
) -> Result<(Value, Value)> {
    let mut sets = legacy_fields(&snapshot.sets)?;
    ensure!(
        p.resources_sha256 == resources(&sets),
        "deployment target mismatch"
    );
    let input = assemble(&sets, &p.deployment)?;
    validate_rule(
        &CONFIG.schema()["sms"]["fields"]["provider"],
        &input["sms"]["provider"],
        &input["sms"],
    )?;
    // v1 compares the entire legacy tree except live mail settings.
    for key in HOT {
        sets["messaging"][key] = Value::Null;
    }
    Ok((input, sets))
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
        let mut extended = sets.clone();
        extended["connections"]["extra"] = json!(true);
        extended["runtime"] = json!({"enabled":true});
        assert_eq!(legacy_fields(&extended).unwrap(), sets);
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
