use super::*;
use app::email_init::EmailInit;
use common::config::env_config::MailHeaders;
use meridian_client::config::{ConfigSchema, validate_rule};
use neocrates::email::email_service::EmailConfig;
use serde_json::{Value, json};
use std::sync::Arc;
use std::sync::LazyLock;

static CONFIG: LazyLock<&ConfigSchema> = LazyLock::new(|| &config().schema);

#[test]
fn viewing_secrets_only_changes_explicit_form_rules() {
    let schema = CONFIG.schema();
    let mut count = 0;
    for group in schema.as_object().unwrap().values() {
        for field in group["fields"].as_object().unwrap().values() {
            if field["revealable"] == true {
                assert_eq!(field["access"], "secret");
                assert_eq!(field["mode"], "coordinated");
                count += 1;
            }
        }
    }
    assert_eq!(count, 21);
    for group in ["redis", "apalis", "base-database", "pg-database"] {
        assert_ne!(schema[group]["fields"]["url"]["revealable"], true);
    }
}

#[test]
fn client_columns_follow_the_record_declarations() {
    let rule = &CONFIG.schema()["access"]["fields"]["auth-clients"];
    assert_eq!(rule["identity"], "client_id");
    assert_eq!(
        rule["columns"],
        json!(["client_id", "scope", "allowed_origins"])
    );
    assert_eq!(rule["lists"], json!(["allowed_origins"]));
    assert_eq!(
        rule["private"],
        json!(["basic_tag", "basic_auth", "basic_refresh_token"])
    );
}

#[test]
fn initial_mail_conversion_and_live_update_use_the_same_target() {
    let source: common::config::env_config::EmailConfig = serde_json::from_value(json!({
        "debug":true,"smtp_host":"localhost","smtp_port":587,
        "from_email":"test@example.test","from_name":"Example"
    }))
    .unwrap();
    let mut target = Arc::new(EmailConfig::from(&source));
    assert_eq!(target.from_name, source.from_name);
    assert!(
        MailHeaders {
            from_name: None,
            subject_prefix: Some("updated".into())
        }
        .apply(&mut target)
    );
    assert_eq!(target.smtp_host, source.smtp_host);
    assert_eq!(target.smtp_port, source.smtp_port);
    assert_eq!(target.from_email, source.from_email);
    assert_eq!(target.from_name, None);
    assert_eq!(target.subject_prefix.as_deref(), Some("updated"));
}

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
fn startup_resources_stay_protected_and_mail_headers_stay_live() {
    let schema = CONFIG.schema();
    for (group, name) in [
        ("server", "port"),
        ("server", "host"),
        ("base-database", "max_size"),
        ("apalis", "concurrency"),
        ("cluster-monitor", "environment"),
        ("observability", "metrics_bind"),
    ] {
        let field = &schema[group]["fields"][name];
        assert_eq!(field["mode"], "restart", "{group}.{name}");
        assert_ne!(field["editable"], true);
    }
    for group in ["redis", "apalis"] {
        let url = &schema[group]["fields"]["url"];
        assert_eq!(url["format"], "redis_plaintext");
        assert_eq!(url["access"], "secret");
        assert_eq!(url["mode"], "coordinated");
    }
    for name in ["from_name", "subject_prefix"] {
        let field = &schema["messaging"]["fields"][name];
        assert_eq!(field["mode"], "hot");
        assert_eq!(field["format"], "header");
    }
    for (group, name) in [("email", "smtp_password"), ("base-database", "url")] {
        let field = &schema[group]["fields"][name];
        assert_eq!(field["access"], "secret");
        assert_ne!(field["editable"], true);
    }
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
        CONFIG.hot_values(&next).unwrap()["email"]["subject_prefix"],
        "New"
    );
    assert!(CONFIG.hot_values(&next).unwrap()["email"]["from_name"].is_null());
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
        assert!(CONFIG.hot_values(&next).is_err());
    }
    next["messaging"]
        .as_object_mut()
        .unwrap()
        .remove("from_name");
    assert!(CONFIG.hot_values(&next).is_err());
}

