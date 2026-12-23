use meridian_config_client_derive::MeridianConfig;
use neocrates::{aws::sts_service::AwsConfig, logger::LogConfig, serde::Deserialize};

use super::auth_client::AuthClientRegistry;

/// Application environment configuration aggregated from multiple sections.
#[derive(Debug, Clone, Deserialize, MeridianConfig)]
#[meridian(root_group = "access")]
pub struct EnvConfig {
    #[serde(default)]
    #[meridian(section)]
    pub cluster_monitor: Option<super::cluster_monitor::ClusterMonitorConfig>,
    #[serde(default)]
    #[meridian(section)]
    pub observability: super::observability::ObservabilityConfig,
    /// Flattened logger configuration.
    #[serde(flatten)]
    #[meridian(with = log_fields)]
    pub log: LogConfig,

    /// Server configuration section.
    #[meridian(section)]
    pub server: ServerConfig,

    /// PostgreSQL database configuration mapped from `pg-database`.
    #[serde(rename = "pg-database")]
    #[meridian(section)]
    pub pg_database: DatabaseConfig,

    /// Base database configuration mapped from `base-database`.
    #[serde(rename = "base-database")]
    #[meridian(section)]
    pub base_database: DatabaseConfig,

    /// Redis configuration section.
    #[meridian(section)]
    pub redis: RedisConfig,

    /// Apalis job queue configuration section.
    #[meridian(section)]
    pub apalis: ApalisConfig,

    /// Object storage configuration mapped from `aws-cos`.
    #[serde(rename = "aws-cos")]
    #[meridian(section)]
    pub aws_cos: AwsCosConfig,

    /// SMS configuration section.
    #[meridian(section)]
    pub sms: SmsConfig,
    /// Email configuration section.
    #[meridian(section)]
    pub email: EmailConfig,

    /// Authentication configuration section.
    #[meridian(section)]
    pub auth: AuthConfig,

    /// Slider captcha configuration section.
    #[serde(default, rename = "captcha-slider")]
    #[meridian(section)]
    pub captcha_slider: CaptchaSliderConfig,

    /// OAuth provider config mapped from `oauth-providers`.
    #[serde(default, rename = "oauth-providers")]
    #[meridian(section)]
    pub oauth_providers: OAuthProvidersConfig,

    /// Authentication client registry mapped from `auth-clients`.
    #[serde(rename = "auth-clients")]
    #[meridian(with = AuthClientRegistry::meridian_rule)]
    pub auth_clients: AuthClientRegistry,

    /// Ignored URL list mapped from `ignore-urls`.
    #[serde(rename = "ignore-urls")]
    #[meridian(managed)]
    pub ignore_urls: Vec<String>,

    /// PMS ignored URL list mapped from `pms-ignore-urls`.
    #[serde(rename = "pms-ignore-urls")]
    #[meridian(managed)]
    pub pms_ignore_urls: Vec<String>,
}

