use std::sync::Arc;

use common::core::biz_error::USER_TENANT_JOIN_REQUIRED;
use domain_base::user_tenant_role::RoleWrite;
use domain_base::{
    UserTenantRole, UserTenantRoleRepository, user_tenant_role::UserTenantRolePageQuery,
};
use neocrates::{
    async_trait::async_trait,
    helper::core::snowflake::generate_sonyflake_id,
    response::error::{AppError, AppResult},
    sqlxhelper::pool::SqlxPool,
};
use sqlx::QueryBuilder;

use super::UserTenantRoleRow;

#[derive(Debug, Clone)]
pub struct SqlxUserTenantRoleRepository {
    pool: Arc<SqlxPool>,
}

impl SqlxUserTenantRoleRepository {
    pub fn new(pool: Arc<SqlxPool>) -> Self {
        Self { pool }
    }

    async fn web_scope(
        conn: &mut sqlx::PgConnection,
        operator: i64,
        session: i64,
        target: i64,
    ) -> AppResult<Option<Vec<i64>>> {
        let permissions = sqlx::query_scalar::<_, String>(
            "SELECT p.code FROM user_tenants ut
             JOIN users u ON u.id=ut.user_id AND u.status=1 AND u.deleted_at IS NULL
             JOIN tenants t ON t.id=ut.tenant_id AND t.status=1 AND t.deleted_at IS NULL
             JOIN tenants target ON target.id=$3 AND target.status=1 AND target.deleted_at IS NULL
             JOIN user_tenant_roles ur ON ur.user_tenant_id=ut.id
             JOIN roles r ON r.id=ur.role_id
             JOIN role_perms rp ON rp.role_id=r.id JOIN perms p ON p.id=rp.perm_id
             WHERE ut.user_id=$1 AND ut.tenant_id=$2 AND ut.status=1 AND ut.deleted_at IS NULL
               AND (t.expired_at IS NULL OR t.expired_at>now())
               AND (target.expired_at IS NULL OR target.expired_at>now())
               AND r.code='SUPERADMIN' AND r.is_builtin AND r.tenant_id IS NULL
               AND r.status=1 AND r.deleted_at IS NULL
               AND p.tenant_id IS NULL AND p.status=1 AND p.deleted_at IS NULL
               AND p.code IN ('BACKEND::TENANT::PAGE','BACKEND::USER::GET_ROLES','BACKEND::USER::ASSIGN_ROLES')
             FOR SHARE OF ut,u,t,target,ur,r,rp,p"
        )
        .bind(operator)
        .bind(session)
        .bind(target)
        .fetch_all(&mut *conn)
        .await
        .map_err(Self::map_sqlx_error)?;
        if permissions
            .into_iter()
            .collect::<std::collections::HashSet<_>>()
            .len()
            != 3
        {
            return Ok(None);
        }
        let ids = sqlx::query_scalar(
            "SELECT id FROM roles WHERE status=1 AND deleted_at IS NULL AND
             ((tenant_id IS NULL AND is_builtin AND code IN ('WEB::ADMIN','WEB::MEMBER','WEB::GUEST'))
              OR (tenant_id=$1 AND NOT is_builtin AND code LIKE 'WEB::CUSTOM::%'))
             ORDER BY id FOR SHARE"
        )
        .bind(target)
        .fetch_all(conn)
        .await
        .map_err(Self::map_sqlx_error)?;
        Ok(Some(ids))
    }

    fn map_sqlx_error(err: sqlx::Error) -> AppError {
        AppError::data_here(err.to_string())
    }
}

#[async_trait]
impl UserTenantRoleRepository for SqlxUserTenantRoleRepository {
    async fn create(&self, user_tenant_role: &UserTenantRole) -> AppResult<UserTenantRole> {
        let row = sqlx::query_as::<_, UserTenantRoleRow>(
            r#"
            INSERT INTO user_tenant_roles (
                id,
                user_tenant_id,
                role_id,
                created_at
            )
            VALUES ($1, $2, $3, $4)
            RETURNING
                id,
                user_tenant_id,
                role_id,
                created_at
            "#,
        )
        .bind(&user_tenant_role.id)
        .bind(&user_tenant_role.user_tenant_id)
        .bind(&user_tenant_role.role_id)
        .bind(&user_tenant_role.created_at)
        .fetch_one(self.pool.pool())
        .await
        .map_err(Self::map_sqlx_error)?;

        Ok(row.into())
    }

    async fn find_by_id(&self, id: i64) -> AppResult<Option<UserTenantRole>> {
        let row = sqlx::query_as::<_, UserTenantRoleRow>(
            r#"
            SELECT
                id,
                user_tenant_id,
                role_id,
                created_at
            FROM user_tenant_roles
            WHERE id = $1

            "#,
        )
        .bind(id)
        .fetch_optional(self.pool.pool())
        .await
        .map_err(Self::map_sqlx_error)?;

        Ok(row.map(Into::into))
    }