#[test]
fn both_headers_validate_before_updating_mail() {
    for key in ["from_name", "subject_prefix"] {
        let mut sets = json!({"messaging":{"from_name":"ok","subject_prefix":"ok"}});
        sets["messaging"][key] = json!("bad\r\nheader");
        assert!(CONFIG.hot_values(&sets).is_err());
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
    let disabled = CONFIG.with_overrides(&sets, &slot, None).unwrap();
    assert!(disabled.get("cluster_monitor").is_none());
    assert!(disabled.get("observability").is_none());
    sets["cluster-monitor"] =
        json!({"instance_id":"default","node_id":"node","cluster":"a","environment":"test"});
    sets["observability"]["metrics_bind"] = json!("127.0.0.1:9091");
    let enabled = CONFIG.with_overrides(&sets, &slot, None).unwrap();
    assert_eq!(
        enabled["cluster_monitor"]["instance_id"],
        slot["cluster_monitor"]["instance_id"]
    );
    let enrolled = CONFIG.with_overrides(&sets, &slot, Some("auto")).unwrap();
    assert_eq!(enrolled["cluster_monitor"]["instance_id"], "auto");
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
    let cfg = CONFIG
        .with_overrides(&sets, &json!({"server":{"port":6630}}), None)
        .unwrap();
    assert_eq!(cfg["server"]["port"], 6630);
    assert_eq!(cfg["ignore-urls"][0], "/ping");
    assert_eq!(cfg["cluster_monitor"]["instance_id"], "first");
    assert_eq!(
        cfg["observability"]["grafana"]["internal_url"],
        "http://localhost:3000"
    );
    assert!(
        CONFIG
            .with_overrides(&sets, &json!({"redis":{"url":"other"}}), None)
            .is_err()
    );
    let mut next = sets.clone();
    next["messaging"]["subject_prefix"] = json!("two");
    assert!(CONFIG.same_restart_fields(&sets, &next));
    next["apalis"]["concurrency"] = json!(3);
    assert!(!CONFIG.same_restart_fields(&sets, &next));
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
    let on_change = EmailInit::on_change(tx);
    let apply = |name: &str, prefix: Option<&str>| {
        on_change(MailHeaders {
            from_name: Some(name.into()),
            subject_prefix: prefix.map(str::to_owned),
        })
        .unwrap();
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

#[test]
fn database_imports_always_keep_a_single_url_and_pool_size() {
    let original = json!({
        "base-database":{"host":"localhost","port":5432,"username":"local","database":"test_db","max_size":10},
        "pg-database":{"url":"postgresql://local@localhost/pg?sslmode=require","max_size":2}
    });
    let sample: serde_yaml::Value =
        serde_yaml::from_str(include_str!("../../../../config.yml.dev")).unwrap();
    let mut input = serde_json::to_value(sample).unwrap();
    for group in ["base-database", "pg-database"] {
        input[group] = original[group].clone();
    }
    let bundle = config().import(input).unwrap();
    let sets = &bundle["sets"];
    for group in ["base-database", "pg-database"] {
        let fields = &bundle["schema"][group]["fields"];
        assert_eq!(fields.as_object().unwrap().len(), 2);
        assert!(fields["url"].get("optional").is_none());
        assert_eq!(fields["url"]["format"], "postgres_plaintext");
        assert_eq!(fields["url"]["access"], "secret");
        assert_eq!(fields["url"]["mode"], "coordinated");
        assert_eq!(fields["max_size"]["mode"], "restart");
        assert_eq!(sets[group]["max_size"], original[group]["max_size"]);
        assert_eq!(sets[group].as_object().unwrap().len(), 2);
    }
    assert!(sets["base-database"]["url"] == "postgres://local@localhost:5432/test_db");
    assert!(sets["pg-database"] == original["pg-database"]);
    let mut old = sets.clone();
    old["base-database"] = original["base-database"].clone();
    assert!(CONFIG.project(&old).unwrap() == *sets);
    old["base-database"]["url"] = sets["base-database"]["url"].clone();
    assert!(CONFIG.project(&old).is_err());
}

#[test]
fn secret_policies_keep_nullable_and_minimum_length_rules() {
    let expected = &CONFIG.schema()["email"]["fields"]["smtp_username"];
    assert_eq!(expected["revealable"], true);
    assert_eq!(expected["nullable"], true);
    let sms = &CONFIG.schema()["sms"]["fields"]["tencent_secret_key"];
    assert_eq!(sms["min"], 1);
    assert_eq!(sms["nullable"], true);
}

#[test]
fn binding_names_require_matching_deployment_scope_and_instance() {
    let client: Bootstrap = serde_json::from_value(json!({
        "deployment": "local-test", "endpoint": "http://localhost",
        "instance": "local-1", "credential_file": "unused", "supported": [],
        "scope": {"project":"1","environment":"2","application":"3","cluster":"4"}
    }))
    .unwrap();
    let identity = json!({
        "deployment": client.deployment, "scope": client.scope, "instance": client.instance,
        "names": {"project":"example","environment":"dev","application":"api","cluster":"default"}
    });
    let profile = json!({"client":client,"deployment":{},"resources_sha256":"test"});
    let resolve = |data: &[u8]| {
        read_binding(Path::new("local.json"), |file| match file.to_str()? {
            "local.json" => serde_json::to_vec(&profile).ok(),
            "local.identity" => Some(data.to_vec()),
            _ => panic!("unexpected file"),
        })
        .unwrap()
        .1
    };
    let read = |v: &Value| resolve(&serde_json::to_vec(v).unwrap());
    assert_eq!(read(&identity).unwrap().project, "example");
    assert!(resolve(b"invalid").is_none());
    let mut missing = identity.clone();
    missing.as_object_mut().unwrap().remove("instance");
    assert!(read(&missing).is_none());
    for field in [
        "/deployment",
        "/instance",
        "/scope/project",
        "/scope/environment",
        "/scope/application",
        "/scope/cluster",
        "/names/project",
    ] {
        let mut other = identity.clone();
        *other.pointer_mut(field).unwrap() = json!("invalid value");
        assert!(read(&other).is_none(), "{field}");
    }
}

#[test]
fn enrollment_log_uses_only_the_bound_instance() {
    let scope = json!({"project":"1","environment":"2","application":"3","cluster":"4"});
    let enrollment = json!({"enrollment":{
        "endpoint":"https://config.example.test", "deployment":"production", "scope":scope,
        "contract":{"version":"2","digest":"test"}, "state_dir":"/state", "token_file":"/token"
    }});
    let saved = json!({
        "endpoint":"https://config.example.test", "deployment":"production", "scope":scope,
        "instance":"node-example", "supported":[], "credential_file":"/state/client.secret"
    });
    let resolve = |doc: &Value, state: &Value| {
        read_binding(Path::new("profile.json"), |path| match path.to_str()? {
            "profile.json" => serde_json::to_vec(doc).ok(),
            "/state/identity.json" => serde_json::to_vec(state).ok(),
            _ => panic!("unexpected file"),
        })
    };
    let (client, names) = resolve(&enrollment, &saved).unwrap();
    assert_eq!(client.instance, "node-example");
    assert_eq!(client.scope.project, "1");
    assert!(names.is_none());
    let mut profile = enrollment;
    profile["enrollment"]["contract"]["display"] = json!({
        "deployment":"production", "scope":scope,
        "names":{"project":"example","environment":"prod","application":"api","cluster":"default"}
    });
    assert_eq!(
        resolve(&profile, &saved).unwrap().1.unwrap().project,
        "example"
    );
    for field in [
        "deployment",
        "scope/project",
        "scope/cluster",
        "names/project",
    ] {
        let mut other = profile.clone();
        *other
            .pointer_mut(&format!("/enrollment/contract/display/{field}"))
            .unwrap() = json!("invalid value");
        assert!(resolve(&other, &saved).unwrap().1.is_none(), "{field}");
    }
    for field in [
        "/deployment",
        "/endpoint",
        "/scope/project",
        "/scope/cluster",
    ] {
        let mut other = saved.clone();
        *other.pointer_mut(field).unwrap() = json!("other");
        assert!(resolve(&profile, &other).is_none(), "{field}");
    }
    assert!(resolve(&profile, &Value::Null).is_none());
}
