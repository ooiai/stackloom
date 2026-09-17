pub mod handlers;
pub mod req;
pub mod resp;

#[cfg(test)]
mod tests;

use crate::system::SysHttpState;
use neocrates::axum::{Router, routing::post};

pub fn router(state: SysHttpState) -> Router {
    Router::new()
        .route("/metrics", post(handlers::metrics))
        .with_state(state.clone())
        .merge(
            Router::new()
                .route("/cluster_metrics", post(handlers::cluster_metrics))
                .with_state(state.cluster_monitor_service),
        )
}
