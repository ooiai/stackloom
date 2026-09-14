use common::config::auth_client::AuthClientRegistry;
use common::config::env_config::EnvConfig;
use neocrates::{
    axum::{
        extract::{Query, Request, State},
        middleware::Next,
        response::{IntoResponse, Response},
    },
    response::error::{AppError, AppResult},
};
use std::sync::Arc;

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct QueryTokenClient {
    access_token: String,
    client_id: String,
}

fn query_token_client(request: &Request) -> Option<String> {
    if request.method() != neocrates::axum::http::Method::GET
        || request.headers().contains_key("authorization")
        || request.headers().contains_key("x-client-id")
    {
        return None;
    }
    let Query(query) = Query::<QueryTokenClient>::try_from_uri(request.uri()).ok()?;
    (!query.access_token.is_empty()).then_some(query.client_id)
}

use super::session_interceptor::ClientSessionNamespace;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AuthClientIdentity {
    pub client_id: String,
    pub scope: String,
}

pub fn resolve_auth_client_identity(
    authorization: Option<&str>,
    client_id: Option<&str>,
    registry: &AuthClientRegistry,
) -> AppResult<Option<AuthClientIdentity>> {
    if authorization.is_none() && client_id.is_none() {
        return Ok(None);
    }
    let basic = authorization.and_then(|value| value.strip_prefix("Basic "));
    let client_id = client_id.ok_or(AppError::Unauthorized)?;
    let client = registry
        .clients()
        .iter()
        .find(|client| {
            client.client_id == client_id
                && basic.is_none_or(|basic| {
                    [
                        &client.basic_tag,
                        &client.basic_auth,
                        &client.basic_refresh_token,
                    ]
                    .into_iter()
                    .any(|configured| configured == basic)
                })
        })
        .ok_or(AppError::Unauthorized)?;

    Ok(Some(AuthClientIdentity {
        client_id: client.client_id.clone(),
        scope: client.scope.clone(),
    }))
}

/// Validate configured Basic/client-ID pairs at the StackLoom auth boundary.
/// Bearer/query tokens are subsequently read only in this configured client namespace.
pub async fn auth_client_identity_middleware(
    State(cfg): State<Arc<EnvConfig>>,
    mut request: Request,
    next: Next,
) -> Response {
    // Native EventSource cannot set headers; its opaque query token stays client-scoped.
    let query_client_id = query_token_client(&request);
    let authorization = request
        .headers()
        .get("authorization")
        .and_then(|value| value.to_str().ok());
    let client_id = request
        .headers()
        .get("x-client-id")
        .and_then(|value| value.to_str().ok())
        .or(query_client_id.as_deref());

    match resolve_auth_client_identity(authorization, client_id, &cfg.auth_clients) {
        Ok(Some(identity)) => {
            let namespace = cfg
                .auth_clients
                .session_prefix("", &identity.client_id)
                .expect("identity was resolved from the same registry");
            request
                .extensions_mut()
                .insert(ClientSessionNamespace(namespace));
            request.extensions_mut().insert(identity);
            next.run(request).await
        }
        Ok(None) => next.run(request).await,
        Err(error) => error.into_response(),
    }
}

#[cfg(test)]
mod tests {
    use common::config::auth_client::{AuthClientConfig, AuthClientRegistry};
    use neocrates::axum::{body::Body, extract::Request};
    use neocrates::base64::{Engine, engine::general_purpose::STANDARD};

    use super::{AuthClientIdentity, query_token_client, resolve_auth_client_identity};

