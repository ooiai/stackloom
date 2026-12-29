use super::repo::db;
use common::core::biz_error::MENU_LINKS_CHANGED;
use domain_base::menu_perm::{MenuImpact, MenuLinks, MenuSave, MenuScope};
use neocrates::{
    helper::core::snowflake::generate_sonyflake_id,
    response::error::{AppError, AppResult},
};
use sqlx::PgConnection;
use std::{
    collections::BTreeSet,
    hash::{DefaultHasher, Hash, Hasher},
};

fn stale() -> AppError {
    AppError::DataError(
        MENU_LINKS_CHANGED,
        "role grants changed, preview again".into(),
    )
}

pub(super) async fn apply(
    conn: &mut PgConnection,
    scope: MenuScope,
    old: &MenuLinks,
    new: &MenuLinks,
    mode: MenuSave,
) -> AppResult<MenuImpact> {
    // Role editors lock role then menu. We hold the menu, so never wait on a role.
    let assigned: Vec<i64> = sqlx::query_scalar(
        "SELECT r.id FROM roles r JOIN role_menus rm ON rm.role_id = r.id
         WHERE rm.menu_id = $1 AND r.deleted_at IS NULL ORDER BY r.id FOR UPDATE OF r NOWAIT",
    )
    .bind(scope.menu)
    .fetch_all(&mut *conn)
    .await
    .map_err(|err| {
        if err.as_database_error().and_then(|e| e.code()).as_deref() == Some("55P03") {
            stale()
        } else {
            db(err)
        }
    })?;
    let required: Vec<_> = new
        .items
        .iter()
        .filter_map(|(&p, &v)| v.then_some(p))
        .collect();
    let unlinked: Vec<_> = old
        .items
        .keys()
        .filter(|p| !new.items.contains_key(p))
        .copied()
        .collect();
    let changes: Vec<(i64, i64, bool)> = sqlx::query_as(concat!(
        include_str!("trees.sql"),
        include_str!("changes.sql")
    ))
    .bind(&assigned)
    .bind(required)
    .bind(unlinked)
    .bind(scope.menu)
    .fetch_all(&mut *conn)
    .await
    .map_err(db)?;
    let roles: BTreeSet<_> = changes.iter().map(|c| c.0).collect();
    // Bind the confirmation to this operator, selection and exact grant delta.
    let mut hash = DefaultHasher::new();
    (
        scope.operator,
        scope.tenant,
        scope.menu,
        old,
        new,
        &changes,
        &roles,
    )
        .hash(&mut hash);
    let confirmation = format!("{:016x}", hash.finish());
    let added = changes.iter().filter(|c| c.2).count();
    if let MenuSave::Confirm(token) = mode {
        if (token.is_some() || !changes.is_empty()) && token.as_ref() != Some(&confirmation) {
            return Err(stale());
        }
        for batch in changes.chunks(1024) {
            let (grant, revoke): (Vec<_>, Vec<_>) = batch.iter().copied().partition(|c| c.2);
            if !grant.is_empty() {
                let ids: Vec<_> = grant
                    .iter()
                    .map(|_| generate_sonyflake_id() as i64)
                    .collect();
                let (rs, ps): (Vec<_>, Vec<_>) = grant.iter().map(|c| (c.0, c.1)).unzip();
                sqlx::query(
                    "INSERT INTO role_perms (id, role_id, perm_id)
                             SELECT * FROM unnest($1::bigint[], $2::bigint[], $3::bigint[])",
                )
                .bind(ids)
                .bind(rs)
                .bind(ps)
                .execute(&mut *conn)
                .await
                .map_err(db)?;
            }
            if !revoke.is_empty() {
                let (rs, ps): (Vec<_>, Vec<_>) = revoke.iter().map(|c| (c.0, c.1)).unzip();
                sqlx::query(
                    "DELETE FROM role_perms rp USING unnest($1::bigint[], $2::bigint[]) d(r,p)
                             WHERE rp.role_id = d.r AND rp.perm_id = d.p",
                )
                .bind(rs)
                .bind(ps)
                .execute(&mut *conn)
                .await
                .map_err(db)?;
            }
        }
    }
    Ok(MenuImpact {
        role_ids: roles.into_iter().collect(),
        added,
        removed: changes.len() - added,
        confirmation,
    })
}