    async fn page(&self, query: &UserTenantRolePageQuery) -> AppResult<(Vec<UserTenantRole>, i64)> {
        let mut count_builder = QueryBuilder::new(
            r#"
            SELECT COUNT(*) AS total
            FROM user_tenant_roles
            WHERE 1 = 1

            "#,
        );

        let total: i64 = count_builder
            .build_query_scalar()
            .fetch_one(self.pool.pool())
            .await
            .map_err(Self::map_sqlx_error)?;

        let mut builder = QueryBuilder::new(
            r#"
            SELECT
                id,
                user_tenant_id,
                role_id,
                created_at
            FROM user_tenant_roles
            WHERE 1 = 1

            "#,
        );

        builder.push(" ORDER BY created_at DESC");

        if let Some(limit) = query.limit {
            builder.push(" LIMIT ");
            builder.push_bind(limit);
        }

        if let Some(offset) = query.offset {
            builder.push(" OFFSET ");
            builder.push_bind(offset);
        }

        let rows: Vec<UserTenantRoleRow> = builder
            .build_query_as()
            .fetch_all(self.pool.pool())
            .await
            .map_err(Self::map_sqlx_error)?;

        Ok((rows.into_iter().map(Into::into).collect(), total))
    }

    async fn update(&self, user_tenant_role: &UserTenantRole) -> AppResult<UserTenantRole> {
        let row = sqlx::query_as::<_, UserTenantRoleRow>(
            r#"
            UPDATE user_tenant_roles
            SET
                user_tenant_id = $2,
                role_id = $3
            WHERE id = $1
            RETURNING
                id,
                user_tenant_id,
                role_id,
                created_at
            "#,
        )
        .bind(user_tenant_role.id)
        .bind(&user_tenant_role.user_tenant_id)
        .bind(&user_tenant_role.role_id)
        .fetch_one(self.pool.pool())
        .await
        .map_err(Self::map_sqlx_error)?;

        Ok(row.into())
    }

    async fn soft_delete_batch(&self, ids: &[i64]) -> AppResult<()> {
        if ids.is_empty() {
            return Ok(());
        }

        self.hard_delete_batch(ids).await
    }

    async fn hard_delete_batch(&self, ids: &[i64]) -> AppResult<()> {
        if ids.is_empty() {
            return Ok(());
        }

        let mut builder = QueryBuilder::new("DELETE FROM user_tenant_roles WHERE id IN (");

        {
            let mut separated = builder.separated(", ");
            for id in ids {
                separated.push_bind(id);
            }
        }

        builder.push(")");
        builder
            .build()
            .execute(self.pool.pool())
            .await
            .map_err(Self::map_sqlx_error)?;

        Ok(())
    }

    async fn list_by_membership(&self, user_tenant_id: i64) -> AppResult<Vec<UserTenantRole>> {
        let rows = sqlx::query_as::<_, UserTenantRoleRow>(
            r#"
            SELECT
                id,
                user_tenant_id,
                role_id,
                created_at
            FROM user_tenant_roles
            WHERE user_tenant_id = $1
            ORDER BY created_at ASC
            "#,
        )
        .bind(user_tenant_id)
        .fetch_all(self.pool.pool())
        .await
        .map_err(Self::map_sqlx_error)?;

        Ok(rows.into_iter().map(Into::into).collect())
    }

    async fn platform_web_roles(
        &self,
        operator: i64,
        session: i64,
        target: i64,
    ) -> AppResult<Option<Vec<i64>>> {
        let mut conn = self
            .pool
            .pool()
            .acquire()
            .await
            .map_err(Self::map_sqlx_error)?;
        Self::web_scope(&mut conn, operator, session, target).await
    }

