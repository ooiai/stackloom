use std::sync::Arc;

use neocrates::{
    async_trait::async_trait,
    axum::{
        extract::{Request, State},
        middleware::Next,
        response::Response,
    },
    middlewares::{
        interceptor::interceptor as shared_interceptor,
        models::{CACHE_AUTH_TOKEN, MiddlewareConfig},
        token_store::{DynTokenStore, TokenStore, TokenStoreError},
    },
};

#[derive(Clone)]
pub(super) struct ClientSessionNamespace(pub String);

/// Namespace session reads without moving the shared role permission cache.
struct ClientTokenStore {
    inner: DynTokenStore,
    namespace: Option<String>,
}

impl ClientTokenStore {
    fn key(&self, key: &str) -> Option<String> {
        if key.starts_with(CACHE_AUTH_TOKEN) {
            self.namespace
                .as_ref()
                .map(|namespace| format!("{namespace}{key}"))
        } else {
            Some(key.to_owned())
        }
    }
}

#[async_trait]
impl TokenStore for ClientTokenStore {
    async fn get_raw(&self, key: &str) -> Result<Option<String>, TokenStoreError> {
        match self.key(key) {
            Some(key) => self.inner.get_raw(&key).await,
            None => Ok(None),
        }
    }

    async fn set_raw(
        &self,
        key: &str,
        value: &str,
        ttl: Option<u64>,
    ) -> Result<(), TokenStoreError> {
        let key = self
            .key(key)
            .ok_or_else(|| TokenStoreError::Backend("missing session client".into()))?;
        self.inner.set_raw(&key, value, ttl).await
    }

    async fn delete(&self, key: &str) -> Result<bool, TokenStoreError> {
        match self.key(key) {
            Some(key) => self.inner.delete(&key).await,
            None => Ok(false),
        }
    }
}

pub async fn interceptor(
    State(config): State<Arc<MiddlewareConfig>>,
    request: Request,
    next: Next,
) -> Response {
    // Missing client means no session reads, including query-token requests;
    // original public-route, permission and enable_auth policies remain intact.
    let namespace = request.extensions().get::<ClientSessionNamespace>();
    let scoped = MiddlewareConfig {
        token_store: Arc::new(ClientTokenStore {
            inner: config.token_store.clone(),
            namespace: namespace.map(|namespace| namespace.0.clone()),
        }),
        ignore_urls: config.ignore_urls.clone(),
        pms_ignore_urls: config.pms_ignore_urls.clone(),
        prefix: config.prefix.clone(),
        auth_basics: config.auth_basics.clone(),
        enable_auth: config.enable_auth,
    };
    shared_interceptor(State(Arc::new(scoped)), request, next).await
}

#[cfg(test)]
mod tests {
    use super::*;
    use neocrates::middlewares::{models::CACHE_PERMS, token_store::default_in_memory_store};
    use neocrates::tokio;

    #[neocrates::tokio::test]
    async fn session_keys_are_isolated_but_permission_keys_are_shared() {
        let inner = default_in_memory_store();
        let web = ClientTokenStore {
            inner: inner.clone(),
            namespace: Some(":client:3:web".into()),
        };
        let h5 = ClientTokenStore {
            inner: inner.clone(),
            namespace: Some(":client:2:h5".into()),
        };
        let missing = ClientTokenStore {
            inner: inner.clone(),
            namespace: None,
        };
        let token_key = format!("{CACHE_AUTH_TOKEN}opaque");
        inner.set_raw(&token_key, "legacy", None).await.unwrap();
        assert!(missing.get_raw(&token_key).await.unwrap().is_none());
        assert!(web.get_raw(&token_key).await.unwrap().is_none());
        web.set_raw(&token_key, "web", None).await.unwrap();
        assert!(h5.get_raw(&token_key).await.unwrap().is_none());
        h5.set_raw(&token_key, "h5", None).await.unwrap();
        h5.delete(&token_key).await.unwrap();
        assert_eq!(
            web.get_raw(&token_key).await.unwrap().as_deref(),
            Some("web")
        );
        let perms = format!("{CACHE_PERMS}1");
        inner.set_raw(&perms, "permissions", None).await.unwrap();
        assert_eq!(
            web.get_raw(&perms).await.unwrap(),
            h5.get_raw(&perms).await.unwrap()
        );
        assert_eq!(
            web.get_raw(&perms).await.unwrap().as_deref(),
            Some("permissions")
        );
    }
}