impl EnvConfig {
    /// Extra constraints on configuration received from the center.
    pub fn from_meridian(mut v: serde_json::Value) -> neocrates::anyhow::Result<Self> {
        use neocrates::anyhow::{self, ensure};
        if v.get("rust-log").is_none() {
            v["rust-log"] = serde_json::json!({});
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
        ensure!(
            cfg.base_database.max_size > 0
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
}

impl From<AwsCosConfig> for AwsConfig {
    fn from(cfg: AwsCosConfig) -> Self {
        // Convert the project-specific COS configuration into the shared AWS-style
        // configuration used by the storage service layer.
        AwsConfig {
            cos_type: cfg.cos_type,

            aliyun_accesskey_id: cfg.aliyun_accesskey_id,
            aliyun_accesskey_secret: cfg.aliyun_accesskey_secret,
            aliyun_role_arn: cfg.aliyun_role_arn,
            aliyun_expiration: cfg.aliyun_expiration,
            aliyun_role_session_name: cfg.aliyun_role_session_name,
            aliyun_endpoint: cfg.aliyun_endpoint,
            aliyun_region_id: cfg.aliyun_region_id,
            aliyun_bucket: cfg.aliyun_bucket,

            rustfs_accesskey_id: cfg.rustfs_accesskey_id,
            rustfs_accesskey_secret: cfg.rustfs_accesskey_secret,
            rustfs_endpoint: cfg.rustfs_endpoint,
            rustfs_region_id: cfg.rustfs_region_id,
            rustfs_bucket: cfg.rustfs_bucket,
            rustfs_expiration: cfg.rustfs_expiration,

            minio_accesskey_id: cfg.minio_accesskey_id,
            minio_accesskey_secret: cfg.minio_accesskey_secret,
            minio_endpoint: cfg.minio_endpoint,
            minio_region_id: cfg.minio_region_id,
            minio_bucket: cfg.minio_bucket,
            minio_expiration: cfg.minio_expiration,
        }
    }
}

/// HTTP server runtime configuration.
#[derive(Debug, Clone, Deserialize, MeridianConfig)]
pub struct ServerConfig {
    /// Global route prefix for the service.
    #[meridian(managed, min = 1)]
    pub prefix: String,
    /// Enables debug mode when set to `true`.
    #[meridian(managed)]
    pub debug: bool,
    /// Host address the server binds to.
    #[meridian(restart, overridable, min = 1)]
    pub host: String,
    /// Port the server listens on.
    #[meridian(restart, overridable, min = 1, max = 65535)]
    pub port: u16,
}

/// Database connection pool configuration.
#[derive(Debug, Clone, Deserialize, MeridianConfig)]
pub struct DatabaseConfig {
    /// Database connection URL.
    #[meridian(secret, format = "postgres")]
    pub url: String,
    /// Maximum number of connections in the pool.
    #[meridian(restart, min = 1, max = 65535)]
    pub max_size: u16,
}

/// Redis connection configuration.
#[derive(Debug, Clone, Deserialize, MeridianConfig)]
pub struct RedisConfig {
    /// Redis connection URL.
    #[meridian(secret, format = "redis")]
    pub url: String,
}

/// Background worker and queue configuration for Apalis.
#[derive(Debug, Clone, Deserialize, MeridianConfig)]
pub struct ApalisConfig {
    /// Queue backend connection URL.
    #[meridian(secret, format = "redis")]
    pub url: String,
    /// Number of concurrent workers to run.
    #[meridian(restart, min = 1, max = 1024)]
    pub concurrency: usize,
}

/// Object storage configuration supporting multiple AWS-compatible providers.
#[derive(Debug, Clone, Deserialize, MeridianConfig)]
pub struct AwsCosConfig {
    /// Selected object storage provider type.
    #[meridian(
        managed,
        choices = ["aliyun", "rustfs", "minio"],
        cases(
            minio = [
                "minio_bucket",
                "minio_endpoint",
                "minio_accesskey_id",
                "minio_accesskey_secret",
            ],
            aliyun = [
                "aliyun_bucket",
                "aliyun_endpoint",
                "aliyun_accesskey_id",
                "aliyun_accesskey_secret",
            ],
            rustfs = [
                "rustfs_bucket",
                "rustfs_endpoint",
                "rustfs_accesskey_id",
                "rustfs_accesskey_secret",
            ],
        )
    )]
    pub cos_type: String,

    // Aliyun provider settings.
    /// Aliyun access key ID.
    #[meridian(secret)]
    pub aliyun_accesskey_id: String,
    /// Aliyun access key secret.
    #[meridian(secret)]
    pub aliyun_accesskey_secret: String,
    /// Aliyun RAM role ARN used for temporary credentials.
    #[meridian(secret)]
    pub aliyun_role_arn: String,
    /// Expiration time for Aliyun temporary credentials, in seconds.
    #[meridian(managed, min = 1, max = 4294967295)]
    pub aliyun_expiration: u32,
    /// Aliyun role session name.
    #[meridian(managed)]
    pub aliyun_role_session_name: String,
    /// Aliyun service endpoint.
    #[meridian(managed, format = "endpoint")]
    pub aliyun_endpoint: String,
    /// Aliyun region identifier.
    #[meridian(managed)]
    pub aliyun_region_id: String,
    /// Aliyun bucket name.
    #[meridian(managed)]
    pub aliyun_bucket: String,
    /// Base URL used to access Aliyun-hosted objects.
    #[meridian(managed, format = "endpoint")]
    pub aliyun_base_url: String,

    // RustFS provider settings.
    /// RustFS access key ID.
    #[meridian(secret)]
    pub rustfs_accesskey_id: String,
    /// RustFS access key secret.
    #[meridian(secret)]
    pub rustfs_accesskey_secret: String,
    /// RustFS service endpoint.
    #[meridian(managed, format = "endpoint")]
    pub rustfs_endpoint: String,
    /// RustFS region identifier.
    #[meridian(managed)]
    pub rustfs_region_id: String,
    /// RustFS bucket name.
    #[meridian(managed)]
    pub rustfs_bucket: String,
    /// Expiration time for RustFS credentials or signed access, in seconds.
    #[meridian(managed, min = 1, max = 4294967295)]
    pub rustfs_expiration: u32,
    /// Base URL used to access RustFS-hosted objects.
    #[meridian(managed, format = "endpoint")]
    pub rustfs_base_url: String,

    // MinIO provider settings.
    /// MinIO access key ID.
    #[meridian(secret)]
    pub minio_accesskey_id: String,
    /// MinIO access key secret.
    #[meridian(secret)]
    pub minio_accesskey_secret: String,
    /// MinIO service endpoint.
    #[meridian(managed, format = "endpoint")]
    pub minio_endpoint: String,
    /// MinIO region identifier.
    #[meridian(managed)]
    pub minio_region_id: String,
    /// MinIO bucket name.
    #[meridian(managed)]
    pub minio_bucket: String,
    /// Expiration time for MinIO credentials or signed access, in seconds.
    #[meridian(managed, min = 1, max = 4294967295)]
    pub minio_expiration: u32,
    /// Base URL used to access MinIO-hosted objects.
    #[meridian(managed, format = "endpoint")]
    pub minio_base_url: String,
}

/// SMS provider configuration with support for multiple vendors.
#[derive(Debug, Clone, Deserialize, MeridianConfig)]
pub struct SmsConfig {
    /// Enables SMS debug mode.
    #[meridian(managed)]
    pub debug: bool,
    /// Selected SMS provider name.
    #[meridian(
        managed,
        choices = ["aliyun", "tencent"],
        cases(
            aliyun = [
                "aliyun_access_key_id",
                "aliyun_access_key_secret",
                "aliyun_sign_name",
                "aliyun_template_code",
            ],
            tencent = [
                "tencent_secret_id",
                "tencent_secret_key",
                "tencent_app_id",
                "tencent_sign_name",
                "tencent_template_id",
            ],
        )
    )]
    pub provider: String,

    // Aliyun SMS settings.
    /// Optional Aliyun access key ID.
    #[meridian(secret, min = 1)]
    pub aliyun_access_key_id: Option<String>,
    /// Optional Aliyun access key secret.
    #[meridian(secret, min = 1)]
    pub aliyun_access_key_secret: Option<String>,
    /// Optional Aliyun SMS sign name.
    #[meridian(restart, min = 1, max = 128)]
    pub aliyun_sign_name: Option<String>,
    /// Optional Aliyun SMS template code.
    #[meridian(restart, min = 1, max = 128)]
    pub aliyun_template_code: Option<String>,

    // Tencent SMS settings.
    /// Optional Tencent secret ID.
    #[meridian(secret, min = 1)]
    pub tencent_secret_id: Option<String>,
    /// Optional Tencent secret key.
    #[meridian(secret, min = 1)]
    pub tencent_secret_key: Option<String>,
    /// Optional Tencent application ID.
    #[meridian(secret, min = 1)]
    pub tencent_app_id: Option<String>,
    /// Optional Tencent region.
    #[meridian(managed)]
    pub tencent_region: Option<String>,
    /// Optional Tencent SMS sign name.
    #[meridian(restart, min = 1, max = 128)]
    pub tencent_sign_name: Option<String>,
    /// Optional Tencent SMS template ID.
    #[meridian(restart, min = 1, max = 128)]
    pub tencent_template_id: Option<String>,
}

