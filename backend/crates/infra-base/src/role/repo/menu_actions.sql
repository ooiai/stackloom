SELECT mp.menu_id, p.id, p.name, p.code, mp.is_required, rp.perm_id IS NOT NULL
FROM menu_perms mp
JOIN menu_perm_directories md ON md.menu_id = mp.menu_id
JOIN pages m ON m.id = mp.menu_id AND m.menu_type = 2
JOIN directories d ON d.id = md.directory_id AND d.root = m.root
JOIN perms p ON p.id = mp.perm_id AND p.parent_id = d.id
LEFT JOIN role_perms rp ON rp.role_id = $1 AND rp.perm_id = p.id
WHERE p.tenant_id IS NULL AND p.status = 1 AND p.deleted_at IS NULL
  AND NULLIF(btrim(p.action), '') IS NOT NULL AND NULLIF(btrim(p.method), '') IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM perms c WHERE c.parent_id = p.id AND c.deleted_at IS NULL)
  AND ($2::bigint[] IS NULL OR mp.menu_id = ANY($2))
ORDER BY mp.menu_id, mp.sort, p.id
FOR SHARE OF mp, md, p
