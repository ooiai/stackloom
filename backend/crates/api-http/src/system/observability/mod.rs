mod handlers;
mod resp;
use super::SysHttpState;
use neocrates::axum::{Router, routing::post};

pub fn router(state: SysHttpState) -> Router {
    Router::new()
        .route("/status", post(handlers::status))
        .with_state(state)
}
