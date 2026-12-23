//! StackLoom wire names, deployment binding and per-instance overrides.
use super::*;
use meridian_client::config::ConfigSchema;
use std::sync::LazyLock;

pub(super) const HOT: [&str; 2] = ["from_name", "subject_prefix"];

pub(super) static CONFIG: LazyLock<ConfigSchema> = LazyLock::new(|| {
    ConfigSchema::new(
        EnvConfig::meridian_fields(),
        json!({"binding":{"required":true,"fields":{
            "anchor":{"kind":"string","mode":"coordinated","min":64,"max":64}
        }}}),
        |section, rule| match section {
            None => "access".into(),
            Some("email") if rule["mode"] == "hot" => "messaging".into(),
            Some(group) => group.replace('_', "-"),
        },
    )
    .expect("invalid StackLoom field mapping")
});

pub(super) fn mail_header(sets: &Value, name: &str) -> Result<Option<String>> {
    let value = sets["messaging"].get(name).context("missing mail header")?;
    validate_header(name, value)?;
    Ok(value.as_str().map(str::to_owned))
}

pub(super) fn bundle(input: Value, deployment: Value, pin: String) -> Result<Value> {
    let schema = CONFIG.schema();
    let mut sets = CONFIG.to_sets(&input)?;
    sets["binding"]["anchor"] = json!(pin);
    CONFIG.project(&sets)?;
    let roundtrip = assemble(&sets, &json!({}))?;
    ensure!(
        strip_nulls(input) == strip_nulls(roundtrip.clone()),
        "managed roundtrip"
    );
    decode(roundtrip)?;
    Ok(json!({"sets":sets,"schema":schema,"deployment":deployment,"resources_sha256":pin}))
}

fn strip_nulls(mut value: Value) -> Value {
    if let Some(map) = value.as_object_mut() {
        for v in map.values_mut() {
            *v = strip_nulls(v.take());
        }
        map.retain(|_, v| !v.is_null() && v != &json!({}));
    }
    value
}

