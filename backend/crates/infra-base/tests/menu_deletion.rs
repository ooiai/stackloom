use domain_base::{MenuRepository, menu::DeleteMenus};
use infra_base::SqlxMenuRepository;
use neocrates::{response::error::AppError, sqlxhelper::pool::SqlxPool, tokio};
use std::sync::Arc;

#[tokio::test]
#[ignore = "requires PostgreSQL TEST_DATABASE_URL, uses temporary tables only"]
async fn removal_is_atomic_scoped_and_rechecks_confirmation() {
    let db = Arc::new(
        SqlxPool::new(&std::env::var("TEST_DATABASE_URL").unwrap(), 1)
            .await
            .unwrap(),
    );
    let pool = db.pool();
    sqlx::raw_sql("SET search_path TO pg_temp;
        CREATE TEMP TABLE menus(id bigint primary key, parent_id bigint, name text default 'menu', code text default 'page', deleted_at timestamptz);
        CREATE TEMP TABLE roles(id bigint primary key,tenant_id bigint,code text,is_builtin boolean,status int default 1,deleted_at timestamptz);
        CREATE TEMP TABLE role_menus(role_id bigint, menu_id bigint);
        CREATE TEMP TABLE role_perms(role_id bigint,perm_id bigint);
        CREATE TEMP TABLE menu_perm_directories(menu_id bigint references menus(id) on delete cascade,directory_id bigint);
        CREATE TEMP TABLE menu_perms(menu_id bigint references menus(id) on delete cascade,perm_id bigint,is_required boolean);
        CREATE TEMP TABLE perms(id bigint,parent_id bigint);
        INSERT INTO menus(id,parent_id) VALUES(1,NULL),(2,1),(3,1),(4,3),(5,NULL);
        INSERT INTO roles(id,tenant_id,code,is_builtin) VALUES(10,NULL,'WEB::COMMON',true),(20,1,'other',false),(30,1,'WEB::CUSTOM::30',false);
        INSERT INTO role_menus VALUES(10,1),(10,2),(10,4),(10,5),(20,2),(20,4);
        INSERT INTO perms VALUES(41,40),(42,40),(43,40),(44,40);
        INSERT INTO menu_perm_directories VALUES(2,40),(4,40),(5,40);
        INSERT INTO menu_perms VALUES(2,41,true),(2,42,false),(4,42,true),(4,43,false),(5,43,false);
        INSERT INTO role_perms VALUES(10,41),(10,42),(10,43),(10,44),(20,41),(20,42),(20,43);
    ").execute(pool).await.unwrap();
    let repo = SqlxMenuRepository::new(db.clone());
    let counts = || {
        sqlx::query_as::<_, (i64, i64, i64, i64, i64)>(
            "SELECT (SELECT count(*) FROM menus),(SELECT count(*) FROM role_menus),
          (SELECT count(*) FROM role_perms),(SELECT count(*) FROM menu_perms),
          (SELECT count(*) FROM menu_perm_directories)",
        )
        .fetch_one(pool)
    };
    let mut cmd = DeleteMenus {
        ids: vec![1],
        cascade: false,
        operator: 6,
        tenant: 7,
        confirmation: None,
    };
    assert!(matches!(
        repo.delete_menus(&cmd).await,
        Err(AppError::ValidationError(..))
    ));
    cmd.ids = vec![2];
    let leaf = repo.delete_menus(&cmd).await.unwrap();
    assert_eq!((leaf.menus, leaf.removed), (1, 2));
    assert_eq!(leaf.role_ids, [10, 20]);
    assert_eq!(counts().await.unwrap(), (5, 6, 7, 5, 3));
    cmd.confirmation = Some(leaf.confirmation);
    sqlx::query("DELETE FROM role_perms WHERE role_id=20 AND perm_id=41")
        .execute(pool)
        .await
        .unwrap();
    assert!(matches!(
        repo.delete_menus(&cmd).await,
        Err(AppError::DataError(..))
    ));
    assert_eq!(counts().await.unwrap(), (5, 6, 6, 5, 3));
    sqlx::query("INSERT INTO role_perms VALUES(20,41)")
        .execute(pool)
        .await
        .unwrap();
    repo.delete_menus(&cmd).await.unwrap();
    assert_eq!(counts().await.unwrap(), (4, 4, 5, 3, 2));
    cmd = DeleteMenus {
        ids: vec![1],
        cascade: true,
        confirmation: None,
        ..cmd
    };
    let branch = repo.delete_menus(&cmd).await.unwrap();
    assert_eq!((branch.menus, branch.removed), (3, 3));
    assert_eq!(branch.role_ids, [10, 20]);
    cmd.confirmation = Some(branch.confirmation);
    sqlx::query("CREATE TEMP TABLE blocker(id bigint references menus(id))")
        .execute(pool)
        .await
        .unwrap();
    sqlx::query("INSERT INTO blocker VALUES(4)")
        .execute(pool)
        .await
        .unwrap();
    assert!(repo.delete_menus(&cmd).await.is_err());
    assert_eq!(counts().await.unwrap(), (4, 4, 5, 3, 2));
    sqlx::query("DELETE FROM blocker")
        .execute(pool)
        .await
        .unwrap();
    repo.delete_menus(&cmd).await.unwrap();
    assert_eq!(counts().await.unwrap(), (1, 1, 2, 1, 1));
    let remaining =
        sqlx::query_as::<_, (i64, i64)>("SELECT role_id,perm_id FROM role_perms ORDER BY perm_id")
            .fetch_all(pool)
            .await
            .unwrap();
    assert_eq!(remaining, [(10, 43), (10, 44)]);
}
