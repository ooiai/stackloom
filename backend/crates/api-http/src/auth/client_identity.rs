use common::config::auth_client::AuthClientRegistry;
use neocrates::{
    axum::{
        extract::{Request, State},
        middleware::Next,
        response::{IntoResponse, Response},
    },
    response::error::{AppError, AppResult},
};

use super::AuthHttpState;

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
    let Some(authorization) = authorization else {
        return Ok(None);
    };
    let Some(basic) = authorization.strip_prefix("Basic ") else {
        return Ok(None);
    };
    let client_id = client_id.ok_or(AppError::Unauthorized)?;
    let client = registry
        .clients()
        .iter()
        .find(|client| {
            client.client_id == client_id
                && [
                    &client.basic_tag,
                    &client.basic_auth,
                    &client.basic_refresh_token,
                ]
                .into_iter()
                .any(|configured| configured == basic)
        })
        .ok_or(AppError::Unauthorized)?;

    Ok(Some(AuthClientIdentity {
        client_id: client.client_id.clone(),
        scope: client.scope.clone(),
    }))
}

/// Validate configured Basic/client-ID pairs at the StackLoom auth boundary.
/// Bearer requests continue unchanged through the existing interceptor path.
pub async fn auth_client_identity_middleware(
    State(state): State<AuthHttpState>,
    mut request: Request,
    next: Next,
) -> Response {
    let authorization = request
        .headers()
        .get("authorization")
        .and_then(|value| value.to_str().ok());
    let client_id = request
        .headers()
        .get("x-client-id")
        .and_then(|value| value.to_str().ok());

    match resolve_auth_client_identity(authorization, client_id, &state.cfg.auth_clients) {
        Ok(Some(identity)) => {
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
    use neocrates::base64::{Engine, engine::general_purpose::STANDARD};

    use super::{AuthClientIdentity, resolve_auth_client_identity};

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
                allowed_origins: vec!["http://stackloomdev.ooiai.com".to_string()],
            },
            AuthClientConfig {
                client_id: "STACKLOOM_H5".to_string(),
                scope: "STACKLOOM_H5".to_string(),
                basic_tag: double_base64("stackloom_h5::basic"),
                basic_auth: double_base64("stackloom_h5::auth"),
                basic_refresh_token: double_base64("stackloom_h5::refresh_token"),
                allowed_origins: vec!["http://127.0.0.1:8607".to_string()],
            },
        ])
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
            ("Bearer unchanged", Some("Bearer opaque-token"), None, None),
        ];

        for (name, authorization, client_id, expected) in cases {
            let result = resolve_auth_client_identity(authorization, client_id, &registry);
            match expected {
                Some(identity) => assert_eq!(result.expect(name), Some(identity), "{name}"),
                None if name == "Bearer unchanged" => {
                    assert_eq!(result.expect(name), None, "{name}")
                }
                None => assert!(result.is_err(), "{name} must be rejected"),
            }
        }
    }
}