/// Email SMTP configuration.
#[derive(Debug, Clone, Deserialize, MeridianConfig)]
#[meridian(hot_type = MailHeaders)]
pub struct EmailConfig {
    /// Enables debug mode. When true, email is not actually sent.
    #[meridian(managed)]
    pub debug: bool,
    /// SMTP host.
    #[meridian(managed, format = "endpoint", min = 1)]
    pub smtp_host: String,
    /// SMTP port.
    #[meridian(managed, min = 1, max = 65535)]
    pub smtp_port: u16,
    /// Optional SMTP username.
    #[meridian(secret)]
    pub smtp_username: Option<String>,
    /// Optional SMTP password.
    #[meridian(secret)]
    pub smtp_password: Option<String>,
    /// Sender email address.
    #[meridian(managed, format = "header", min = 1)]
    pub from_email: String,
    /// Optional sender display name.
    #[meridian(hot, group = "messaging", format = "header", max = 128)]
    pub from_name: Option<String>,
    /// Optional subject prefix.
    #[meridian(hot, group = "messaging", format = "header", max = 128)]
    pub subject_prefix: Option<String>,
}

/// Third-party OAuth provider configuration.
#[derive(Debug, Clone, Default, Deserialize, MeridianConfig)]
#[serde(default)]
pub struct OAuthProvidersConfig {
    /// Google OAuth2 client ID.
    #[meridian(secret)]
    pub google_client_id: Option<String>,
    /// Google OAuth2 client secret.
    #[meridian(secret)]
    pub google_client_secret: Option<String>,
    /// Google OAuth2 redirect URI (must match backend callback route).
    #[meridian(managed, format = "endpoint")]
    pub google_redirect_uri: Option<String>,

