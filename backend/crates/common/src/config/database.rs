use meridian_config_client_derive::MeridianConfig;
use neocrates::{
    url::{Host, Url},
    urlencoding::encode,
};
use serde::{Deserialize, Deserializer, de::Error};
use serde_json::Value;
use std::{fmt, net::Ipv6Addr};

/// Both SQLx pools consume the same validated connection string.
#[derive(Clone, MeridianConfig)]
pub struct DatabaseConfig {
    #[meridian(secret, format = "postgres_plaintext")]
    pub url: String,
    #[meridian(deployment, min = 1, max = 65535)]
    pub max_size: u16,
}

impl fmt::Debug for DatabaseConfig {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.debug_struct("DatabaseConfig")
            .field("max_size", &self.max_size)
            .finish_non_exhaustive()
    }
}

#[derive(Deserialize)]
#[serde(untagged, deny_unknown_fields)]
enum DatabaseInput {
    Url {
        url: String,
        max_size: u16,
    },
    Split {
        #[serde(flatten)]
        fields: DatabaseFields,
    },
}

#[derive(Deserialize, MeridianConfig)]
struct DatabaseFields {
    #[meridian(managed, min = 1)]
    host: String,
    #[meridian(managed, min = 1, max = 65535)]
    port: u16,
    #[meridian(managed, min = 1)]
    database: String,
    #[meridian(managed, min = 1)]
    username: String,
    #[meridian(secret)]
    password: Option<String>,
    #[meridian(deployment, min = 1, max = 65535)]
    max_size: u16,
}

impl<'de> Deserialize<'de> for DatabaseConfig {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        let (url, max_size) = match DatabaseInput::deserialize(deserializer)? {
            DatabaseInput::Url { url, max_size } => (url, max_size),
            DatabaseInput::Split { fields } => (
                fields.connection_url().map_err(D::Error::custom)?,
                fields.max_size,
            ),
        };
        if max_size == 0 || url.trim().is_empty() {
            return Err(D::Error::custom("invalid database configuration"));
        }
        Ok(Self { url, max_size })
    }
}

impl DatabaseFields {
    fn connection_url(&self) -> Result<String, &'static str> {
        if self.port == 0 || self.username.trim().is_empty() || self.database.trim().is_empty() {
            return Err("invalid database connection fields");
        }
        let host = match self.host.parse::<Ipv6Addr>() {
            Ok(ip) => Host::Ipv6(ip),
            Err(_) => Host::parse(&self.host).map_err(|_| "invalid database host")?,
        };
        let username = encode(&self.username);
        let password = self
            .password
            .as_deref()
            .map(|p| format!(":{}", encode(p)))
            .unwrap_or_default();
        let mut url = Url::parse(&format!(
            "postgres://{username}{password}@{host}:{}/",
            self.port
        ))
        .map_err(|_| "invalid database address")?;
        url.path_segments_mut().unwrap().push(&self.database);
        if url.path() == "/" {
            return Err("invalid database name");
        }
        Ok(url.into())
    }
}

impl DatabaseConfig {
    /// Extra input paths for snapshots created while connections were split.
    pub fn split_fields() -> Vec<(String, Value)> {
        DatabaseFields::meridian_fields()
            .into_iter()
            .filter(|(key, _)| key != "max_size")
            .collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn original_url_is_preserved_including_options() {
        let raw = "postgresql://local@localhost/app?sslmode=require";
        let db: DatabaseConfig =
            serde_yaml::from_str(&format!("url: {raw}\nmax_size: 20")).unwrap();
        assert!(db.url == raw);
        assert!(!format!("{db:?}").contains(raw));
    }

    #[test]
    fn split_fields_roundtrip_reserved_characters_and_ipv6() {
        let input = json!({
            "host":"::1", "port":5544, "database":"test_db-2", "username":"a@b",
            "password":String::from("@:/?#%2F +中文"), "max_size":20
        });
        let db: DatabaseConfig = serde_json::from_value(input.clone()).unwrap();
        let url = Url::parse(&db.url).unwrap();
        assert_eq!(url.host_str(), Some("[::1]"));
        assert_eq!(url.port(), Some(5544));
        assert_eq!(url.path(), "/test_db-2");
        assert_eq!(
            neocrates::urlencoding::decode(url.username()).unwrap(),
            "a@b"
        );
        assert!(
            neocrates::urlencoding::decode(url.password().unwrap()).unwrap()
                == input["password"].as_str().unwrap()
        );
        assert!(!format!("{db:?}").contains("postgres"));
    }

    #[test]
    fn validate_database_fields_before_connecting() {
        let input = json!({
            "host":"localhost","port":5432,"database":"test","username":"local","max_size":1
        });
        let db: DatabaseConfig =
            serde_yaml::from_value(serde_yaml::to_value(&input).unwrap()).unwrap();
        assert!(db.url == "postgres://local@localhost:5432/test");
        for (key, value) in [
            ("host", json!("remote@localhost")),
            ("host", json!("localhost:1")),
            ("port", json!(0)),
            ("port", json!(65536)),
            ("max_size", json!(0)),
            ("username", json!(" ")),
            ("database", json!("")),
            ("url", json!(db.url)),
        ] {
            let mut invalid = input.clone();
            invalid[key] = value;
            assert!(
                serde_json::from_value::<DatabaseConfig>(invalid).is_err(),
                "{key}"
            );
        }
    }
}
