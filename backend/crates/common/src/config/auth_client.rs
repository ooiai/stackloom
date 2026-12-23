use meridian_config_client_derive::MeridianConfig;
use neocrates::serde::Deserialize;

#[derive(Debug, Clone, Deserialize, PartialEq, Eq, MeridianConfig)]
pub struct AuthClientConfig {
    #[meridian(managed)]
    pub client_id: String,
    #[meridian(managed)]
    pub scope: String,
    #[meridian(secret)]
    pub basic_tag: String,
    #[meridian(secret)]
    pub basic_auth: String,
    #[meridian(secret)]
    pub basic_refresh_token: String,
    #[meridian(managed)]
    pub allowed_origins: Vec<String>,
}

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(transparent)]
pub struct AuthClientRegistry(Vec<AuthClientConfig>);

impl AuthClientRegistry {
    pub(super) fn meridian_rule() -> serde_json::Value {
        let mut columns = Vec::new();
        let mut private = Vec::new();
        let mut lists = Vec::new();
        for (name, rule) in AuthClientConfig::meridian_fields() {
            if rule["access"] == "secret" {
                private.push(name);
            } else {
                if rule["kind"] == "array" {
                    lists.push(name.clone());
                }
                columns.push(name);
            }
        }
        serde_json::json!({
            "kind":"array", "mode":"coordinated", "format":"records", "identity":"client_id",
            "access":"secret", "columns":columns, "private":private, "lists":lists
        })
    }

    pub fn new(clients: Vec<AuthClientConfig>) -> Self {
        Self(clients)
    }

    pub fn clients(&self) -> &[AuthClientConfig] {
        &self.0
    }

    pub fn session_prefix(&self, prefix: &str, client_id: &str) -> Option<String> {
        self.0
            .iter()
            .find(|client| client.client_id == client_id)
            .map(|_| format!("{prefix}:client:{}:{client_id}", client_id.len()))
    }

    pub fn auth_basics(&self) -> Vec<String> {
        self.0
            .iter()
            .flat_map(|client| {
                [
                    client.basic_tag.clone(),
                    client.basic_auth.clone(),
                    client.basic_refresh_token.clone(),
                ]
            })
            .collect()
    }

    pub fn allowed_origins(&self) -> Vec<&str> {
        let mut origins = Vec::new();
        for origin in self
            .0
            .iter()
            .flat_map(|client| client.allowed_origins.iter().map(String::as_str))
        {
            if !origins.contains(&origin) {
                origins.push(origin);
            }
        }
        origins
    }
}

#[cfg(test)]
mod tests {
    use std::{fs, io::ErrorKind, path::Path};

    use neocrates::crypto::core::Crypto;
    use neocrates::serde::Deserialize;

    #[test]
    fn session_prefix_requires_a_configured_client() {
        let registry = AuthClientRegistry::new(
            approved_clients()
                .into_iter()
                .map(|(client, _)| client)
                .collect(),
        );
        let web = registry
            .session_prefix("stackloom", "STACKLOOM_WEB")
            .unwrap();
        let h5 = registry
            .session_prefix("stackloom", "STACKLOOM_H5")
            .unwrap();
        assert_ne!(web, h5);
        assert!(web.starts_with("stackloom:"));
        assert!(registry.session_prefix("stackloom", "unknown").is_none());
    }

    use super::{AuthClientConfig, AuthClientRegistry};

    #[derive(Deserialize)]
    struct ConfigFile {
        #[serde(rename = "auth-clients")]
        auth_clients: AuthClientRegistry,
    }

