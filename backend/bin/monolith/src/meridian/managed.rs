// v2 keeps application-specific field ownership in StackLoom. Meridian only
// sees typed fields, write-only values and activation policies.
use super::*;

static SCHEMA: std::sync::LazyLock<Value> = std::sync::LazyLock::new(|| {
    serde_json::from_str(include_str!("schema.json")).expect("invalid embedded Meridian schema")
});
const LISTS: [&str; 3] = ["auth-clients", "ignore-urls", "pms-ignore-urls"];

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
            let valid = if value.is_null() {
                rule["nullable"] == true
            } else {
                match rule["kind"].as_str() {
                    Some("boolean") => value.is_boolean(),
                    Some("integer") => value.is_i64(),
                    Some("string") => value.is_string(),
                    Some("array") => value.is_array(),
                    _ => false,
                }
            };
            ensure!(valid, "invalid configuration field type");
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
        rule["fields"].as_object().unwrap().keys().all(|name| {
            (group == "messaging" && HOT.contains(&name.as_str())) || old.get(name) == new.get(name)
        })
    })
}

pub(super) fn mail_header(sets: &Value, name: &str) -> Result<Option<String>> {
    let value = sets["messaging"].get(name).context("missing mail header")?;
    validate_header(value)?;
    Ok(value.as_str().map(str::to_owned))
}

pub(super) fn bundle(input: Value, deployment: Value, pin: String) -> Result<Value> {
    let schema = &*SCHEMA;
    let mut sets = json!({"binding":{"anchor":pin}});
    for (group, rule) in schema.as_object().context("schema")? {
        if group == "binding" {
            continue;
        }
        for key in rule["fields"].as_object().context("fields")?.keys() {
            let value = match group.as_str() {
                "access" => input.get(key),
                "messaging" => input["email"].get(key),
                "observability" if key.contains("__") => {
                    let (service, name) = key.split_once("__").unwrap();
                    input[group][service].get(name)
                }
                "cluster-monitor" => input["cluster_monitor"].get(key),
                _ => input[group].get(key),
            };
            sets[group][key] = value.cloned().unwrap_or(Value::Null);
        }
    }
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
    for (group, fields) in sets.as_object().context("sets")? {
        if group == "binding" {
            continue;
        }
        for (field, v) in fields.as_object().context("fields")? {
            if v.is_null() {
                continue;
            }
            match group.as_str() {
                "access" if LISTS.contains(&field.as_str()) => out[field] = v.clone(),
                "messaging" if HOT.contains(&field.as_str()) => out["email"][field] = v.clone(),
                "observability" if field.contains("__") => {
                    let (service, key) = field.split_once("__").unwrap();
                    out[group][service][key] = v.clone();
                }
                "cluster-monitor" => out["cluster_monitor"][field] = v.clone(),
                _ => out[group][field] = v.clone(),
            }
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
    for k in HOT {
        let value = &out["email"][k];
        validate_header(value)?;
    }
    Ok(out)
}

/// All owned fields except mail headers must match startup, even after a pending restart.
pub(super) fn restart_fields(mut fields: Value) -> Value {
    for key in HOT {
        fields["messaging"][key] = Value::Null;
    }
    fields
}

#[cfg(test)]
mod tests {
    use super::*;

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
                    _ => json!("value"),
                }
            }
        }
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
        let initial = restart_fields(sets);
        assert_eq!(initial, restart_fields(next.clone()));
        next["apalis"]["concurrency"] = json!(3);
        assert_ne!(initial, restart_fields(next));
    }
}
