use super::*;

pub(super) fn validate_header(value: &Value) -> Result<()> {
    ensure!(
        value.is_null()
            || value.as_str().is_some_and(|v| v.len() <= 128
                && !v.chars().any(char::is_control)
                && !v.contains(['<', '>'])),
        "invalid mail header"
    );
    Ok(())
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
pub(super) fn decode(v: Value) -> Result<EnvConfig> {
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