    fn approved_clients() -> Vec<(AuthClientConfig, [&'static str; 3])> {
        [
            (
                "STACKLOOM_WEB",
                "stackloom_web::basic",
                "stackloom_web::auth",
                "stackloom_web::refresh_token",
            ),
            (
                "STACKLOOM_H5",
                "stackloom_h5::basic",
                "stackloom_h5::auth",
                "stackloom_h5::refresh_token",
            ),
        ]
        .into_iter()
        .map(|(client_id, basic_tag, basic_auth, basic_refresh_token)| {
            (
                AuthClientConfig {
                    client_id: client_id.to_string(),
                    scope: client_id.to_string(),
                    basic_tag: Crypto::generate_basic_auth_key(basic_tag),
                    basic_auth: Crypto::generate_basic_auth_key(basic_auth),
                    basic_refresh_token: Crypto::generate_basic_auth_key(basic_refresh_token),
                    allowed_origins: match client_id {
                        "STACKLOOM_WEB" => vec![
                            "http://admindev.ooiai.com".to_string(),
                            "https://admindev.ooiai.com".to_string(),
                        ],
                        "STACKLOOM_H5" => vec![
                            "http://h5dev.ooiai.com".to_string(),
                            "https://h5dev.ooiai.com".to_string(),
                        ],
                        _ => unreachable!("approved client"),
                    },
                },
                [basic_tag, basic_auth, basic_refresh_token],
            )
        })
        .collect()
    }

    fn assert_approved_config(
        name: &str,
        source: &str,
        expected: &[(AuthClientConfig, [&str; 3])],
    ) {
        let parsed: ConfigFile = serde_yaml::from_str(source).expect(name);
        let configured = parsed.auth_clients.clients();
        assert_eq!(configured.len(), expected.len(), "{name}");

        for (configured_client, (expected_client, literals)) in configured.iter().zip(expected) {
            assert_eq!(configured_client, expected_client, "{name}");
            for (encoded, literal) in [
                (&configured_client.basic_tag, literals[0]),
                (&configured_client.basic_auth, literals[1]),
                (&configured_client.basic_refresh_token, literals[2]),
            ] {
                assert_eq!(
                    Crypto::decode_basic_auth_key(encoded).expect("double base64 value"),
                    literal,
                    "{name} literal verification"
                );
            }
        }
    }

    #[test]
    fn auth_client_config_values_are_generated_and_decode_to_approved_literals() {
        let expected = approved_clients();

        let fixture = serde_yaml::to_string(&serde_json::json!({
            "auth-clients": expected.iter().map(|(client, _)| serde_json::json!({
                "client_id":client.client_id,"scope":client.scope,"basic_tag":client.basic_tag,
                "basic_auth":client.basic_auth,"basic_refresh_token":client.basic_refresh_token,
                "allowed_origins":client.allowed_origins
            })).collect::<Vec<_>>()
        }))
        .unwrap();
        assert_approved_config("fixture", &fixture, &expected);
        let production = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../config.yml.prod");
        match fs::read_to_string(production) {
            Ok(source) => assert_approved_config("config.yml.prod", &source, &expected),
            Err(error) if error.kind() == ErrorKind::NotFound => {}
            Err(error) => panic!("failed to read config.yml.prod: {error}"),
        }

        let local_config = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../config.yml");
        match fs::read_to_string(&local_config) {
            Ok(source) => assert_approved_config("config.yml", &source, &expected),
            Err(error) if error.kind() == ErrorKind::NotFound => {}
            Err(error) => panic!("failed to read {}: {error}", local_config.display()),
        }
    }

    #[test]
    fn auth_client_origins_are_flattened_and_deduplicated() {
        let registry = AuthClientRegistry::new(vec![
            AuthClientConfig {
                client_id: "STACKLOOM_WEB".to_string(),
                scope: "STACKLOOM_WEB".to_string(),
                basic_tag: String::new(),
                basic_auth: String::new(),
                basic_refresh_token: String::new(),
                allowed_origins: vec!["http://web.example".to_string()],
            },
            AuthClientConfig {
                client_id: "STACKLOOM_H5".to_string(),
                scope: "STACKLOOM_H5".to_string(),
                basic_tag: String::new(),
                basic_auth: String::new(),
                basic_refresh_token: String::new(),
                allowed_origins: vec![
                    "http://127.0.0.1:8607".to_string(),
                    "http://web.example".to_string(),
                ],
            },
        ]);

        assert_eq!(
            registry.allowed_origins(),
            vec!["http://web.example", "http://127.0.0.1:8607"]
        );
    }
}