    async fn replace_for_user(
        &self,
        user_id: i64,
        tenant_id: i64,
        operator_id: i64,
        mode: RoleWrite,
        role_ids: &[i64],
    ) -> AppResult<Vec<i64>> {
        let mut tx = self
            .pool
            .pool()
            .begin()
            .await
            .map_err(Self::map_sqlx_error)?;

        // Serialize first grants across tenants, even before a membership exists.
        sqlx::query("SELECT id FROM users WHERE id = $1 AND deleted_at IS NULL FOR UPDATE")
            .bind(user_id)
            .fetch_optional(&mut *tx)
            .await
            .map_err(Self::map_sqlx_error)?
            .ok_or_else(|| AppError::not_found_here(format!("user not found: {user_id}")))?;

        let changed =
            || AppError::DataError(USER_TENANT_JOIN_REQUIRED, "membership changed".into());
        let web = if let RoleWrite::PlatformWeb { session_tenant, .. } = mode {
            let allowed = Self::web_scope(&mut tx, operator_id, session_tenant, tenant_id)
                .await?
                .ok_or(AppError::Forbidden)?;
            if role_ids.is_empty() || !role_ids.iter().all(|id| allowed.contains(id)) {
                return Err(AppError::Forbidden);
            }
            Some(allowed)
        } else {
            None
        };

        let membership = sqlx::query_scalar::<_, i64>(
            "SELECT id FROM user_tenants
             WHERE user_id = $1 AND tenant_id = $2 AND deleted_at IS NULL FOR UPDATE",
        )
        .bind(user_id)
        .bind(tenant_id)
        .fetch_optional(&mut *tx)
        .await
        .map_err(Self::map_sqlx_error)?;

        let join = match mode {
            RoleWrite::Legacy => None,
            RoleWrite::Join => Some(true),
            RoleWrite::Update => Some(false),
            RoleWrite::PlatformWeb { join, .. } => Some(join),
        };
        if join
            .is_some_and(|adding| adding == membership.is_some() || (adding && role_ids.is_empty()))
        {
            return Err(changed());
        }
        let user_tenant_id = match membership {
            Some(id) if web.is_some() => sqlx::query_scalar(
                "SELECT ut.id FROM user_tenants ut JOIN users u ON u.id=ut.user_id
                 WHERE ut.id=$1 AND ut.status=1 AND u.status=1",
            )
            .bind(id)
            .fetch_optional(&mut *tx)
            .await
            .map_err(Self::map_sqlx_error)?
            .ok_or_else(changed)?,
            Some(id) => id,
            None if web.is_some() => sqlx::query_scalar(
                "INSERT INTO user_tenants(id,user_id,tenant_id,is_default,invited_by)
                 SELECT $1,$2,$3,NOT EXISTS(SELECT 1 FROM user_tenants WHERE user_id=$2 AND deleted_at IS NULL),$4
                 FROM users WHERE id=$2 AND status=1 AND deleted_at IS NULL
                 ON CONFLICT(user_id,tenant_id) DO UPDATE SET
                    deleted_at=NULL,status=1,is_tenant_admin=false,is_default=EXCLUDED.is_default,
                    display_name=NULL,employee_no=NULL,job_title=NULL,
                    invited_by=EXCLUDED.invited_by,joined_at=now(),updated_at=now()
                 WHERE user_tenants.deleted_at IS NOT NULL RETURNING id"
            )
            .bind(generate_sonyflake_id())
            .bind(user_id)
            .bind(tenant_id)
            .bind(operator_id)
            .fetch_optional(&mut *tx)
            .await
            .map_err(Self::map_sqlx_error)?
            .ok_or_else(changed)?,
            None if role_ids.is_empty() => return Ok(Vec::new()),
            // History includes disabled, pending and soft-deleted memberships.
            None => sqlx::query_scalar::<_, i64>(
                "INSERT INTO user_tenants (id, user_id, tenant_id, is_default, invited_by)
                 SELECT $1, $2, id, TRUE, $4 FROM tenants
                 WHERE id = $3 AND deleted_at IS NULL AND status = 1
                   AND NOT EXISTS (SELECT 1 FROM user_tenants WHERE user_id = $2)
                 ON CONFLICT (user_id, tenant_id) DO NOTHING
                 RETURNING id",
            )
            .bind(generate_sonyflake_id())
            .bind(user_id)
            .bind(tenant_id)
            .bind(operator_id)
            .fetch_optional(&mut *tx)
            .await
            .map_err(Self::map_sqlx_error)?
            .ok_or_else(|| {
                AppError::DataError(
                    USER_TENANT_JOIN_REQUIRED,
                    format!("user {user_id} must join tenant {tenant_id} before role assignment"),
                )
            })?,
        };

        // Restoring a membership must not revive its former grants.
        let restrict_to = web.filter(|_| membership.is_some());
        let previous = sqlx::query_scalar(
            "DELETE FROM user_tenant_roles WHERE user_tenant_id = $1
             AND ($2::bigint[] IS NULL OR role_id=ANY($2)) RETURNING role_id",
        )
        .bind(user_tenant_id)
        .bind(restrict_to)
        .fetch_all(&mut *tx)
        .await
        .map_err(Self::map_sqlx_error)?;

        // Insert the new bindings (if any).
        for &role_id in role_ids {
            let id = generate_sonyflake_id() as i64;
            sqlx::query(
                r#"
                INSERT INTO user_tenant_roles (id, user_tenant_id, role_id, created_at)
                VALUES ($1, $2, $3, NOW())
                "#,
            )
            .bind(id)
            .bind(user_tenant_id)
            .bind(role_id)
            .execute(&mut *tx)
            .await
            .map_err(Self::map_sqlx_error)?;
        }

        tx.commit().await.map_err(Self::map_sqlx_error)?;

        Ok(previous)
    }
}
