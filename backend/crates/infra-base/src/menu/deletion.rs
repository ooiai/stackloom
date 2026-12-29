use common::core::biz_error::MENU_LINKS_CHANGED;
use domain_base::menu::{DeleteMenus, MenuDeletion};
use neocrates::response::error::{AppError, AppResult};
use sqlx::PgConnection;
use std::{
    collections::BTreeSet,
    hash::{DefaultHasher, Hash, Hasher},
};

fn changed() -> AppError {
    AppError::DataError(
        MENU_LINKS_CHANGED,
        "menu deletion changed, preview again".into(),
    )
}

fn db(err: sqlx::Error) -> AppError {
    if err.as_database_error().and_then(|e| e.code()).as_deref() == Some("55P03") {
        changed()
    } else {
        AppError::data_here(err.to_string())
    }
}

pub(super) async fn apply(conn: &mut PgConnection, cmd: &DeleteMenus) -> AppResult<MenuDeletion> {
    if cmd.ids.is_empty() || (cmd.cascade && cmd.ids.len() != 1) {
        return Err(AppError::ValidationError("invalid menu selection".into()));
    }
    // Lock the complete selection before inspecting grants. New children take a key-share lock.
    let nodes: Vec<(i64, Option<i64>, String, String)> = sqlx::query_as(
        "WITH RECURSIVE targets(id) AS (
            SELECT id FROM menus WHERE id=ANY($1) AND deleted_at IS NULL
            UNION
            SELECT m.id FROM menus m JOIN targets t ON m.parent_id=t.id
            WHERE $2 AND m.deleted_at IS NULL
         )
         SELECT m.id,m.parent_id,m.code,m.name FROM menus m JOIN targets t ON m.id=t.id
         ORDER BY m.id FOR UPDATE OF m NOWAIT",
    )
    .bind(&cmd.ids)
    .bind(cmd.cascade)
    .fetch_all(&mut *conn)
    .await
    .map_err(db)?;
    let ids: Vec<_> = nodes.iter().map(|n| n.0).collect();
    if cmd.ids.iter().any(|id| ids.binary_search(id).is_err()) {
        return Err(AppError::not_found_here("menu not found".to_string()));
    }
    let children: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM menus WHERE parent_id=ANY($1)
         AND deleted_at IS NULL AND (NOT $2 OR NOT (id=ANY($1))))",
    )
    .bind(&ids)
    .bind(cmd.cascade)
    .fetch_one(&mut *conn)
    .await
    .map_err(db)?;
    if children {
        return Err(if cmd.cascade {
            changed()
        } else {
            AppError::ValidationError("menu still has children".into())
        });
    }
    // Role editors lock in the opposite order. Fail fast instead of waiting on them.
    let bindings: Vec<(i64, i64)> = sqlx::query_as(
        "SELECT rm.role_id,rm.menu_id FROM role_menus rm JOIN roles r ON r.id=rm.role_id
         WHERE rm.menu_id=ANY($1) ORDER BY rm.role_id,rm.menu_id FOR UPDATE OF r,rm NOWAIT",
    )
    .bind(&ids)
    .fetch_all(&mut *conn)
    .await
    .map_err(db)?;
    let roles: BTreeSet<_> = bindings.iter().map(|b| b.0).collect();

    let grants: Vec<(i64, i64)> = sqlx::query_as(include_str!("deletion.sql"))
        .bind(&ids)
        .fetch_all(&mut *conn)
        .await
        .map_err(db)?;
    let mut hash = DefaultHasher::new();
    (
        cmd.operator,
        cmd.tenant,
        cmd.cascade,
        &nodes,
        &bindings,
        &roles,
        &grants,
    )
        .hash(&mut hash);
    let confirmation = format!("{:016x}", hash.finish());
    if let Some(token) = &cmd.confirmation {
        if token != &confirmation {
            return Err(changed());
        }
        if !grants.is_empty() {
            let (rs, ps): (Vec<_>, Vec<_>) = grants.iter().copied().unzip();
            sqlx::query(
                "DELETE FROM role_perms rp USING unnest($1::bigint[], $2::bigint[]) d(r,p)
                         WHERE rp.role_id=d.r AND rp.perm_id=d.p",
            )
            .bind(rs)
            .bind(ps)
            .execute(&mut *conn)
            .await
            .map_err(db)?;
        }
        sqlx::query("DELETE FROM role_menus WHERE menu_id=ANY($1)")
            .bind(&ids)
            .execute(&mut *conn)
            .await
            .map_err(db)?;
        // Foreign keys cascade to menu_perms and menu_perm_directories.
        sqlx::query("DELETE FROM menus WHERE id=ANY($1)")
            .bind(&ids)
            .execute(&mut *conn)
            .await
            .map_err(db)?;
    }
    Ok(MenuDeletion {
        menus: ids.len(),
        role_ids: roles.into_iter().collect(),
        removed: grants.len(),
        confirmation,
    })
}
