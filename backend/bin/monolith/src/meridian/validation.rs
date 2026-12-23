use super::*;
use managed::CONFIG;
use meridian_client::config::validate_rule;

pub(super) fn validate_header(name: &str, value: &Value) -> Result<()> {
    validate_rule(
        &CONFIG.schema()["messaging"]["fields"][name],
        value,
        &Value::Null,
    )
}

pub(super) fn decode(v: Value) -> Result<EnvConfig> {
    CONFIG.check_input(&v)?;
    // v1 snapshots also pass through here, before conversion to v2 rules.
    validate_rule(
        &CONFIG.schema()["sms"]["fields"]["provider"],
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
