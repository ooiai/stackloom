use domain_base::user_tenant_role::RoleWrite;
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
        repo.replace_for_user(1, 10, 9, RoleWrite::Legacy, &[])
            .await
            .unwrap()
            .is_empty()
    );
    assert!(
        repo.replace_for_user(2, 10, 9, RoleWrite::Legacy, &[5, -1])
            .await
            .is_err()
    );
    assert_eq!(
        sqlx::query_scalar::<_, i64>("SELECT count(*) FROM user_tenants WHERE deleted_at IS NULL")
            .fetch_one(db)
            .await
            .unwrap(),
        0
    );

    assert!(
        repo.replace_for_user(1, 10, 9, RoleWrite::Legacy, &[5])
            .await
            .unwrap()
            .is_empty()
    );
    for (user, tenant) in [(1, 20), (3, 10), (3, 20)] {
        assert!(matches!(
            repo.replace_for_user(user, tenant, 9, RoleWrite::Legacy, &[6])
                .await,
            Err(AppError::DataError(USER_TENANT_JOIN_REQUIRED, _))
        ));
    }
    assert!(
        repo.replace_for_user(1, 10, 9, RoleWrite::Legacy, &[-1])
            .await
            .is_err()
    );
    assert_eq!(
        repo.replace_for_user(1, 10, 9, RoleWrite::Legacy, &[6])
            .await
            .unwrap(),
        vec![5]
    );
    assert_eq!(
        repo.replace_for_user(1, 10, 9, RoleWrite::Legacy, &[])
            .await
            .unwrap(),
        vec![6]
    );
    assert_eq!(sqlx::query_as::<_, (i64, i64, bool, i64)>(
        "SELECT user_id, tenant_id, is_default, invited_by FROM user_tenants WHERE deleted_at IS NULL",
    ).fetch_all(db).await.unwrap(), vec![(1, 10, true, 9)]);
}

