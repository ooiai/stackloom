-- Walk actual parent links. A code prefix alone cannot establish an application's scope.
WITH RECURSIVE lineage AS (
    SELECT id, parent_id, code FROM menus WHERE id = $1 AND menu_type = 2
        AND tenant_id IS NULL AND deleted_at IS NULL AND status = 1
    UNION
    SELECT m.id, m.parent_id, m.code FROM menus m JOIN lineage l ON m.id = l.parent_id
    WHERE m.tenant_id IS NULL AND m.deleted_at IS NULL AND m.status = 1
), tree AS (
    SELECT p.id, ARRAY[p.name::text] AS names, ARRAY[p.sort] AS ordering
    FROM perms p JOIN lineage l ON l.parent_id IS NULL AND l.code = p.code
    WHERE p.parent_id IS NULL AND p.tenant_id IS NULL AND p.status = 1 AND p.deleted_at IS NULL
    UNION ALL
    SELECT p.id, t.names || p.name::text, t.ordering || p.sort
    FROM perms p JOIN tree t ON p.parent_id = t.id
    WHERE p.tenant_id IS NULL AND p.status = 1 AND p.deleted_at IS NULL
)
SELECT p.id, p.parent_id AS directory_id, array_to_string(trim_array(t.names, 1), ' / ') AS group_name,
       p.name, p.code, p.method, p.action, mp.is_required, p.sort
FROM tree t JOIN perms p ON p.id = t.id
JOIN perms d ON d.id = p.parent_id AND NULLIF(btrim(d.action), '') IS NULL
LEFT JOIN menu_perms mp ON mp.menu_id = $1 AND mp.perm_id = p.id AND d.id = $2
WHERE NULLIF(btrim(p.action), '') IS NOT NULL AND NULLIF(btrim(p.method), '') IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM perms c WHERE c.parent_id = p.id AND c.deleted_at IS NULL)
ORDER BY t.ordering, p.id
FOR SHARE OF p, d