pub(super) fn assemble(sets: &Value, overrides: &Value) -> Result<Value> {
    let mut out = CONFIG.assemble(sets);
    for (group, fields) in overrides.as_object().context("overrides")? {
        for (key, value) in fields.as_object().context("override")? {
            ensure!(
                matches!(
                    (group.as_str(), key.as_str()),
                    ("server", "host" | "port")
                        | ("observability", "metrics_bind")
                        | ("cluster_monitor", "instance_id")
                ),
                "invalid instance override"
            );
            // A slot may override a configured listener or identifier, not re-enable it.
            if group == "server" || !out[group][key].is_null() {
                out[group][key] = value.clone();
            }
        }
    }
    if out.get("rust-log").is_none() {
        out["rust-log"] = json!({});
    }
    for key in HOT {
        validate_header(key, &out["email"][key])?;
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;
    use meridian_client::config::validate_rule;

    #[test]
    fn derived_rules_reject_invalid_or_unrecognized_inputs() {
        assert!(
            CONFIG
                .check_input(&json!({"email":{"from_name":"test"}}))
                .is_ok()
        );
        assert!(
            CONFIG
                .check_input(&json!({"email":{"from_nam":"test"}}))
                .is_err()
        );
        assert!(
            CONFIG
                .check_input(&json!({"auth-clients":[{"client_id":"test","typo":1}]}))
                .is_err()
        );
        let concurrency = &CONFIG.schema()["apalis"]["fields"]["concurrency"];
        for n in [0, 1025] {
            assert!(validate_rule(concurrency, &json!(n), &json!({})).is_err());
        }
        let sms = &CONFIG.schema()["sms"]["fields"]["provider"];
        assert!(validate_rule(sms, &json!("tencent"), &json!({})).is_err());
        assert!(validate_rule(sms, &json!("unknown"), &json!({})).is_err());
    }

    #[test]
    fn derived_paths_roundtrip_with_existing_wire_names() {
        let input = json!({
            "ignore-urls":["/ping"],
            "email":{"from_name":"Example", "smtp_port":587},
            "cluster_monitor":{"instance_id":"local"},
            "observability":{"grafana":{"internal_url":"http://localhost:3000"}}
        });
        let sets = CONFIG.to_sets(&input).unwrap();
        assert_eq!(sets["access"]["ignore-urls"], input["ignore-urls"]);
        assert_eq!(sets["email"]["smtp_port"], 587);
        assert!(sets["email"].get("from_name").is_none());
        assert_eq!(sets["messaging"]["from_name"], "Example");
        assert_eq!(sets["cluster-monitor"]["instance_id"], "local");
        assert_eq!(
            sets["observability"]["grafana__internal_url"],
            "http://localhost:3000"
        );
        assert_eq!(CONFIG.assemble(&sets), input);
    }

    #[test]
    fn generated_contract_matches_v2() {
        let mut handlers: Vec<_> = EnvConfig::meridian_fields()
            .into_iter()
            .filter(|(_, rule)| rule["mode"] == "hot")
            .map(|(path, _)| path)
            .collect();
        handlers.sort();
        assert_eq!(handlers, ["email.from_name", "email.subject_prefix"]);
        use sha2::{Digest, Sha256};
        let digest = Sha256::digest(serde_json::to_vec(CONFIG.schema()).unwrap());
        assert_eq!(
            format!("{digest:x}"),
            "7158114ca88d1b0ae8f6a70cd9c1064857d1ac466eb46d9de25ae1da03bd4157"
        );
    }
    #[test]
    fn dynamic_fields_do_not_override_known_settings() {
        let schema = CONFIG.schema();
        let mut values = json!({});
        for (group, def) in schema.as_object().unwrap() {
            for (name, rule) in def["fields"].as_object().unwrap() {
                values[group][name] = match rule["kind"].as_str().unwrap() {
                    "integer" => json!(1),
                    "boolean" => json!(true),
                    "array" => json!([]),
                    _ => rule["choices"]
                        .get(0)
                        .cloned()
                        .unwrap_or_else(|| json!("value")),
                }
            }
        }
        values["binding"]["anchor"] = json!("a".repeat(64));
        let expected = values.clone();
        values["email"]["subject_prefix"] = json!("ignored");
        values["custom"] = json!({"flag":true});
        assert_eq!(CONFIG.project(&values).unwrap(), expected);
        values["messaging"]["subject_prefix"] = json!(42);
        assert!(CONFIG.project(&values).is_err());
        values["messaging"]
            .as_object_mut()
            .unwrap()
            .remove("subject_prefix");
        assert!(CONFIG.project(&values).is_err());
    }

    #[test]
    fn mail_only_changes_require_identical_startup_resources_and_valid_headers() {
        let initial = json!({
            "binding":{"anchor":"first"},
            "access":{"auth-clients":[{"scope":"one"}]},
            "apalis":{"concurrency":2},
            "messaging":{"subject_prefix":null,"from_name":null}
        });
        let mut next = initial.clone();
        next["messaging"]["subject_prefix"] = json!("New");
        next["custom"] = json!({"extra":true});
        assert!(CONFIG.same_restart_fields(&initial, &next));
        assert_eq!(
            mail_header(&next, "subject_prefix").unwrap().as_deref(),
            Some("New")
        );
        assert!(mail_header(&next, "from_name").unwrap().is_none());
        for (group, field) in [
            ("binding", "anchor"),
            ("access", "auth-clients"),
            ("apalis", "concurrency"),
        ] {
            let mut changed = next.clone();
            changed[group][field] = Value::Null;
            assert!(!CONFIG.same_restart_fields(&initial, &changed));
            changed[group].as_object_mut().unwrap().remove(field);
            assert!(!CONFIG.same_restart_fields(&initial, &changed));
        }
        for value in [json!(42), json!("bad\r\nheader"), json!("x".repeat(129))] {
            next["messaging"]["from_name"] = value;
            assert!(mail_header(&next, "from_name").is_err());
        }
        next["messaging"]
            .as_object_mut()
            .unwrap()
            .remove("from_name");
        assert!(mail_header(&next, "from_name").is_err());
    }

    #[test]
    fn both_headers_validate_before_updating_mail() {
        for key in HOT {
            let mut sets = json!({"messaging":{"from_name":"ok","subject_prefix":"ok"}});
            sets["messaging"][key] = json!("bad\r\nheader");
            assert!(assemble(&sets, &json!({})).is_err());
        }
    }

    #[test]
    fn disabled_monitoring_ignores_stale_slot_settings() {
        let slot = json!({
            "cluster_monitor":{"instance_id":"slot-2"},
            "observability":{"metrics_bind":"127.0.0.1:9092"}
        });
        let mut sets = json!({
            "cluster-monitor":{"instance_id":null},
            "observability":{"metrics_bind":null}
        });
        let disabled = assemble(&sets, &slot).unwrap();
        assert!(disabled.get("cluster_monitor").is_none());
        assert!(disabled.get("observability").is_none());
        sets["cluster-monitor"]["instance_id"] = json!("default");
        sets["observability"]["metrics_bind"] = json!("127.0.0.1:9091");
        let enabled = assemble(&sets, &slot).unwrap();
        assert_eq!(enabled["cluster_monitor"], slot["cluster_monitor"]);
        assert_eq!(enabled["observability"], slot["observability"]);
    }

    #[test]
    fn managed_lists_overrides_and_restart_gate() {
        let sets = json!({
            "access":{"ignore-urls":["/ping"],"pms-ignore-urls":[],"auth-clients":[]},
            "server":{"port":6620},
            "messaging":{"subject_prefix":"one","from_name":null},
            "cluster-monitor":{"instance_id":"first"},
            "observability":{"grafana__internal_url":"http://localhost:3000"},
            "apalis":{"concurrency":2}
        });
        let cfg = assemble(&sets, &json!({"server":{"port":6630}})).unwrap();
        assert_eq!(cfg["server"]["port"], 6630);
        assert_eq!(cfg["ignore-urls"][0], "/ping");
        assert_eq!(cfg["cluster_monitor"]["instance_id"], "first");
        assert_eq!(
            cfg["observability"]["grafana"]["internal_url"],
            "http://localhost:3000"
        );
        assert!(assemble(&sets, &json!({"redis":{"url":"other"}})).is_err());
        let mut next = sets.clone();
        next["messaging"]["subject_prefix"] = json!("two");
        assert!(CONFIG.same_restart_fields(&sets, &next));
        next["apalis"]["concurrency"] = json!(3);
        assert!(!CONFIG.same_restart_fields(&sets, &next));
    }
}
