use super::SqlxRoleRepository as Repo;
use common::core::biz_error::MENU_LINKS_CHANGED;
use domain_base::role::{AssignRoleMenusCmd, MenuGrantActor, RoleMenuAction};
use neocrates::{
    helper::core::snowflake::generate_sonyflake_id,
    response::error::{AppError, AppResult},
};
use sqlx::PgConnection;
use std::collections::{BTreeMap, BTreeSet};

// Menu access alone cannot authorize reading or changing a role's permissions.
pub(super) async fn allowed(
    conn: &mut PgConnection,
    actor: MenuGrantActor,
    role: i64,
    write: bool,
) -> AppResult<bool> {
    let path = if write {
        "/base/roles/assign_perms"
    } else {
        "/base/roles/get_perms"
    };
    sqlx::query_scalar(
        "SELECT EXISTS (
            SELECT 1 FROM user_tenants ut
            JOIN user_tenant_roles ur ON ur.user_tenant_id = ut.id
            JOIN roles r ON r.id = ur.role_id AND (r.tenant_id IS NULL OR r.tenant_id = ut.tenant_id)
            JOIN role_perms rp ON rp.role_id = r.id
            JOIN perms p ON p.id = rp.perm_id AND p.tenant_id IS NULL
            JOIN roles target ON target.id = $3 AND target.deleted_at IS NULL
            WHERE ut.user_id = $1 AND ut.tenant_id = $2 AND ut.status = 1 AND ut.deleted_at IS NULL
              AND r.status = 1 AND r.deleted_at IS NULL AND p.status = 1 AND p.deleted_at IS NULL
              AND p.action = $4 AND p.method = 'POST'
              AND (target.tenant_id IS NULL OR target.tenant_id = $2
                   OR (r.tenant_id IS NULL AND r.is_builtin AND r.code = 'SUPERADMIN'))
        )",
    )
    .bind(actor.user_id).bind(actor.tenant_id).bind(role).bind(path)
    .fetch_one(conn).await.map_err(Repo::map_sqlx_error)
}

pub(super) async fn actions(
    conn: &mut PgConnection,
    role: i64,
    menus: Option<&[i64]>,
) -> AppResult<Vec<RoleMenuAction>> {
    let rows: Vec<(i64, i64, String, String, bool, bool)> = sqlx::query_as(concat!(
        include_str!("../../menu_perm/trees.sql"),
        include_str!("menu_actions.sql")
    ))
    .bind(role)
    .bind(menus)
    .fetch_all(conn)
    .await
    .map_err(Repo::map_sqlx_error)?;
    Ok(rows
        .into_iter()
        .map(
            |(menu_id, perm_id, name, code, required, assigned)| RoleMenuAction {
                menu_id,
                perm_id,
                name,
                code,
                required,
                assigned,
            },
        )
        .collect())
}

// Use the same active directory and operation checks as menu assignment.
// On writes the caller already holds the role lock. Lock menus in ID order
// so their bindings cannot change before the permission replacement commits.
pub(super) async fn required_by_menu(
    conn: &mut PgConnection,
    role: i64,
) -> AppResult<BTreeMap<i64, Vec<String>>> {
    let menus: BTreeMap<i64, String> = sqlx::query_as(
        "SELECT m.id, m.name FROM menus m JOIN role_menus rm ON rm.menu_id = m.id
         WHERE rm.role_id = $1 ORDER BY m.id FOR SHARE OF m",
    )
    .bind(role)
    .fetch_all(&mut *conn)
    .await
    .map_err(Repo::map_sqlx_error)?
    .into_iter()
    .collect();
    let mut required = BTreeMap::<i64, Vec<String>>::new();
    if menus.is_empty() {
        return Ok(required);
    }
    let ids: Vec<_> = menus.keys().copied().collect();
    for action in actions(conn, role, Some(&ids)).await? {
        if action.required {
            required
                .entry(action.perm_id)
                .or_default()
                .push(menus[&action.menu_id].clone());
        }
    }
    Ok(required)
}

