use neocrates::{async_trait::async_trait, response::error::AppResult};
use std::collections::BTreeMap;

#[derive(Clone, Copy)]
pub struct MenuScope {
    pub operator: i64,
    pub tenant: i64,
    pub menu: i64,
}

pub struct MenuAction {
    pub id: i64,
    pub directory_id: i64,
    pub group: String,
    pub name: String,
    pub code: String,
    pub method: String,
    pub action: String,
    // None means unlinked. Some(false) is an optional action.
    pub required: Option<bool>,
}

pub struct MenuCatalog {
    pub directory_id: Option<i64>,
    pub actions: Vec<MenuAction>,
}

#[derive(Clone, Default, PartialEq, Eq, Hash)]
pub struct MenuLinks {
    pub directory_id: Option<i64>,
    pub items: BTreeMap<i64, bool>,
}

pub enum MenuSave {
    Preview,
    Confirm(Option<String>),
}

pub struct MenuImpact {
    pub role_ids: Vec<i64>,
    pub added: usize,
    pub removed: usize,
    pub confirmation: String,
}

#[async_trait]
pub trait MenuPermService: Send + Sync {
    async fn catalog(&self, scope: MenuScope) -> AppResult<MenuCatalog>;
    async fn replace(
        &self,
        scope: MenuScope,
        expected: MenuLinks,
        links: MenuLinks,
        mode: MenuSave,
    ) -> AppResult<MenuImpact>;
}
