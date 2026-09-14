use super::*;
use common::config::auth_client::AuthClientConfig;
use neocrates::{middlewares::models::CACHE_AUTH_TOKEN, rediscache::RedisConfig, serde_json};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

#[tokio::test]
#[ignore = "requires STACKLOOM_TEST_REDIS_URL; writes only a unique test namespace"]
async fn client_sessions_refresh_logout_and_global_revocation() {
    let pool = Arc::new(
        RedisPool::new(RedisConfig {
            url: std::env::var("STACKLOOM_TEST_REDIS_URL").expect("test Redis URL required"),
            max_size: 2,
            min_idle: Some(1),
            connection_timeout: Duration::from_secs(5),
            idle_timeout: None,
            max_lifetime: None,
        })
        .await
        .expect("test Redis connection"),
    );
    let prefix = format!(
        "stackloom:test:client-session:{}:{}",
        std::process::id(),
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos()
    );
    let clients = AuthClientRegistry::new(
        ["web", "h5"]
            .map(|id| AuthClientConfig {
                client_id: id.into(),
                scope: id.into(),
                basic_tag: String::new(),
                basic_auth: String::new(),
                basic_refresh_token: String::new(),
                allowed_origins: vec![],
            })
            .to_vec(),
    );
    let web_prefix = clients.session_prefix(&prefix, "web").unwrap();
    let h5_prefix = clients.session_prefix(&prefix, "h5").unwrap();
    let model: AuthModel =
        serde_json::from_value(serde_json::json!({"uid":1,"tid":1,"ouid":1})).unwrap();
    let web = AuthHelper::generate_auth_token(&pool, &web_prefix, 60, 120, model.clone())
        .await
        .unwrap();
    let h5 = AuthHelper::generate_auth_token(&pool, &h5_prefix, 60, 120, model.clone())
        .await
        .unwrap();
    let mut checks = vec![];
    checks.push((
        "H5 login preserves Web",
        AuthHelper::get_auth_model(
            &pool,
            &format!("{web_prefix}{CACHE_AUTH_TOKEN}{}", web.access_token),
        )
        .await
        .is_ok(),
    ));
    checks.push((
        "wrong-client refresh denied",
        AuthHelper::refresh_auth(
            &pool,
            &h5_prefix,
            60,
            120,
            &web.access_token,
            &web.refresh_token,
        )
        .await
        .is_err(),
    ));
    let refreshed = AuthHelper::refresh_auth(
        &pool,
        &web_prefix,
        60,
        120,
        &web.access_token,
        &web.refresh_token,
    )
    .await
    .unwrap();
    checks.push((
        "old access token rotated",
        AuthHelper::get_auth_model(
            &pool,
            &format!("{web_prefix}{CACHE_AUTH_TOKEN}{}", web.access_token),
        )
        .await
        .is_err(),
    ));
    checks.push((
        "Web refresh preserves H5",
        AuthHelper::get_auth_model(
            &pool,
            &format!("{h5_prefix}{CACHE_AUTH_TOKEN}{}", h5.access_token),
        )
        .await
        .is_ok(),
    ));
    AuthHelper::delete_token(&pool, &h5_prefix, 1)
        .await
        .unwrap();
    checks.push((
        "H5 logout preserves Web",
        AuthHelper::get_auth_model(
            &pool,
            &format!("{web_prefix}{CACHE_AUTH_TOKEN}{}", refreshed.access_token),
        )
        .await
        .is_ok(),
    ));
    checks.push((
        "H5 logout revokes refresh",
        AuthHelper::refresh_auth(
            &pool,
            &h5_prefix,
            60,
            120,
            &h5.access_token,
            &h5.refresh_token,
        )
        .await
        .is_err(),
    ));
    let replacement = AuthHelper::generate_auth_token(&pool, &web_prefix, 60, 120, model.clone())
        .await
        .unwrap();
    checks.push((
        "same-client signin replaces session",
        AuthHelper::get_auth_model(
            &pool,
            &format!("{web_prefix}{CACHE_AUTH_TOKEN}{}", refreshed.access_token),
        )
        .await
        .is_err(),
    ));
    let h5 = AuthHelper::generate_auth_token(&pool, &h5_prefix, 60, 120, model.clone())
        .await
        .unwrap();
    let legacy = AuthHelper::generate_auth_token(&pool, &prefix, 60, 120, model)
        .await
        .unwrap();
    revoke_client_sessions(&pool, &clients, &prefix, 1)
        .await
        .unwrap();
    for (namespace, token) in [
        (&web_prefix, replacement),
        (&h5_prefix, h5),
        (&prefix, legacy),
    ] {
        checks.push((
            "global revocation removes access",
            AuthHelper::get_auth_model(
                &pool,
                &format!("{namespace}{CACHE_AUTH_TOKEN}{}", token.access_token),
            )
            .await
            .is_err(),
        ));
        checks.push((
            "global revocation removes refresh",
            AuthHelper::refresh_auth(
                &pool,
                namespace,
                60,
                120,
                &token.access_token,
                &token.refresh_token,
            )
            .await
            .is_err(),
        ));
    }
    // Check only after cleanup so failed assertions leave no user-index keys.
    for (name, passed) in checks {
        assert!(passed, "{name}");
    }
}