    #[test]
    fn query_client_is_only_used_for_headerless_get_tokens() {
        let uri = "/stream?accessToken=opaque&clientId=STACKLOOM_WEB";
        let request = Request::builder().uri(uri).body(Body::empty()).unwrap();
        assert_eq!(
            query_token_client(&request).as_deref(),
            Some("STACKLOOM_WEB")
        );
        for request in [
            Request::builder()
                .method("POST")
                .uri(uri)
                .body(Body::empty())
                .unwrap(),
            Request::builder()
                .uri(uri)
                .header("authorization", "Bearer opaque")
                .body(Body::empty())
                .unwrap(),
            Request::builder()
                .uri(uri)
                .header("x-client-id", "STACKLOOM_H5")
                .body(Body::empty())
                .unwrap(),
            Request::builder()
                .uri("/stream?clientId=STACKLOOM_WEB")
                .body(Body::empty())
                .unwrap(),
            Request::builder()
                .uri("/stream?accessToken=&clientId=STACKLOOM_WEB")
                .body(Body::empty())
                .unwrap(),
        ] {
            assert!(query_token_client(&request).is_none());
        }
        assert!(resolve_auth_client_identity(None, Some("unknown"), &registry()).is_err());
    }

    fn double_base64(value: &str) -> String {
        STANDARD.encode(STANDARD.encode(value))
    }

    fn registry() -> AuthClientRegistry {
        AuthClientRegistry::new(vec![
            AuthClientConfig {
                client_id: "STACKLOOM_WEB".to_string(),
                scope: "STACKLOOM_WEB".to_string(),
                basic_tag: double_base64("stackloom_web::basic"),
                basic_auth: double_base64("stackloom_web::auth"),
                basic_refresh_token: double_base64("stackloom_web::refresh_token"),
                allowed_origins: vec!["http://admindev.ooiai.com".to_string()],
            },
            AuthClientConfig {
                client_id: "STACKLOOM_H5".to_string(),
                scope: "STACKLOOM_H5".to_string(),
                basic_tag: double_base64("stackloom_h5::basic"),
                basic_auth: double_base64("stackloom_h5::auth"),
                basic_refresh_token: double_base64("stackloom_h5::refresh_token"),
                allowed_origins: vec!["http://h5dev.ooiai.com".to_string()],
            },
        ])
    }

    #[test]
    fn bearer_identity_requires_a_known_client_but_never_trusts_scope_header() {
        let registry = registry();
        let identity = resolve_auth_client_identity(
            Some("Bearer opaque-token"),
            Some("STACKLOOM_H5"),
            &registry,
        )
        .unwrap()
        .unwrap();
        assert_eq!(identity.scope, "STACKLOOM_H5");
        assert!(
            resolve_auth_client_identity(Some("Bearer opaque-token"), Some("unknown"), &registry,)
                .is_err()
        );
        assert!(
            resolve_auth_client_identity(None, None, &registry)
                .unwrap()
                .is_none()
        );
    }

    #[test]
    fn auth_client_identity_accepts_only_configured_basic_client_pairs() {
        let registry = registry();
        let web_basic = format!("Basic {}", double_base64("stackloom_web::auth"));
        let h5_basic = format!("Basic {}", double_base64("stackloom_h5::auth"));
        let unknown_basic = format!("Basic {}", double_base64("unknown::auth"));

        let cases = [
            (
                "Web valid",
                Some(web_basic.as_str()),
                Some("STACKLOOM_WEB"),
                Some(AuthClientIdentity {
                    client_id: "STACKLOOM_WEB".to_string(),
                    scope: "STACKLOOM_WEB".to_string(),
                }),
            ),
            (
                "H5 valid",
                Some(h5_basic.as_str()),
                Some("STACKLOOM_H5"),
                Some(AuthClientIdentity {
                    client_id: "STACKLOOM_H5".to_string(),
                    scope: "STACKLOOM_H5".to_string(),
                }),
            ),
            (
                "Web Basic with H5 client ID",
                Some(web_basic.as_str()),
                Some("STACKLOOM_H5"),
                None,
            ),
            (
                "unknown Basic",
                Some(unknown_basic.as_str()),
                Some("STACKLOOM_WEB"),
                None,
            ),
            ("missing client ID", Some(web_basic.as_str()), None, None),
            (
                "Bearer missing client",
                Some("Bearer opaque-token"),
                None,
                None,
            ),
        ];

        for (name, authorization, client_id, expected) in cases {
            let result = resolve_auth_client_identity(authorization, client_id, &registry);
            match expected {
                Some(identity) => assert_eq!(result.expect(name), Some(identity), "{name}"),
                None => assert!(result.is_err(), "{name} must be rejected"),
            }
        }
    }
}
