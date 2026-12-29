use common::core::biz_error::PERM_DELETE_CHANGED;
use domain_base::perm::{DeletePerms, PermDeletion};
use neocrates::response::error::{AppError, AppResult};
use sqlx::PgConnection;
use std::{
    collections::BTreeSet,
    hash::{DefaultHasher, Hash, Hasher},
};

fn changed() -> AppError {
    AppError::DataError(
        PERM_DELETE_CHANGED,
        "permission deletion changed, preview again".into(),
    )
}

fn db(err: sqlx::Error) -> AppError {
    if err.as_database_error().and_then(|e| e.code()).as_deref() == Some("55P03") {
        changed()
    } else {
        AppError::data_here(err.to_string())
    }
}

pub(super) async fn apply(conn: &mut PgConnection, cmd: &DeletePerms) -> AppResult<PermDeletion> {
    if cmd.ids.is_empty() || (cmd.cascade && cmd.ids.len() != 1) {
        return Err(AppError::ValidationError(
            "invalid permission selection".into(),
        ));
    }
    // Lock the entire selection first. New child and grant writes take a key-share lock.
    let nodes: Vec<(i64, Option<i64>, String, String)> = sqlx::query_as(
        "WITH RECURSIVE targets(id) AS (
            SELECT id FROM perms WHERE id = ANY($1) AND deleted_at IS NULL
            UNION
            SELECT p.id FROM perms p JOIN targets t ON p.parent_id = t.id
            WHERE $2 AND p.deleted_at IS NULL
         )
         SELECT p.id, p.parent_id, p.code, p.name FROM perms p JOIN targets t ON p.id = t.id
         ORDER BY p.id FOR UPDATE OF p NOWAIT",
    )
    .bind(&cmd.ids)
    .bind(cmd.cascade)
    .fetch_all(&mut *conn)
    .await
    .map_err(db)?;
    let ids: Vec<_> = nodes.iter().map(|n| n.0).collect();
    if cmd.ids.iter().any(|id| ids.binary_search(id).is_err()) {
        return Err(AppError::not_found_here("permission not found".to_string()));
    }
    let children: bool = sqlx::query_scalar(
        "SELECT EXISTS(SELECT 1 FROM perms WHERE parent_id = ANY($1)
         AND deleted_at IS NULL AND (NOT $2 OR NOT (id = ANY($1))))",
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
            AppError::ValidationError("permission still has children".into())
        });
    }

    // Take the same snapshots for the dialog and the confirmed request. NOWAIT
    // avoids waiting for an editor that has already locked a menu or a role.
    let directories: Vec<(i64, i64)> = sqlx::query_as(
        "SELECT menu_id, directory_id FROM menu_perm_directories
         WHERE directory_id = ANY($1) ORDER BY menu_id FOR UPDATE NOWAIT",
    )
    .bind(&ids)
    .fetch_all(&mut *conn)
    .await
    .map_err(db)?;
    let links: Vec<(i64, i64, bool)> = sqlx::query_as(
        "SELECT menu_id, perm_id, is_required FROM menu_perms
         WHERE perm_id = ANY($1) ORDER BY menu_id, perm_id FOR UPDATE NOWAIT",
    )
    .bind(&ids)
    .fetch_all(&mut *conn)
    .await
    .map_err(db)?;
    let grants: Vec<(i64, i64)> = sqlx::query_as(
        "SELECT rp.role_id, rp.perm_id FROM role_perms rp JOIN roles r ON r.id = rp.role_id
         WHERE rp.perm_id = ANY($1) ORDER BY rp.role_id, rp.perm_id FOR UPDATE OF r, rp NOWAIT",
    )
    .bind(&ids)
    .fetch_all(&mut *conn)
    .await
    .map_err(db)?;
    let roles: BTreeSet<_> = grants.iter().map(|g| g.0).collect();

    let mut hash = DefaultHasher::new();
    (
        cmd.operator,
        cmd.tenant,
        cmd.cascade,
        &nodes,
        &directories,
        &links,
        &grants,
        &roles,
    )
        .hash(&mut hash);
    let confirmation = format!("{:016x}", hash.finish());
    if let Some(token) = &cmd.confirmation {
        if token != &confirmation {
            return Err(changed());
        }
        // Directory references use RESTRICT. Action links cascade when perms are deleted.
        for sql in [
            "DELETE FROM menu_perm_directories WHERE directory_id = ANY($1)",
            "DELETE FROM role_perms WHERE perm_id = ANY($1)",
            "DELETE FROM perms WHERE id = ANY($1)",
        ] {
            sqlx::query(sql)
                .bind(&ids)
                .execute(&mut *conn)
                .await
                .map_err(db)?;
        }
    }
    let menus: BTreeSet<_> = directories
        .iter()
        .map(|d| d.0)
        .chain(links.iter().map(|l| l.0))
        .collect();
    let required: BTreeSet<_> = links.iter().filter(|l| l.2).map(|l| l.0).collect();
    Ok(PermDeletion {
        permissions: ids.len(),
        menus: menus.len(),
        required_menus: required.len(),
        role_ids: roles.into_iter().collect(),
        removed: grants.len(),
        confirmation,
    })
}
