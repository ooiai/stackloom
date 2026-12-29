use domain_base::{
    RoleRepository,
    role::{AssignRoleMenusCmd, MenuActionChoice, MenuGrantActor},
};
use infra_base::SqlxRoleRepository;
use neocrates::{response::error::AppError, sqlxhelper::pool::SqlxPool, tokio};
use std::sync::Arc;

#[tokio::test]
#[ignore = "requires PostgreSQL TEST_DATABASE_URL, uses temporary tables"]
async fn menu_grants_are_scoped_shared_and_atomic() {
    let db = Arc::new(
        SqlxPool::new(&std::env::var("TEST_DATABASE_URL").unwrap(), 1)
            .await
            .unwrap(),
    );
    let pool = db.pool();
    sqlx::raw_sql("SET search_path TO pg_temp;
      CREATE TEMP TABLE roles (LIKE public.roles INCLUDING ALL);
      CREATE TEMP TABLE menus (LIKE public.menus INCLUDING ALL);
      CREATE TEMP TABLE perms (LIKE public.perms INCLUDING ALL);
      CREATE TEMP TABLE menu_perm_directories (LIKE public.menu_perm_directories INCLUDING ALL);
      CREATE TEMP TABLE menu_perms (LIKE public.menu_perms INCLUDING ALL);
      CREATE TEMP TABLE role_perms (LIKE public.role_perms INCLUDING ALL);
      CREATE TEMP TABLE role_menus (LIKE public.role_menus INCLUDING ALL);
      CREATE TEMP TABLE user_tenants (id bigint,user_id bigint,tenant_id bigint,status smallint,deleted_at timestamptz);
      CREATE TEMP TABLE user_tenant_roles (user_tenant_id bigint,role_id bigint);
      INSERT INTO roles(id,code,name) VALUES(1,'OP','operator'),(2,'TARGET','role');
      INSERT INTO user_tenants VALUES(1,8,10,1,NULL);
      INSERT INTO user_tenant_roles VALUES(1,1);
      INSERT INTO menus(id,code,name,parent_id,menu_type) VALUES
        (10,'BACKEND','root',NULL,1),(11,'ONE','first',10,2),(12,'TWO','second',10,2);
      INSERT INTO perms(id,code,name,parent_id,action,method) VALUES
        (20,'BACKEND','root',NULL,NULL,NULL),(21,'DIR','dir',20,NULL,NULL),
        (22,'READ','read',21,'/read','POST'),(23,'EDIT','edit',21,'/edit','POST'),
        (24,'OTHER','other',21,'/other','POST'),(25,'GET','get',21,'/base/roles/get_perms','POST'),
        (26,'WRITE','write',21,'/base/roles/assign_perms','POST');
      INSERT INTO menu_perm_directories VALUES(11,21),(12,21);
      INSERT INTO menu_perms(id,menu_id,perm_id,is_required) VALUES
        (1,11,22,true),(2,11,23,false),(3,12,23,true);
      INSERT INTO role_perms(id,role_id,perm_id) VALUES(1,1,25),(2,1,26),(3,2,24);")
      .execute(pool).await.unwrap();
    let repo = SqlxRoleRepository::new(db.clone());
    let actor = MenuGrantActor {
        user_id: 8,
        tenant_id: 10,
    };
    let save = |menu_ids, actions| AssignRoleMenusCmd {
        role_id: 2,
        actor,
        menu_ids,
        actions,
    };
    let choice = |perm_id, required, assigned, checked| MenuActionChoice {
        perm_id,
        required,
        assigned,
        checked,
    };
    let permissions = || async {
        let mut ids = repo.get_role_perms(2).await.unwrap();
        ids.sort();
        ids
    };
    assert_eq!(repo.menu_actions(actor, 2).await.unwrap().unwrap().len(), 3);
    let request = save(
        vec![11],
        Some(vec![
            choice(22, true, false, false),
            choice(23, false, false, true),
        ]),
    );
    repo.replace_role_menus(&request).await.unwrap();
    assert_eq!(permissions().await, [22, 23, 24]);
    assert!(matches!(
        repo.replace_role_menus(&request).await,
        Err(AppError::DataError(..))
    ));
    let invalid = save(vec![12], Some(vec![choice(24, false, true, false)]));
    assert!(matches!(
        repo.replace_role_menus(&invalid).await,
        Err(AppError::Forbidden)
    ));
    assert_eq!(repo.get_role_menus(2).await.unwrap(), [11]);
    let shared = save(
        vec![11, 12],
        Some(vec![
            choice(22, true, true, true),
            choice(23, true, true, false),
        ]),
    );
    repo.replace_role_menus(&shared).await.unwrap();
    assert_eq!(permissions().await, [22, 23, 24]);
    // Removing one menu drops its exclusive grants, even when the shared action
    // is only optional on the remaining menu.
    repo.replace_role_menus(&save(vec![12], None))
        .await
        .unwrap();
    assert_eq!(permissions().await, [23, 24]);
    repo.replace_role_menus(&save(vec![11, 12], None))
        .await
        .unwrap();
    assert_eq!(repo.required_by_menu(2).await.unwrap()[&23], ["second"]);
    let keep_optional = save(
        vec![11],
        Some(vec![
            choice(22, true, true, true),
            choice(23, false, true, true),
        ]),
    );
    repo.replace_role_menus(&keep_optional).await.unwrap();
    assert_eq!(permissions().await, [22, 23, 24]);
    repo.replace_role_menus(&save(vec![], Some(vec![])))
        .await
        .unwrap();
    assert_eq!(permissions().await, [24]);
    assert!(repo.required_by_menu(2).await.unwrap().is_empty());
    repo.replace_role_perms(2, &[24]).await.unwrap();
    repo.replace_role_menus(&request).await.unwrap();
    // A direct edit can remove an optional action but never a required one.
    assert_eq!(repo.required_by_menu(2).await.unwrap()[&22], ["first"]);
    assert!(matches!(
        repo.replace_role_perms(2, &[23, 24]).await,
        Err(AppError::DataError(
            common::core::biz_error::ROLE_MENU_PERMISSION_REQUIRED,
            _
        ))
    ));
    assert_eq!(permissions().await, [22, 23, 24]);
    repo.replace_role_perms(2, &[22, 24]).await.unwrap();
    assert_eq!(permissions().await, [22, 24]);
    repo.replace_role_perms(2, &[22, 23, 24]).await.unwrap();
    let opt_out = save(
        vec![11],
        Some(vec![
            choice(22, true, true, true),
            choice(23, false, true, false),
        ]),
    );
    repo.replace_role_menus(&opt_out).await.unwrap();
    assert_eq!(permissions().await, [22, 24]);
    // Failure during the menu write must roll back newly linked permissions too.
    assert!(
        repo.replace_role_menus(&save(vec![12, 12], None))
            .await
            .is_err()
    );
    assert_eq!(permissions().await, [22, 24]);
    assert_eq!(repo.get_role_menus(2).await.unwrap(), [11]);
    sqlx::query("DELETE FROM role_perms WHERE role_id=1 AND perm_id=26")
        .execute(pool)
        .await
        .unwrap();
    assert!(repo.menu_actions(actor, 2).await.unwrap().is_none());
    assert!(matches!(
        repo.replace_role_menus(&save(vec![], Some(vec![]))).await,
        Err(AppError::Forbidden)
    ));
    assert!(matches!(
        repo.replace_role_menus(&save(vec![12], None)).await,
        Err(AppError::Forbidden)
    ));
    assert_eq!(permissions().await, [22, 24]);
    assert_eq!(repo.get_role_menus(2).await.unwrap(), [11]);
}
