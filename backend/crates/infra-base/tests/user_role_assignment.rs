use std::sync::Arc;

use common::core::biz_error::USER_TENANT_JOIN_REQUIRED;
use domain_base::UserTenantRoleRepository;
use infra_base::SqlxUserTenantRoleRepository;
use neocrates::{response::error::AppError, sqlxhelper::pool::SqlxPool, tokio};

#[tokio::test]
#[ignore = "requires isolated STACKLOOM_TEST_DATABASE_URL"]
async fn first_grant_joins_only_users_without_membership_history() {
    let url = std::env::var("STACKLOOM_TEST_DATABASE_URL").unwrap();
    // One session keeps the fixture and all repository calls on temporary tables.
    let pool = Arc::new(SqlxPool::new(&url, 1).await.unwrap());
    let db = pool.pool();
    sqlx::raw_sql(
        "SET search_path TO pg_temp;
         CREATE TEMP TABLE users (id bigint PRIMARY KEY, deleted_at timestamptz);
         CREATE TEMP TABLE tenants (id bigint PRIMARY KEY, status smallint, deleted_at timestamptz);
         CREATE TEMP TABLE user_tenants (
             id bigint PRIMARY KEY, user_id bigint, tenant_id bigint, invited_by bigint,
             is_default boolean, deleted_at timestamptz, UNIQUE(user_id, tenant_id)
         );
         CREATE TEMP TABLE user_tenant_roles (
             id bigint PRIMARY KEY, user_tenant_id bigint, role_id bigint CHECK (role_id > 0),
             created_at timestamptz, UNIQUE(user_tenant_id, role_id)
         );
         INSERT INTO users(id) VALUES (1), (2), (3);
         INSERT INTO tenants(id, status) VALUES (10, 1), (20, 1);
         INSERT INTO user_tenants(id, user_id, tenant_id, deleted_at) VALUES (30, 3, 10, NOW());",
    )
    .execute(db)
    .await
    .unwrap();

    let repo = SqlxUserTenantRoleRepository::new(pool.clone());
    assert!(
        repo.replace_for_user(1, 10, 9, &[])
            .await
            .unwrap()
            .is_empty()
    );
    assert!(repo.replace_for_user(2, 10, 9, &[5, -1]).await.is_err());
    assert_eq!(
        sqlx::query_scalar::<_, i64>("SELECT count(*) FROM user_tenants WHERE deleted_at IS NULL")
            .fetch_one(db)
            .await
            .unwrap(),
        0
    );

    assert!(
        repo.replace_for_user(1, 10, 9, &[5])
            .await
            .unwrap()
            .is_empty()
    );
    for (user, tenant) in [(1, 20), (3, 10), (3, 20)] {
        assert!(matches!(
            repo.replace_for_user(user, tenant, 9, &[6]).await,
            Err(AppError::DataError(USER_TENANT_JOIN_REQUIRED, _))
        ));
    }
    assert!(repo.replace_for_user(1, 10, 9, &[-1]).await.is_err());
    assert_eq!(
        repo.replace_for_user(1, 10, 9, &[6]).await.unwrap(),
        vec![5]
    );
    assert_eq!(repo.replace_for_user(1, 10, 9, &[]).await.unwrap(), vec![6]);
    assert_eq!(sqlx::query_as::<_, (i64, i64, bool, i64)>(
        "SELECT user_id, tenant_id, is_default, invited_by FROM user_tenants WHERE deleted_at IS NULL",
    ).fetch_all(db).await.unwrap(), vec![(1, 10, true, 9)]);
}
