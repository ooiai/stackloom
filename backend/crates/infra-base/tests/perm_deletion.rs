use domain_base::{PermService, perm::DeletePerms};
use infra_base::PermServiceImpl;
use neocrates::{sqlxhelper::pool::SqlxPool, tokio};
use std::sync::Arc;
#[tokio::test]
#[ignore = "requires PostgreSQL TEST_DATABASE_URL, uses temporary tables only"]
async fn permission_deletion_is_confirmed_and_atomic() {
    let url = std::env::var("TEST_DATABASE_URL").unwrap();
    let db = Arc::new(SqlxPool::new(&url, 1).await.unwrap());
    let pool = db.pool();
    sqlx::raw_sql("SET search_path TO pg_temp;
 CREATE TEMP TABLE roles(id bigint primary key,tenant_id bigint,code text,is_builtin boolean,status int default 1,deleted_at timestamptz);
 INSERT INTO roles(id,tenant_id,code,is_builtin) VALUES(1,NULL,'WEB::COMMON',true),(2,NULL,'OTHER',false),(3,4,'WEB::CUSTOM::3',false);
 CREATE TEMP TABLE perms (LIKE public.perms INCLUDING DEFAULTS, PRIMARY KEY(id));
 CREATE TEMP TABLE role_perms(role_id bigint,perm_id bigint);
 CREATE TEMP TABLE role_menus(role_id bigint,menu_id bigint);
 CREATE TEMP TABLE menu_perms(menu_id bigint,perm_id bigint REFERENCES pg_temp.perms(id) ON DELETE CASCADE,is_required boolean);
 CREATE TEMP TABLE menu_perm_directories(menu_id bigint,directory_id bigint REFERENCES pg_temp.perms(id) ON DELETE RESTRICT);
 INSERT INTO pg_temp.perms(id,code,name,parent_id,action,method,sort,status,created_at,updated_at) VALUES
 (100,'group','root',null,null,null,0,1,now(),now()),
 (110,'bound','bound',100,null,null,0,1,now(),now()),
 (111,'read','read',110,'/read','POST',0,1,now(),now()),
 (112,'edit','edit',110,'/edit','POST',0,1,now(),now()),
 (120,'free','free',null,null,null,0,1,now(),now()),
 (121,'unused','unused',120,'/unused','POST',0,1,now(),now());
 INSERT INTO role_perms VALUES (1,111),(2,111),(1,112),(2,121);
 INSERT INTO role_menus VALUES (1,10),(2,20);
 INSERT INTO menu_perms VALUES (10,111,true),(20,111,false),(10,112,true);
 INSERT INTO menu_perm_directories VALUES (10,110),(20,110);").execute(pool).await.unwrap();
    let service = PermServiceImpl::new(db.clone());
    let counts = || {
        sqlx::query_as::<_,(i64,i64,i64,i64,i64)>("SELECT (SELECT count(*) FROM pg_temp.perms),(SELECT count(*) FROM pg_temp.role_perms),(SELECT count(*) FROM pg_temp.menu_perms),(SELECT count(*) FROM pg_temp.menu_perm_directories),(SELECT count(*) FROM pg_temp.role_menus)").fetch_one(pool)
    };
    let mut cmd = DeletePerms {
        ids: vec![110],
        cascade: false,
        tenant: 4,
        operator: 7,
        confirmation: None,
    };
    assert!(service.delete(&cmd).await.is_err());
    cmd.ids = vec![111];
    let leaf = service.delete(&cmd).await.unwrap();
    assert_eq!(
        (
            leaf.permissions,
            leaf.menus,
            leaf.required_menus,
            leaf.removed
        ),
        (1, 2, 1, 2)
    );
    assert_eq!(leaf.role_ids, [1, 2]);
    assert_eq!(counts().await.unwrap(), (6, 4, 3, 2, 2));
    cmd.confirmation = Some(leaf.confirmation);
    // The number of grants is unchanged but a required action was added.
    sqlx::query("UPDATE menu_perms SET is_required=true WHERE menu_id=20")
        .execute(pool)
        .await
        .unwrap();
    assert!(service.delete(&cmd).await.is_err());
    assert_eq!(counts().await.unwrap(), (6, 4, 3, 2, 2));
    cmd.confirmation = None;
    let updated = service.delete(&cmd).await.unwrap();
    assert_eq!(updated.required_menus, 2);
    cmd.confirmation = Some(updated.confirmation);
    service.delete(&cmd).await.unwrap();
    assert_eq!(counts().await.unwrap(), (5, 2, 1, 2, 2));

    cmd = DeletePerms {
        ids: vec![100],
        cascade: true,
        confirmation: None,
        ..cmd
    };
    let branch = service.delete(&cmd).await.unwrap();
    assert_eq!(
        (
            branch.permissions,
            branch.menus,
            branch.required_menus,
            branch.removed
        ),
        (3, 2, 1, 1)
    );
    cmd.confirmation = Some(branch.confirmation);
    // Force the final statement to fail after both cleanup statements.
    sqlx::raw_sql("CREATE TEMP TABLE blocker(id bigint REFERENCES pg_temp.perms(id)); INSERT INTO blocker VALUES(112);").execute(pool).await.unwrap();
    assert!(service.delete(&cmd).await.is_err());
    assert_eq!(counts().await.unwrap(), (5, 2, 1, 2, 2));
    sqlx::query("DELETE FROM blocker")
        .execute(pool)
        .await
        .unwrap();
    service.delete(&cmd).await.unwrap();
    assert_eq!(counts().await.unwrap(), (2, 1, 0, 0, 2));
    let remaining = sqlx::query_as::<_, (i64, i64)>("SELECT role_id,perm_id FROM role_perms")
        .fetch_all(pool)
        .await
        .unwrap();
    assert_eq!(remaining, [(2, 121)]);
}
