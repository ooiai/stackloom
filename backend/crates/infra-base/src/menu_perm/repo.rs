use common::core::biz_error::MENU_LINKS_CHANGED;
use domain_base::menu_perm::{MenuAction, MenuLinks, MenuScope};
use neocrates::{
    helper::core::snowflake::generate_sonyflake_id,
    response::error::{AppError, AppResult},
};
use sqlx::{PgConnection, Row};

pub(super) fn db(err: sqlx::Error) -> AppError {
    AppError::data_here(err.to_string())
}

pub(super) struct Entry {
    pub action: MenuAction,
    sort: i32,
}

pub(super) async fn load(
    conn: &mut PgConnection,
    scope: MenuScope,
    write: bool,
) -> AppResult<(Option<i64>, Vec<Entry>)> {
    let code = if write {
        "BACKEND:MENU:SAVE_PERMS"
    } else {
        "BACKEND:MENU:GET_PERMS"
    };
    sqlx::query(
        "SELECT ut.id FROM user_tenants ut
         JOIN users u ON u.id = ut.user_id AND u.status = 1 AND u.deleted_at IS NULL
         JOIN tenants t ON t.id = ut.tenant_id AND t.status = 1 AND t.deleted_at IS NULL
         JOIN user_tenant_roles ur ON ur.user_tenant_id = ut.id
         JOIN roles r ON r.id = ur.role_id
         JOIN role_perms rp ON rp.role_id = r.id JOIN perms p ON p.id = rp.perm_id
         WHERE ut.user_id = $1 AND ut.tenant_id = $2 AND ut.status = 1 AND ut.deleted_at IS NULL
           AND r.tenant_id IS NULL AND r.is_builtin AND r.code = 'SUPERADMIN'
           AND r.status = 1 AND r.deleted_at IS NULL
           AND p.tenant_id IS NULL AND p.code = $3 AND p.status = 1 AND p.deleted_at IS NULL
         FOR SHARE OF ut, ur, r, rp, p",
    )
    .bind(scope.operator)
    .bind(scope.tenant)
    .bind(code)
    .fetch_optional(&mut *conn)
    .await
    .map_err(db)?
    .ok_or(AppError::Forbidden)?;

    // Serialize editors on the page, even when it has no links yet.
    let lock = if write { "FOR UPDATE" } else { "FOR SHARE" };
    sqlx::query(sqlx::AssertSqlSafe(format!(
        "SELECT id FROM menus WHERE id = $1 AND menu_type = 2 AND tenant_id IS NULL
         AND status = 1 AND deleted_at IS NULL {lock}"
    )))
    .bind(scope.menu)
    .fetch_optional(&mut *conn)
    .await
    .map_err(db)?
    .ok_or(AppError::Forbidden)?;

    let directory = sqlx::query_scalar::<_, i64>(
        "SELECT directory_id FROM menu_perm_directories WHERE menu_id = $1",
    )
    .bind(scope.menu)
    .fetch_optional(&mut *conn)
    .await
    .map_err(db)?;
    let rows = sqlx::query(include_str!("catalog.sql"))
        .bind(scope.menu)
        .bind(directory)
        .try_map(|r: sqlx::postgres::PgRow| {
            Ok(Entry {
                action: MenuAction {
                    id: r.try_get("id")?,
                    directory_id: r.try_get("directory_id")?,
                    group: r.try_get("group_name")?,
                    name: r.try_get("name")?,
                    code: r.try_get("code")?,
                    method: r.try_get("method")?,
                    action: r.try_get("action")?,
                    required: r.try_get("is_required")?,
                },
                sort: r.try_get("sort")?,
            })
        })
        .fetch_all(conn)
        .await
        .map_err(db)?;
    Ok((directory, rows))
}

pub(super) async fn replace(
    conn: &mut PgConnection,
    menu: i64,
    directory: Option<i64>,
    rows: Vec<Entry>,
    expected: &MenuLinks,
    mut links: MenuLinks,
    preview: bool,
) -> AppResult<()> {
    let current: std::collections::BTreeMap<_, _> = rows
        .iter()
        .filter_map(|e| e.action.required.map(|v| (e.action.id, v)))
        .collect();
    if directory != expected.directory_id || current != expected.items {
        return Err(AppError::DataError(
            MENU_LINKS_CHANGED,
            "stale menu permissions".into(),
        ));
    }
    if let Some(target) = links.directory_id
        && !rows.iter().any(|e| e.action.directory_id == target)
    {
        return Err(AppError::Forbidden);
    }
    let mut remove = vec![];
    let mut ids = vec![];
    let mut perms = vec![];
    let mut required = vec![];
    let mut sorts = vec![];
    for entry in rows {
        if Some(entry.action.directory_id) != links.directory_id {
            continue;
        }
        let id = entry.action.id;
        match links.items.remove(&id) {
            None if entry.action.required.is_some() => remove.push(id),
            Some(flag) if entry.action.required != Some(flag) => {
                ids.push(generate_sonyflake_id() as i64);
                perms.push(id);
                required.push(flag);
                sorts.push(entry.sort);
            }
            _ => {}
        }
    }
    if !links.items.is_empty() {
        return Err(AppError::Forbidden);
    }
    if preview {
        return Ok(());
    }
    if directory != links.directory_id {
        // An explicit rebind replaces all old links, including inactive ones.
        sqlx::query("DELETE FROM menu_perms WHERE menu_id = $1")
            .bind(menu)
            .execute(&mut *conn)
            .await
            .map_err(db)?;
        if let Some(target) = links.directory_id {
            sqlx::query(
                "INSERT INTO menu_perm_directories (menu_id, directory_id) VALUES ($1, $2)
                ON CONFLICT (menu_id) DO UPDATE SET directory_id = EXCLUDED.directory_id",
            )
            .bind(menu)
            .bind(target)
            .execute(&mut *conn)
            .await
            .map_err(db)?;
        } else {
            sqlx::query("DELETE FROM menu_perm_directories WHERE menu_id = $1")
                .bind(menu)
                .execute(&mut *conn)
                .await
                .map_err(db)?;
        }
    } else if !remove.is_empty() {
        sqlx::query("DELETE FROM menu_perms WHERE menu_id = $1 AND perm_id = ANY($2)")
            .bind(menu)
            .bind(remove)
            .execute(&mut *conn)
            .await
            .map_err(db)?;
    }
    if !ids.is_empty() {
        sqlx::query(
            "INSERT INTO menu_perms (id, menu_id, perm_id, is_required, sort)
             SELECT id, $1, perm, flag, sort FROM unnest($2::bigint[], $3::bigint[], $4::bool[], $5::int[])
               AS items(id, perm, flag, sort)
             ON CONFLICT (menu_id, perm_id) DO UPDATE SET is_required = EXCLUDED.is_required",
        ).bind(menu).bind(ids).bind(perms).bind(required).bind(sorts).execute(conn).await.map_err(db)?;
    }
    Ok(())
}
