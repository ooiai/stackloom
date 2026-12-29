mod repo;
mod sync;

use domain_base::menu_perm::{
    MenuCatalog, MenuImpact, MenuLinks, MenuPermService, MenuSave, MenuScope,
};
use neocrates::{async_trait::async_trait, response::error::AppResult, sqlxhelper::pool::SqlxPool};
use std::sync::Arc;

pub struct MenuPermServiceImpl(pub Arc<SqlxPool>);

#[async_trait]
impl MenuPermService for MenuPermServiceImpl {
    async fn catalog(&self, scope: MenuScope) -> AppResult<MenuCatalog> {
        let mut tx = self.0.pool().begin().await.map_err(repo::db)?;
        let (directory_id, rows) = repo::load(&mut tx, scope, false).await?;
        tx.commit().await.map_err(repo::db)?;
        Ok(MenuCatalog {
            directory_id,
            actions: rows.into_iter().map(|row| row.action).collect(),
        })
    }

    async fn replace(
        &self,
        scope: MenuScope,
        expected: MenuLinks,
        links: MenuLinks,
        mode: MenuSave,
    ) -> AppResult<MenuImpact> {
        let mut tx = self.0.pool().begin().await.map_err(repo::db)?;
        let (directory_id, rows) = repo::load(&mut tx, scope, true).await?;
        let preview = matches!(mode, MenuSave::Preview);
        repo::replace(
            &mut tx,
            scope.menu,
            directory_id,
            rows,
            &expected,
            links.clone(),
            preview,
        )
        .await?;
        let impact = sync::apply(&mut tx, scope, &expected, &links, mode).await?;
        tx.commit().await.map_err(repo::db)?;
        Ok(impact)
    }
}
