use crate::auth::session_interceptor::interceptor;
use std::sync::Arc;

use common::config::env_config::EnvConfig;
use domain_auth::OAuthService;
use domain_base::{
    DictService, MenuService, NotificationService, PermService, RoleService, SharedContextService,
    StatsService, TenantApplyService, TenantService, UserService, UserTenantRoleService,
    UserTenantService,
};
use domain_base::{LogRetentionPolicyRepository, OperationLogService};
use domain_system::{
    AuditLogService, SystemLogService,
    aws::{ObjectStorageService, StorageBrowseService},
};
use neocrates::{
    axum::{Router, middleware},
    middlewares::models::MiddlewareConfig,
    rediscache::RedisPool,
};

pub mod applies;
pub mod dicts;
mod logging;
pub mod logs;
pub mod menus;
pub mod notifications;
pub mod oauth_clients;
pub mod perms;
mod removal;
pub mod roles;
pub mod stats;
pub mod storage;
pub mod tenants;
pub mod users;

/// The shared state for the HTTP server, which includes the user service.
#[derive(Clone)]
pub struct BaseHttpState {
    pub cfg: Arc<EnvConfig>,
    pub redis_pool: Arc<RedisPool>,
    pub user_service: Arc<dyn UserService>,
    pub tenant_service: Arc<dyn TenantService>,
    pub dict_service: Arc<dyn DictService>,
    pub menu_perm_service: Arc<dyn domain_base::menu_perm::MenuPermService>,
    pub menu_service: Arc<dyn MenuService>,
    pub role_service: Arc<dyn RoleService>,
    pub perm_service: Arc<dyn PermService>,
    pub user_tenant_service: Arc<dyn UserTenantService>,
    pub user_tenant_role_service: Arc<dyn UserTenantRoleService>,
    pub shared_context_service: Arc<dyn SharedContextService>,
    pub object_storage_service: Arc<dyn ObjectStorageService>,
    pub storage_browse_service: Arc<dyn StorageBrowseService>,
    pub system_log_service: Arc<dyn SystemLogService>,
    pub audit_log_service: Arc<dyn AuditLogService>,
    pub operation_log_service: Arc<dyn OperationLogService>,
    pub log_retention_repo: Arc<dyn LogRetentionPolicyRepository>,
    pub notification_service: Arc<dyn NotificationService>,
    pub tenant_apply_service: Arc<dyn TenantApplyService>,
    pub stats_service: Arc<dyn StatsService>,
    pub oauth_service: Arc<dyn OAuthService>,
}

/// The users router, which will be nested under the `/users` path.
///
/// # Arguments
/// * `state` - The shared state for the application, which includes the user service.
/// *  `mw` - The middleware configuration, which can be used to apply middleware to the routes.
///
/// # Returns
/// A `Router` instance that includes the user routes.
///
pub fn router(state: BaseHttpState, mw: Arc<MiddlewareConfig>) -> Router {
    let user_router = users::router(state.clone());
    let tenant_router = tenants::router(state.clone());
    let dict_router = dicts::router(state.clone());
    let menu_router = menus::router(state.clone());
    let role_router = roles::router(state.clone());
    let perm_router = perms::router(state.clone());
    let logs_router = logs::router(state.clone());
    let storage_router = storage::router(state.clone());
    let notifications_router = notifications::router(state.clone());
    let applies_router = applies::router(state.clone());
    let stats_router = stats::router(state.clone());
    let oauth_clients_router = oauth_clients::router(state.clone());

    Router::new()
        .with_state(state.clone())
        .nest("/users", user_router)
        .nest("/tenants", tenant_router)
        .nest("/dicts", dict_router)
        .nest("/menus", menu_router)
        .nest("/roles", role_router)
        .nest("/perms", perm_router)
        .nest("/logs", logs_router)
        .nest("/storage", storage_router)
        .nest("/notifications", notifications_router)
        .nest("/applies", applies_router)
        .nest("/stats", stats_router)
        .nest("/oauth_clients", oauth_clients_router)
        .layer(middleware::from_fn_with_state(
            state,
            crate::request_logging::base_request_trace_middleware,
        ))
        .layer(middleware::from_fn_with_state(mw, interceptor))
}
