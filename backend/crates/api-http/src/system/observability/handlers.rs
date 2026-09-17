use super::resp::StatusResp;
use crate::system::SysHttpState;
use neocrates::{
    axum::{Extension, Json, extract::State},
    middlewares::models::AuthModel,
    response::error::{AppError, AppResult},
};

pub async fn status(
    State(state): State<SysHttpState>,
    Extension(auth): Extension<AuthModel>,
) -> AppResult<Json<StatusResp>> {
    // Additional platform boundary, even if a tenant can assign menu/URI permissions.
    if !state.cfg.observability.allows(auth.uid) {
        return Err(AppError::Forbidden);
    }
    Ok(Json(state.observability_service.status().await.into()))
}
