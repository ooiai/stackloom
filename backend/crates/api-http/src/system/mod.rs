use common::config::env_config::EnvConfig;
use domain_system::aws::{AwsStsService, ObjectStorageService};
use domain_system::{MonitorService, SystemLogService};
use neocrates::{
    axum::{Router, middleware},
    email::email_service::EmailConfig,
    middlewares::models::MiddlewareConfig,
    rediscache::RedisPool,
    sms::sms_service::SmsConfig,
};
use crate::auth::session_interceptor::interceptor;
use std::sync::Arc;

pub mod aws;
pub mod captcha;
pub mod email;
pub mod monitor;
pub mod observability;
pub mod sms;

#[derive(Clone)]
pub struct SysHttpState {
    pub aws_sts_service: Arc<dyn AwsStsService>,
    pub object_storage_service: Arc<dyn ObjectStorageService>,
    pub redis_pool: Arc<RedisPool>,
    pub cfg: Arc<EnvConfig>,
    pub sms_config: Arc<SmsConfig>,
    pub email_config: neocrates::tokio::sync::watch::Receiver<Arc<EmailConfig>>,
    pub system_log_service: Arc<dyn SystemLogService>,
    pub monitor_service: Arc<dyn MonitorService>,
    pub cluster_monitor_service: Arc<dyn domain_system::monitor::cluster::ClusterMonitorService>,
    pub observability_service: Arc<dyn domain_system::observability::ObservabilityService>,
}

pub fn router(state: SysHttpState, mw: Arc<MiddlewareConfig>) -> Router {
    let aws_router = aws::router(state.clone());
    let captcha_router = captcha::router(state.clone());
    let email_router = email::router(state.clone());
    let sms_router = sms::router(state.clone());
    let monitor_router = monitor::router(state.clone());

    Router::new()
        .with_state(state.clone())
        .nest("/aws", aws_router)
        .nest("/captcha", captcha_router)
        .nest("/email", email_router)
        .nest("/sms", sms_router)
        .nest("/monitor", monitor_router)
        .nest("/observability", observability::router(state.clone()))
        .layer(middleware::from_fn_with_state(
            state,
            crate::request_logging::sys_request_trace_middleware,
        ))
        .layer(middleware::from_fn_with_state(mw, interceptor))
}
