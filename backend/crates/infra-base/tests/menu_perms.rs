use domain_base::menu_perm::{MenuLinks, MenuPermService, MenuSave, MenuScope};
use infra_base::menu_perm::MenuPermServiceImpl;
use neocrates::{response::error::AppError, sqlxhelper::pool::SqlxPool, tokio};
use std::sync::Arc;

#[tokio::test]
#[ignore = "requires PostgreSQL TEST_DATABASE_URL, uses temporary tables only"]
async fn menu_links_sync_only_confirmed_role_changes_atomically() {
    let db = Arc::new(
        SqlxPool::new(&std::env::var("TEST_DATABASE_URL").unwrap(), 1)
            .await
            .unwrap(),
    );
    let pool = db.pool();
    sqlx::raw_sql(
        "SET search_path TO pg_temp;
         CREATE TEMP TABLE users (id bigint, status int, deleted_at timestamptz);
         CREATE TEMP TABLE tenants (LIKE users);
         CREATE TEMP TABLE user_tenants (LIKE users, user_id bigint, tenant_id bigint);
         CREATE TEMP TABLE roles (LIKE users, code text, tenant_id bigint, is_builtin boolean);
         CREATE TEMP TABLE user_tenant_roles (user_tenant_id bigint, role_id bigint);
         CREATE TEMP TABLE role_menus (role_id bigint, menu_id bigint);
         CREATE TEMP TABLE role_perms (role_id bigint, perm_id bigint, id bigint, UNIQUE(role_id,perm_id));
         CREATE TEMP TABLE menus (LIKE users, tenant_id bigint, parent_id bigint, code text, menu_type int);
         CREATE TEMP TABLE perms (LIKE menus, name text DEFAULT 'p', sort int DEFAULT 1, method text DEFAULT 'POST', action text);
         CREATE TEMP TABLE menu_perm_directories (menu_id bigint PRIMARY KEY, directory_id bigint);
         INSERT INTO menu_perm_directories VALUES(8,12);
         CREATE TEMP TABLE menu_perms (id bigint PRIMARY KEY, menu_id bigint, perm_id bigint,
            is_required boolean, sort int, UNIQUE(menu_id,perm_id));
         INSERT INTO users VALUES(1,1,NULL);
         INSERT INTO tenants VALUES(2,1,NULL);
         INSERT INTO user_tenants VALUES(3,1,NULL,1,2);
         INSERT INTO roles VALUES(4,1,NULL,'SUPERADMIN',NULL,true);
         INSERT INTO user_tenant_roles VALUES(3,4);
         INSERT INTO role_perms(role_id,perm_id) VALUES(4,5),(4,6);
         INSERT INTO menus VALUES(7,1,NULL,NULL,NULL,'FRONTEND',1),(8,1,NULL,NULL,7,'PAGE',2);
         INSERT INTO perms (id,status,tenant_id,parent_id,code,action) VALUES
           (5,1,NULL,10,'BACKEND:MENU:GET_PERMS','/read'),
           (6,1,NULL,10,'BACKEND:MENU:SAVE_PERMS','/write'),
           (10,1,NULL,NULL,'BACKEND',NULL),(11,1,NULL,NULL,'FRONTEND',NULL),
           (12,1,NULL,11,'GROUP',NULL),(13,1,NULL,12,'LIST','/list'),
           (17,1,NULL,11,'OTHER',NULL),(18,1,NULL,17,'OTHER_EDIT','/edit'),
           (14,0,NULL,12,'DISABLED','/disabled'),(15,1,2,12,'PRIVATE','/private');
         INSERT INTO menu_perms VALUES(16,8,14,false,1);",
    ).execute(pool).await.unwrap();
    let service = MenuPermServiceImpl(db.clone());
    let save =
        |scope, expected, links| service.replace(scope, expected, links, MenuSave::Confirm(None));
    let scope = MenuScope {
        operator: 1,
        tenant: 2,
        menu: 8,
    };
    let catalog = service.catalog(scope).await.unwrap();
    assert_eq!(catalog.directory_id, Some(12));
    assert_eq!(catalog.actions.len(), 2);
    let selection = |directory_id, items| MenuLinks {
        directory_id: Some(directory_id),
        items,
    };
    let empty = selection(12, Default::default());
    let selected = selection(12, [(13, true)].into());
    save(scope, empty.clone(), selected.clone()).await.unwrap();
    for invalid in [5, 12, 14, 15, 18] {
        assert!(matches!(
            save(
                scope,
                selected.clone(),
                selection(12, [(13, true), (invalid, false)].into())
            )
            .await,
            Err(AppError::Forbidden)
        ));
    }
    for invalid in [10, 13, 15] {
        assert!(matches!(
            save(
                scope,
                selected.clone(),
                selection(invalid, Default::default())
            )
            .await,
            Err(AppError::Forbidden)
        ));
    }
    assert!(matches!(
        save(scope, empty.clone(), empty.clone()).await,
        Err(AppError::DataError(..))
    ));
    let actions = service.catalog(scope).await.unwrap().actions;
    assert_eq!(
        actions.iter().find(|a| a.id == 13).unwrap().required,
        Some(true)
    );
    save(scope, selected, empty.clone()).await.unwrap();
    assert_eq!(service.catalog(scope).await.unwrap().directory_id, Some(12));
    assert_eq!(
        sqlx::query_scalar::<_, i64>("SELECT perm_id FROM menu_perms")
            .fetch_all(pool)
            .await
            .unwrap(),
        vec![14]
    );

    let other = selection(17, Default::default());
    save(scope, empty.clone(), other.clone()).await.unwrap();
    assert!(matches!(
        save(scope, empty.clone(), empty).await,
        Err(AppError::DataError(..))
    ));
    let edit = selection(17, [(18, false)].into());
    save(scope, other, edit.clone()).await.unwrap();
    assert_eq!(
        sqlx::query_scalar::<_, i64>("SELECT perm_id FROM menu_perms")
            .fetch_all(pool)
            .await
            .unwrap(),
        vec![18]
    );
    save(scope, edit, MenuLinks::default()).await.unwrap();
    assert_eq!(service.catalog(scope).await.unwrap().directory_id, None);
    assert_eq!(
        sqlx::query_scalar::<_, i64>("SELECT count(*) FROM menu_perms")
            .fetch_one(pool)
            .await
            .unwrap(),
        0
    );
    assert_eq!(
        sqlx::query_scalar::<_, i64>("SELECT perm_id FROM role_perms ORDER BY perm_id")
            .fetch_all(pool)
            .await
            .unwrap(),
        vec![5, 6]
    );
    sqlx::raw_sql(
        "INSERT INTO roles VALUES(101,1,NULL,'A',NULL,false),(102,1,NULL,'B',2,false);
         INSERT INTO menus VALUES(9,1,NULL,NULL,7,'SECOND',2);
         INSERT INTO role_menus VALUES(101,8),(102,8),(102,9);
         INSERT INTO menu_perm_directories VALUES(9,12);
         INSERT INTO menu_perms VALUES(19,9,13,false,1)",
    )
    .execute(pool)
    .await
    .unwrap();
    let optional = selection(12, [(13, false)].into());
    let required = selection(12, [(13, true)].into());
    let grants = || {
        sqlx::query_scalar::<_, i64>(
            "SELECT role_id FROM role_perms WHERE perm_id=13 ORDER BY role_id",
        )
        .fetch_all(pool)
    };
    let preview = |old, new| service.replace(scope, old, new, MenuSave::Preview);
    let confirm =
        |old, new, token| service.replace(scope, old, new, MenuSave::Confirm(Some(token)));
    save(scope, MenuLinks::default(), optional.clone())
        .await
        .unwrap();
    let impact = preview(optional.clone(), required.clone()).await.unwrap();
    assert_eq!(impact.role_ids, [101, 102]);
    assert_eq!(impact.added, 2);
    assert!(grants().await.unwrap().is_empty());
    assert!(matches!(
        save(scope, optional.clone(), required.clone()).await,
        Err(AppError::DataError(..))
    ));
    sqlx::query("DELETE FROM role_menus WHERE role_id=102 AND menu_id=8")
        .execute(pool)
        .await
        .unwrap();
    assert!(matches!(
        confirm(optional.clone(), required.clone(), impact.confirmation).await,
        Err(AppError::DataError(..))
    ));
    assert!(grants().await.unwrap().is_empty());
    sqlx::query("INSERT INTO role_menus VALUES(102,8)")
        .execute(pool)
        .await
        .unwrap();
    let impact = preview(optional.clone(), required.clone()).await.unwrap();
    confirm(optional.clone(), required.clone(), impact.confirmation)
        .await
        .unwrap();
    assert_eq!(grants().await.unwrap(), [101, 102]);
    save(scope, required, optional.clone()).await.unwrap();
    assert_eq!(grants().await.unwrap(), [101, 102]);
    let impact = preview(optional.clone(), MenuLinks::default())
        .await
        .unwrap();
    assert_eq!(impact.removed, 1);
    assert_eq!(impact.role_ids, [101]);
    confirm(optional, MenuLinks::default(), impact.confirmation)
        .await
        .unwrap();
    assert_eq!(grants().await.unwrap(), [102]);

    sqlx::query("UPDATE roles SET code = 'WEB::ADMIN'")
        .execute(pool)
        .await
        .unwrap();
    assert!(matches!(
        service.catalog(scope).await,
        Err(AppError::Forbidden)
    ));
    assert!(matches!(
        save(scope, MenuLinks::default(), MenuLinks::default()).await,
        Err(AppError::Forbidden)
    ));
}
