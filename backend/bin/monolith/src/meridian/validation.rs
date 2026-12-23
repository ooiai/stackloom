use super::*;
use managed::{FIELDS, SCHEMA};
use std::sync::LazyLock;

// The file loader remains permissive. Reject ignored nested keys on managed inputs.
pub(super) fn check_input(input: &Value) -> Result<()> {
    static SHAPE: LazyLock<Value> = LazyLock::new(|| {
        let mut shape = json!({});
        for f in FIELDS.iter() {
            let leaf = f.path.iter().fold(&mut shape, |value, k| &mut value[k]);
            *leaf = json!(true);
            if f.rule["format"] == "records" {
                *leaf = json!([{}]);
                for column in ["columns", "private"]
                    .iter()
                    .flat_map(|name| f.rule[*name].as_array().unwrap())
                {
                    leaf[0][column.as_str().unwrap()] = json!(true);
                }
            }
        }
        shape
    });
    fn check(value: &Value, shape: &Value) -> Result<()> {
        if let Some(map) = value.as_object() {
            for (key, v) in map {
                check(
                    v,
                    shape
                        .get(key)
                        .context("unknown nested configuration field")?,
                )?;
            }
        } else if let Some(items) = value.as_array()
            && shape.is_array()
        {
            for item in items {
                check(item, &shape[0])?;
            }
        }
        Ok(())
    }
    check(input, &SHAPE)
}

pub(super) fn validate_rule(rule: &Value, value: &Value, group: &Value) -> Result<()> {
    if value.is_null() {
        ensure!(rule["nullable"] == true, "unexpected null");
        return Ok(());
    }
    let valid = match rule["kind"].as_str() {
        Some("boolean") => value.is_boolean(),
        Some("integer") => value.is_i64(),
        Some("string") => value.is_string(),
        Some("array") => value.is_array(),
        _ => false,
    };
    ensure!(valid, "invalid configuration field type");
    if rule["format"] == "header" {
        let text = value.as_str().context("invalid mail header")?;
        ensure!(
            !text.chars().any(char::is_control) && !text.contains(['<', '>']),
            "invalid mail header"
        );
    }
    if let Some(n) = value
        .as_i64()
        .or_else(|| value.as_str().map(|s| s.len() as i64))
    {
        ensure!(
            rule["min"].as_i64().is_none_or(|min| n >= min)
                && rule["max"].as_i64().is_none_or(|max| n <= max),
            "field outside bounds"
        );
    }
    ensure!(
        rule["choices"]
            .as_array()
            .is_none_or(|choices| choices.contains(value)),
        "invalid choice"
    );
    let case = &rule["cases"][value.as_str().unwrap_or_default()];
    for field in [&rule["requires"], case]
        .into_iter()
        .filter_map(Value::as_array)
        .flatten()
    {
        let other = &group[field.as_str().unwrap()];
        ensure!(!other.is_null() && other != "", "missing dependent field");
    }
    Ok(())
}

pub(super) fn validate_header(name: &str, value: &Value) -> Result<()> {
    validate_rule(&SCHEMA["messaging"]["fields"][name], value, &Value::Null)
}

pub(super) fn decode(v: Value) -> Result<EnvConfig> {
    check_input(&v)?;
    // v1 snapshots also pass through here, before conversion to v2 rules.
    validate_rule(
        &SCHEMA["sms"]["fields"]["provider"],
        &v["sms"]["provider"],
        &v["sms"],
    )?;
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
    ensure!(
        cfg.base_database.max_size > 0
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
