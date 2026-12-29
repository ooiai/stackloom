, changes AS (
    SELECT r.id, p.id AS perm_id, true AS grant_access
    FROM unnest($1::bigint[]) r(id) CROSS JOIN unnest($2::bigint[]) p(id)
    WHERE NOT EXISTS (SELECT 1 FROM role_perms rp WHERE rp.role_id = r.id AND rp.perm_id = p.id)
    UNION ALL
    SELECT rp.role_id, rp.perm_id, false
    FROM role_perms rp
    WHERE rp.role_id = ANY($1) AND rp.perm_id = ANY($3::bigint[])
      AND NOT EXISTS (
          -- Optional links on another assigned page also retain the grant.
          SELECT 1 FROM role_menus rm
          JOIN menu_perms mp ON mp.menu_id = rm.menu_id AND mp.perm_id = rp.perm_id
          JOIN menu_perm_directories md ON md.menu_id = mp.menu_id
          JOIN pages m ON m.id = mp.menu_id AND m.menu_type = 2
          JOIN directories d ON d.id = md.directory_id AND d.root = m.root
          JOIN perms p ON p.id = mp.perm_id AND p.parent_id = d.id
          WHERE rm.role_id = rp.role_id AND rm.menu_id <> $4
      )
)
SELECT * FROM changes ORDER BY 1, 2