#[tokio::test]
#[ignore = "requires isolated STACKLOOM_TEST_DATABASE_URL"]
async fn platform_grants_are_confirmed_and_scoped() {
    let url = std::env::var("STACKLOOM_TEST_DATABASE_URL").unwrap();
    let pool = Arc::new(SqlxPool::new(&url, 1).await.unwrap());
    let db = pool.pool();
    sqlx::raw_sql(
        "SET search_path TO pg_temp;
         CREATE TEMP TABLE users (id bigint PRIMARY KEY, status smallint DEFAULT 1, deleted_at timestamptz);
         CREATE TEMP TABLE tenants (id bigint PRIMARY KEY, status smallint DEFAULT 1, deleted_at timestamptz, expired_at timestamptz);
         CREATE TEMP TABLE user_tenants (
             id bigint PRIMARY KEY, user_id bigint, tenant_id bigint, invited_by bigint,
             is_default boolean DEFAULT false, is_tenant_admin boolean DEFAULT false, status smallint DEFAULT 1,
             display_name text, employee_no text, job_title text, joined_at timestamptz, updated_at timestamptz,
             deleted_at timestamptz, UNIQUE(user_id, tenant_id)
         );
         CREATE TEMP TABLE user_tenant_roles (
             id bigint PRIMARY KEY, user_tenant_id bigint, role_id bigint,
             created_at timestamptz, UNIQUE(user_tenant_id, role_id)
         );
         CREATE TEMP TABLE roles(id bigint PRIMARY KEY, code text, tenant_id bigint, is_builtin bool, status smallint DEFAULT 1, deleted_at timestamptz);
         CREATE TEMP TABLE perms(id bigint PRIMARY KEY, code text, tenant_id bigint, status smallint DEFAULT 1, deleted_at timestamptz);
         CREATE TEMP TABLE role_perms(role_id bigint, perm_id bigint);
         INSERT INTO users(id) VALUES (1),(2),(3);
         INSERT INTO tenants(id) VALUES (10),(20);
         INSERT INTO roles(id,code,tenant_id,is_builtin) VALUES (1,'SUPERADMIN',NULL,true),
             (2,'WEB::MEMBER',NULL,true),(3,'WEB::CUSTOM::A',20,false),(4,'WEB::CUSTOM::B',10,false),(5,'OTHER',NULL,true);
         INSERT INTO perms(id,code) VALUES (1,'BACKEND::USER::ASSIGN_ROLES'),(2,'BACKEND::USER::GET_ROLES'),(3,'BACKEND::TENANT::PAGE');
         INSERT INTO role_perms SELECT r,p FROM generate_series(1,2) r,generate_series(1,3) p;
         INSERT INTO user_tenants(id,user_id,tenant_id) VALUES (11,1,10),(12,2,10),(13,3,10);
         INSERT INTO user_tenant_roles(id,user_tenant_id,role_id) VALUES (1,11,1),(2,12,2),(3,13,4);"
    ).execute(db).await.unwrap();
    let repo = SqlxUserTenantRoleRepository::new(pool.clone());
    assert!(
        repo.replace_for_user(3, 20, 1, RoleWrite::Update, &[2])
            .await
            .is_err()
    );
    assert!(
        repo.replace_for_user(3, 10, 1, RoleWrite::Join, &[2])
            .await
            .is_err()
    );
    let web = |join| RoleWrite::PlatformWeb {
        session_tenant: 10,
        join,
    };
    assert_eq!(
        repo.platform_web_roles(1, 10, 20).await.unwrap(),
        Some(vec![2, 3])
    );
    assert_eq!(repo.platform_web_roles(2, 10, 20).await.unwrap(), None);
    assert!(matches!(
        repo.replace_for_user(3, 20, 2, web(true), &[2]).await,
        Err(AppError::Forbidden)
    ));
    assert!(
        repo.replace_for_user(3, 20, 1, web(false), &[2])
            .await
            .is_err()
    );
    for invalid in [1, 4, 5] {
        assert!(matches!(
            repo.replace_for_user(3, 20, 1, web(true), &[2, invalid])
                .await,
            Err(AppError::Forbidden)
        ));
    }
    repo.replace_for_user(3, 20, 1, web(true), &[2, 3])
        .await
        .unwrap();
    assert!(
        repo.replace_for_user(3, 20, 1, web(true), &[2])
            .await
            .is_err()
    );
    sqlx::raw_sql("UPDATE user_tenants SET is_tenant_admin=true WHERE tenant_id=20;
        INSERT INTO user_tenant_roles(id,user_tenant_id,role_id) SELECT 4,id,5 FROM user_tenants WHERE tenant_id=20;").execute(db).await.unwrap();
    repo.replace_for_user(3, 20, 1, web(false), &[3])
        .await
        .unwrap();
    let read = || {
        sqlx::query_as::<_,(i64,bool,i64)>("SELECT ut.tenant_id,ut.is_tenant_admin,r.role_id FROM user_tenants ut JOIN user_tenant_roles r ON r.user_tenant_id=ut.id WHERE ut.user_id=3 ORDER BY 1,3").fetch_all(db)
    };
    assert_eq!(
        read().await.unwrap(),
        vec![(10, false, 4), (20, true, 3), (20, true, 5)]
    );
    sqlx::query("UPDATE user_tenants SET deleted_at=now() WHERE tenant_id=20")
        .execute(db)
        .await
        .unwrap();
    repo.replace_for_user(3, 20, 1, web(true), &[2])
        .await
        .unwrap();
    assert_eq!(read().await.unwrap(), vec![(10, false, 4), (20, false, 2)]);
    sqlx::query("UPDATE user_tenants SET status=2 WHERE tenant_id=20")
        .execute(db)
        .await
        .unwrap();
    assert!(
        repo.replace_for_user(3, 20, 1, web(false), &[3])
            .await
            .is_err()
    );
    sqlx::query("UPDATE user_tenants SET status=1 WHERE tenant_id=20")
        .execute(db)
        .await
        .unwrap();
    sqlx::query("DELETE FROM role_perms WHERE perm_id=1")
        .execute(db)
        .await
        .unwrap();
    assert!(matches!(
        repo.replace_for_user(3, 20, 1, web(false), &[3]).await,
        Err(AppError::Forbidden)
    ));
    assert_eq!(read().await.unwrap(), vec![(10, false, 4), (20, false, 2)]);
}