pub(super) async fn lock_role(conn: &mut PgConnection, role: i64) -> AppResult<()> {
    sqlx::query("SELECT id FROM roles WHERE id = $1 AND deleted_at IS NULL FOR UPDATE")
        .bind(role)
        .fetch_optional(conn)
        .await
        .map_err(Repo::map_sqlx_error)?
        .ok_or(AppError::Forbidden)?;
    Ok(())
}

pub(super) async fn apply(conn: &mut PgConnection, cmd: &AssignRoleMenusCmd) -> AppResult<()> {
    lock_role(conn, cmd.role_id).await?;
    // Lock both old and new bindings before calculating the permission delta.
    let menus = sqlx::query_scalar::<_, i64>(
        "SELECT id FROM menus
         WHERE id = ANY($1) OR id IN (SELECT menu_id FROM role_menus WHERE role_id = $2)
         ORDER BY id FOR SHARE",
    )
    .bind(&cmd.menu_ids)
    .bind(cmd.role_id)
    .fetch_all(&mut *conn)
    .await
    .map_err(Repo::map_sqlx_error)?;
    let selected: BTreeSet<_> = cmd.menu_ids.iter().copied().collect();
    // A concurrent deletion may have committed while we waited for the menu locks.
    if selected.iter().any(|id| menus.binary_search(id).is_err()) {
        return Err(AppError::DataError(
            MENU_LINKS_CHANGED,
            "menu no longer exists".into(),
        ));
    }
    let mut linked = BTreeMap::new();
    let mut remove = BTreeSet::new();
    for a in actions(conn, cmd.role_id, Some(&menus)).await? {
        if !selected.contains(&a.menu_id) {
            if a.assigned {
                remove.insert(a.perm_id);
            }
            continue;
        }
        let entry = linked.entry(a.perm_id).or_insert((false, a.assigned));
        entry.0 |= a.required;
    }
    let mut add = Vec::new();
    // A retained menu can still require or explicitly opt out of a shared action.
    remove.retain(|id| !linked.contains_key(id));
    let mut choices = BTreeMap::new();
    if let Some(items) = &cmd.actions {
        for item in items {
            if !linked.contains_key(&item.perm_id) || choices.insert(item.perm_id, item).is_some() {
                return Err(AppError::Forbidden);
            }
        }
    }
    for (id, (required, assigned)) in linked {
        let checked = match choices.get(&id) {
            Some(item) if item.required == required && item.assigned == assigned => item.checked,
            None if cmd.actions.is_none() => assigned,
            _ => {
                return Err(AppError::DataError(
                    MENU_LINKS_CHANGED,
                    "stale menu grants".into(),
                ));
            }
        };
        match (assigned, required || checked) {
            (false, true) => add.push(id),
            (true, false) => {
                remove.insert(id);
            }
            _ => {}
        }
    }
    if add.is_empty() && remove.is_empty() {
        return Ok(());
    }
    if !allowed(conn, cmd.actor, cmd.role_id, true).await? {
        return Err(AppError::Forbidden);
    }
    sqlx::query("DELETE FROM role_perms WHERE role_id = $1 AND perm_id = ANY($2)")
        .bind(cmd.role_id)
        .bind(Vec::from_iter(remove))
        .execute(&mut *conn)
        .await
        .map_err(Repo::map_sqlx_error)?;
    let ids: Vec<i64> = add.iter().map(|_| generate_sonyflake_id() as i64).collect();
    sqlx::query(
        "INSERT INTO role_perms (id, role_id, perm_id)
         SELECT id, $1, perm_id FROM unnest($2::bigint[], $3::bigint[]) AS changes(id, perm_id)",
    )
    .bind(cmd.role_id)
    .bind(ids)
    .bind(add)
    .execute(conn)
    .await
    .map_err(Repo::map_sqlx_error)?;
    Ok(())
}
