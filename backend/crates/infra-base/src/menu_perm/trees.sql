-- Resolve both active paths. A moved operation must not follow its former directory.
WITH RECURSIVE pages AS (
    SELECT id, code AS root, menu_type FROM menus
    WHERE parent_id IS NULL AND tenant_id IS NULL AND status = 1 AND deleted_at IS NULL
    UNION ALL
    SELECT m.id, t.root, m.menu_type FROM pages t JOIN menus m ON m.parent_id = t.id
    WHERE m.tenant_id IS NULL AND m.status = 1 AND m.deleted_at IS NULL
), directories AS (
    SELECT id, code AS root FROM perms
    WHERE parent_id IS NULL AND tenant_id IS NULL AND status = 1 AND deleted_at IS NULL
    UNION ALL
    SELECT p.id, d.root FROM directories d JOIN perms p ON p.parent_id = d.id
    WHERE p.tenant_id IS NULL AND p.status = 1 AND p.deleted_at IS NULL
      AND NULLIF(btrim(p.action), '') IS NULL
)
