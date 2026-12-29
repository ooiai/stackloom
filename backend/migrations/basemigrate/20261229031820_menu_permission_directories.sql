-- 菜单与权限点的对应关系只用于配置展示。访问控制仍由角色授权决定。
CREATE TABLE menu_perms (
    id BIGINT PRIMARY KEY,
    menu_id BIGINT NOT NULL REFERENCES menus(id) ON DELETE CASCADE,
    perm_id BIGINT NOT NULL REFERENCES perms(id) ON DELETE CASCADE,
    is_required BOOLEAN NOT NULL DEFAULT FALSE,
    sort INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (menu_id, perm_id)
);
CREATE INDEX idx_menu_perms_perm_id ON menu_perms (perm_id);
COMMENT ON TABLE menu_perms IS '菜单与操作权限关联，不参与角色授权';
COMMENT ON COLUMN menu_perms.is_required IS '页面基础功能所需操作，仅作为配置标记';

-- 目录独立于操作，取消全部操作后仍保留绑定。
CREATE TABLE menu_perm_directories (
    menu_id BIGINT PRIMARY KEY REFERENCES menus(id) ON DELETE CASCADE,
    directory_id BIGINT NOT NULL REFERENCES perms(id) ON DELETE RESTRICT
);
CREATE INDEX idx_menu_perm_directories_directory_id ON menu_perm_directories (directory_id);

DO $$
DECLARE
    page_id BIGINT;
    module_id BIGINT;
    admin_id BIGINT;
BEGIN
    -- 仅预置本工程角色管理页使用的操作。允许已定制的实例缺少示例页面。
    SELECT m.id INTO page_id
    FROM menus m JOIN menus d ON d.id = m.parent_id JOIN menus b ON b.id = d.parent_id
    WHERE b.code = 'BACKEND' AND b.parent_id IS NULL AND d.code = 'UPMS'
      AND m.code = 'UPMS::ROLES' AND m.menu_type = 2 AND m.path = '/upms/roles'
      AND m.tenant_id IS NULL AND d.tenant_id IS NULL AND b.tenant_id IS NULL
      AND m.deleted_at IS NULL AND d.deleted_at IS NULL AND b.deleted_at IS NULL
      AND m.status = 1 AND d.status = 1 AND b.status = 1;

    SELECT d.id INTO module_id FROM perms d JOIN perms b ON b.id = d.parent_id
    WHERE b.code = 'BACKEND' AND b.parent_id IS NULL AND d.code = 'BACKEND::ROLE'
      AND b.tenant_id IS NULL AND d.tenant_id IS NULL AND b.deleted_at IS NULL AND d.deleted_at IS NULL
      AND b.status = 1 AND d.status = 1;
    IF page_id IS NOT NULL AND module_id IS NOT NULL THEN
        INSERT INTO menu_perm_directories (menu_id, directory_id) VALUES (page_id, module_id);
        INSERT INTO menu_perms (id, menu_id, perm_id, is_required, sort)
        SELECT 652610000000000100 + a.seq, page_id, p.id, a.endpoint IN ('tree', 'children'), p.sort
        FROM unnest(ARRAY['create','update','tree','children','remove','remove_cascade',
                          'get_menus','assign_menus','get_perms','assign_perms'])
            WITH ORDINALITY AS a(endpoint, seq)
        JOIN perms p ON p.parent_id = module_id AND p.code = 'BACKEND::ROLE::' || upper(a.endpoint)
            AND p.action = '/base/roles/' || a.endpoint AND p.method = 'POST'
        WHERE p.tenant_id IS NULL AND p.deleted_at IS NULL AND p.status = 1;
    END IF;

    SELECT d.id INTO STRICT module_id FROM perms d JOIN perms b ON b.id = d.parent_id
    WHERE b.code = 'BACKEND' AND b.parent_id IS NULL AND d.code = 'BACKEND::MENU'
      AND b.tenant_id IS NULL AND d.tenant_id IS NULL AND b.deleted_at IS NULL AND d.deleted_at IS NULL
      AND b.status = 1 AND d.status = 1;
    SELECT id INTO STRICT admin_id FROM roles
    WHERE code = 'SUPERADMIN' AND tenant_id IS NULL AND is_builtin AND deleted_at IS NULL;

    WITH added AS (
        INSERT INTO perms (id, parent_id, code, name, action, method, sort) VALUES
        (652610000000000201, module_id, 'BACKEND:MENU:GET_PERMS', '查看菜单权限关联', '/base/menus/get_perms', 'POST', 1049),
        (652610000000000202, module_id, 'BACKEND:MENU:SAVE_PERMS', '编辑菜单权限关联', '/base/menus/save_perms', 'POST', 1050)
        RETURNING id
    )
    INSERT INTO role_perms (id, role_id, perm_id) SELECT id, admin_id, id FROM added;
END $$;
