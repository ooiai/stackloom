//! The same field paths drive both YAML import and v2 snapshot decoding.
use super::*;
use std::sync::LazyLock;
use validation::validate_rule;

pub(super) struct Field {
    pub(super) path: Vec<String>,
    group: String,
    key: String,
    pub(super) rule: Value,
}

pub(super) static FIELDS: LazyLock<Vec<Field>> = LazyLock::new(|| {
    EnvConfig::meridian_fields()
        .into_iter()
        .map(|(name, mut rule)| {
            let path: Vec<_> = name.split('.').map(String::from).collect();
            // Keep existing wire names, including the v1 mail group.
            let (group, key) = match path.as_slice() {
                [key] => ("access".to_string(), key.clone()),
                [group, key] if group == "email" && rule["mode"] == "hot" => {
                    ("messaging".into(), key.clone())
                }
                [group, keys @ ..] => (group.replace('_', "-"), keys.join("__")),
                [] => unreachable!(),
            };
            if let Some((prefix, _)) = key.rsplit_once("__")
                && let Some(required) = rule.get_mut("requires").and_then(Value::as_array_mut)
            {
                for field in required {
                    *field = json!(format!("{prefix}__{}", field.as_str().unwrap()));
                }
            }
            Field {
                path,
                group,
                key,
                rule,
            }
        })
        .collect()
});

pub(super) static SCHEMA: LazyLock<Value> = LazyLock::new(|| {
    let mut schema = json!({"binding":{"required":true,"fields":{
        "anchor":{"kind":"string","mode":"coordinated","min":64,"max":64}
    }}});
    for f in FIELDS.iter() {
        let group = &mut schema[&f.group];
        group["required"] = json!(true);
        assert!(
            group["fields"].get(&f.key).is_none(),
            "duplicate Meridian field"
        );
        group["fields"][&f.key] = f.rule.clone();
    }
    schema
});

static HOT: LazyLock<Vec<&Field>> =
    LazyLock::new(|| FIELDS.iter().filter(|f| f.rule["mode"] == "hot").collect());

/// Dynamic fields belong to their consumer. Only map fields owned by this build.
pub(super) fn known_fields(sets: &Value) -> Result<Value> {
    let schema = &*SCHEMA;
    let mut known = json!({});
    for (group, definition) in schema.as_object().context("schema")? {
        for (name, rule) in definition["fields"].as_object().context("fields")? {
            let Some(value) = sets[group].get(name) else {
                ensure!(
                    rule["optional"] == true,
                    "missing required configuration field"
                );
                continue;
            };
            validate_rule(rule, value, &sets[group])?;
            known[group][name] = value.clone();
        }
    }
    Ok(known)
}

/// Startup has already validated these values. Compare by reference so that
/// a mail-only change never copies or decodes databases, auth clients or storage.
pub(super) fn mail_only(initial: &Value, next: &Value) -> bool {
    SCHEMA.as_object().unwrap().iter().all(|(group, rule)| {
        let old = &initial[group];
        let new = &next[group];
        rule["fields"]
            .as_object()
            .unwrap()
            .iter()
            .all(|(name, rule)| rule["mode"] == "hot" || old.get(name) == new.get(name))
    })
}

pub(super) fn mail_header(sets: &Value, name: &str) -> Result<Option<String>> {
    let value = sets["messaging"].get(name).context("missing mail header")?;
    validate_header(name, value)?;
    Ok(value.as_str().map(str::to_owned))
}

pub(super) fn bundle(input: Value, deployment: Value, pin: String) -> Result<Value> {
    let schema = &*SCHEMA;
    let mut sets = json!({"binding":{"anchor":pin}});
    for field in FIELDS.iter() {
        let value = field.path.iter().try_fold(&input, |v, k| v.get(k));
        if value.is_none() && field.rule["optional"] == true {
            continue;
        }
        sets[&field.group][&field.key] = value.cloned().unwrap_or(Value::Null);
    }
    known_fields(&sets)?;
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
    let mut out = json!({});
    for field in FIELDS.iter() {
        let value = &sets[&field.group][&field.key];
        if !value.is_null() {
            *field.path.iter().fold(&mut out, |v, k| &mut v[k]) = value.clone();
        }
    }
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
    for f in HOT.iter() {
        let value = &out["email"][&f.key];
        validate_header(&f.key, value)?;
    }
    Ok(out)
}

/// All owned fields except mail headers must match startup, even after a pending restart.
pub(super) fn restart_fields(mut fields: Value) -> Value {
    for f in HOT.iter() {
        fields[&f.group][&f.key] = Value::Null;
    }
    fields
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn derived_rules_reject_invalid_or_unrecognized_inputs() {
        assert!(validation::check_input(&json!({"email":{"from_name":"test"}})).is_ok());
        assert!(validation::check_input(&json!({"email":{"from_nam":"test"}})).is_err());
        assert!(
            validation::check_input(&json!({"auth-clients":[{"client_id":"test","typo":1}]}))
                .is_err()
        );
        let concurrency = &SCHEMA["apalis"]["fields"]["concurrency"];
        for n in [0, 1025] {
            assert!(validate_rule(concurrency, &json!(n), &json!({})).is_err());
        }
        let sms = &SCHEMA["sms"]["fields"]["provider"];
        assert!(validate_rule(sms, &json!("tencent"), &json!({})).is_err());
        assert!(validate_rule(sms, &json!("unknown"), &json!({})).is_err());
    }

    #[test]
    fn generated_contract_matches_v2() {
        let mut handlers: Vec<_> = HOT.iter().map(|f| f.path.join(".")).collect();
        handlers.sort();
        assert_eq!(handlers, ["email.from_name", "email.subject_prefix"]);
        use sha2::{Digest, Sha256};
        let digest = Sha256::digest(serde_json::to_vec(&*SCHEMA).unwrap());
        assert_eq!(
            format!("{digest:x}"),
            "7158114ca88d1b0ae8f6a70cd9c1064857d1ac466eb46d9de25ae1da03bd4157"
        );
    }
    #[test]
    fn dynamic_fields_do_not_override_known_settings() {
        let schema = &*SCHEMA;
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
        assert_eq!(known_fields(&values).unwrap(), expected);
        values["messaging"]["subject_prefix"] = json!(42);
        assert!(known_fields(&values).is_err());
        values["messaging"]
            .as_object_mut()
            .unwrap()
            .remove("subject_prefix");
        assert!(known_fields(&values).is_err());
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
        assert!(mail_only(&initial, &next));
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
            assert!(!mail_only(&initial, &changed));
            changed[group].as_object_mut().unwrap().remove(field);
            assert!(!mail_only(&initial, &changed));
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
        for f in HOT.iter() {
            let key = &f.key;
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
        let initial = restart_fields(sets);
        assert_eq!(initial, restart_fields(next.clone()));
        next["apalis"]["concurrency"] = json!(3);
        assert_ne!(initial, restart_fields(next));
    }
}
