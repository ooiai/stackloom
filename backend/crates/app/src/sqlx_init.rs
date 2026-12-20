use std::sync::Arc;

use common::config::env_config;
use neocrates::sqlxhelper::pool::SqlxPool;
use neocrates::tracing;

pub struct SqlxInit;

impl SqlxInit {
    pub async fn init(config: env_config::DatabaseConfig) -> Arc<SqlxPool> {
        let pool: Arc<SqlxPool> = Arc::new(
            SqlxPool::new(&config.url, config.max_size as u32)
                .await
                .unwrap_or_else(|_| panic!("Failed to create SQLx pool")),
        );
        pool.health_check()
            .await
            .unwrap_or_else(|_| panic!("SQLx pool health check failed"));
        tracing::info!("SQLx pool initialized successfully");
        pool
    }
}
