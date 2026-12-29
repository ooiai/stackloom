-- Match each grant to an assigned page, including optional operations.
-- A shared action survives if any assigned page outside the deletion still uses it.
WITH linked AS (
    SELECT mp.menu_id, mp.perm_id
    FROM menu_perms mp
    JOIN menu_perm_directories md ON md.menu_id = mp.menu_id
    JOIN perms p ON p.id = mp.perm_id AND p.parent_id = md.directory_id
    JOIN menus m ON m.id = mp.menu_id AND m.deleted_at IS NULL
)
SELECT DISTINCT rp.role_id, rp.perm_id
FROM role_menus rm
JOIN linked l ON l.menu_id = rm.menu_id
JOIN role_perms rp ON rp.role_id = rm.role_id AND rp.perm_id = l.perm_id
WHERE rm.menu_id = ANY($1)
  AND NOT EXISTS (
      SELECT 1 FROM role_menus keep
      JOIN linked other ON other.menu_id = keep.menu_id
      WHERE keep.role_id = rm.role_id AND other.perm_id = l.perm_id
        AND NOT (keep.menu_id = ANY($1))
  )
ORDER BY rp.role_id, rp.perm_id
