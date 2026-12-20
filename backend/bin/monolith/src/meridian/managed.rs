// v2 keeps application-specific field ownership in StackLoom. Meridian only
// sees typed fields, write-only values and activation policies.
use super::*;

const SCHEMA: &str = include_str!("schema.json");
const LISTS: [&str; 3] = ["auth-clients", "ignore-urls", "pms-ignore-urls"];

pub(super) fn bundle(input: Value, deployment: Value, pin: String) -> Result<Value> {
    let schema: Value = serde_json::from_str(SCHEMA)?;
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
        ensure!(
            value.is_null()
                || value.as_str().is_some_and(|v| v.len() <= 128
                    && !v.chars().any(char::is_control)
                    && !v.contains(['<', '>'])),
            "invalid mail header"
        );
    }
    Ok(out)
}

pub(super) fn restart_required(old: &Value, new: &Value) -> bool {
    let mut next = new.clone();
    for key in HOT {
        next["messaging"][key] = old["messaging"][key].clone();
    }
    old != &next
}

#[cfg(test)]
mod tests {
    use super::*;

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
        assert!(!restart_required(&sets, &next));
        next["apalis"]["concurrency"] = json!(3);
        assert!(restart_required(&sets, &next));
    }
}