    /// GitHub OAuth2 client ID.
    #[meridian(secret)]
    pub github_client_id: Option<String>,
    /// GitHub OAuth2 client secret.
    #[meridian(secret)]
    pub github_client_secret: Option<String>,
    /// GitHub OAuth2 redirect URI (must match backend callback route).
    #[meridian(managed, format = "endpoint")]
    pub github_redirect_uri: Option<String>,

    /// WeChat OAuth2 app ID.
    #[meridian(secret)]
    pub wechat_app_id: Option<String>,
    /// WeChat OAuth2 app secret.
    #[meridian(secret)]
    pub wechat_app_secret: Option<String>,
    /// WeChat OAuth2 redirect URI.
    #[meridian(managed, format = "endpoint")]
    pub wechat_redirect_uri: Option<String>,

    /// Frontend URL to redirect to after successful provider login, with token params appended.
    #[meridian(managed, format = "endpoint")]
    pub frontend_callback_url: Option<String>,
}

/// Authentication token expiration configuration.
#[derive(Debug, Clone, Deserialize, MeridianConfig)]
pub struct AuthConfig {
    #[meridian(managed)]
    pub enabled: bool,
    /// Access token expiration time.
    #[meridian(managed, min = 1, max = 9007199254740991)]
    pub expires_at: u64,
    /// Refresh token expiration time.
    #[meridian(managed, min = 1, max = 9007199254740991)]
    pub refresh_expires_at: u64,
}

/// Slider captcha configuration.
#[derive(Debug, Clone, Default, Deserialize, MeridianConfig)]
#[serde(default)]
pub struct CaptchaSliderConfig {
    #[meridian(managed, nullable, requires = ["provider", "enabled"])]
    pub enabled: bool,
    #[meridian(managed, nullable, requires = ["provider", "enabled"])]
    pub provider: String,
}

// LogSettings belongs to neocrates. Use its serialized names and materialize
// the optional boolean so its type is available even when disabled.
fn log_fields() -> Vec<(String, serde_json::Value)> {
    let mut config = LogConfig::default();
    config.log.sql_log = Some(false);
    let data = serde_json::to_value(config).unwrap();
    data["rust-log"]
        .as_object()
        .unwrap()
        .iter()
        .map(|(name, value)| {
            let kind = match value {
                serde_json::Value::String(_) => "string",
                serde_json::Value::Bool(_) => "boolean",
                _ => panic!("unsupported logger field {name}"),
            };
            (
                format!("rust-log.{name}"),
                serde_json::json!({
                    "kind":kind,"mode":"restart","nullable":true,"access":"managed"
                }),
            )
        })
        .collect()
}
