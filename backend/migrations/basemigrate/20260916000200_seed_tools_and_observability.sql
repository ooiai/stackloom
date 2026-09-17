-- Consolidates sign-key tools, observability tools and the permission hierarchy correction.
-- Uses a new version: keep old database migration records and the existing ignore-missing policy.
-- Preserve existing IDs, role bindings and lifecycle state; never grant roles automatically.
DO $$
DECLARE
    tools_id BIGINT;
    system_id BIGINT;
    observability_id BIGINT;
    read_perm RECORD;
BEGIN
    SELECT id INTO tools_id FROM menus
    WHERE tenant_id IS NULL AND code = 'TOOLS' AND deleted_at IS NULL;
    IF tools_id IS NULL THEN
        RAISE EXCEPTION 'Cannot register tools: system TOOLS menu missing';
    END IF;

    -- Retain the original sign-key menu metadata and conflict policy.
    INSERT INTO menus (
        id, tenant_id, parent_id, code, name, path, component, redirect, icon,
        menu_type, sort, visible, keep_alive, status, created_at, updated_at, deleted_at, description
    ) VALUES (
        626591988388475495, NULL, 617274543580459623, 'TOOLS::SIGNKEYS', '签名工具', '/dev/sign-keys',
        NULL, NULL, 'FilePenLine', 2, 30, true, false, 1,
        '2026-07-02 15:52:08.870226+00', '2026-07-02 15:52:08.870226+00', NULL, '签名工具'
    ) ON CONFLICT DO NOTHING;

    INSERT INTO menus (id, parent_id, code, name, path, icon, menu_type, sort, description)
    SELECT v.id, tools_id, v.code, v.name, v.path, 'ChartNoAxesCombined', 2, v.sort, v.description
    FROM (VALUES
        (650000000000000101::bigint, 'TOOLS::GRAFANA', 'Grafana', '/tools/grafana', 31, '平台运维仪表盘与告警'),
        (650000000000000102::bigint, 'TOOLS::PROMETHEUS', 'Prometheus', '/tools/prometheus', 32, '平台指标查询与采集目标')
    ) AS v(id, code, name, path, sort, description)
    WHERE NOT EXISTS (SELECT 1 FROM menus m WHERE m.tenant_id IS NULL AND (m.code = v.code OR m.path = v.path));

    SELECT id INTO system_id FROM perms
    WHERE tenant_id IS NULL AND code = 'SYSTEM' AND parent_id IS NULL AND deleted_at IS NULL;
    IF system_id IS NULL THEN
        RAISE EXCEPTION 'Cannot register observability permissions: system SYSTEM root missing';
    END IF;

    INSERT INTO perms (id, parent_id, code, name, resource, sort, description)
    SELECT 650000000000000104, system_id, 'SYSTEM:OBSERVABILITY', '可观测性权限', 'observability', 1540,
        'Grafana / Prometheus 平台监控权限分组'
    WHERE NOT EXISTS (SELECT 1 FROM perms WHERE tenant_id IS NULL AND code = 'SYSTEM:OBSERVABILITY');

    SELECT id INTO observability_id FROM perms
    WHERE tenant_id IS NULL AND code = 'SYSTEM:OBSERVABILITY' AND parent_id = system_id
        AND action IS NULL AND method IS NULL AND deleted_at IS NULL;
    IF observability_id IS NULL THEN
        RAISE EXCEPTION 'Cannot register observability permissions: SYSTEM:OBSERVABILITY is deleted or has conflicting hierarchy/endpoint metadata';
    END IF;

    -- New databases get the canonical leaf directly; old databases retain their existing leaf ID.
    INSERT INTO perms (id, parent_id, code, name, resource, action, method, sort, description)
    SELECT 650000000000000103, observability_id, 'SYSTEM:OBSERVABILITY:READ', '查看平台监控', 'observability',
        '/sys/observability/status', 'POST', 15401,
        '还需后端 observability.operator_user_ids 运维白名单；不得授予普通租户管理员'
    WHERE NOT EXISTS (
        SELECT 1 FROM perms
        WHERE tenant_id IS NULL AND code IN ('SYSTEM::OBSERVABILITY::READ', 'SYSTEM:OBSERVABILITY:READ')
    );

    BEGIN
        SELECT id, action, method INTO STRICT read_perm FROM perms
        WHERE tenant_id IS NULL AND code IN ('SYSTEM::OBSERVABILITY::READ', 'SYSTEM:OBSERVABILITY:READ')
        FOR UPDATE;
    EXCEPTION
        WHEN NO_DATA_FOUND OR TOO_MANY_ROWS THEN
            RAISE EXCEPTION 'Cannot register observability permissions: expected exactly one legacy or canonical READ permission';
    END;
    IF read_perm.action IS DISTINCT FROM '/sys/observability/status' OR read_perm.method IS DISTINCT FROM 'POST' THEN
        RAISE EXCEPTION 'Cannot register observability permissions: READ endpoint metadata conflicts';
    END IF;

    UPDATE perms
    SET code = 'SYSTEM:OBSERVABILITY:READ', parent_id = observability_id, sort = 15401, updated_at = NOW()
    WHERE id = read_perm.id
        AND (code IS DISTINCT FROM 'SYSTEM:OBSERVABILITY:READ'
            OR parent_id IS DISTINCT FROM observability_id OR sort IS DISTINCT FROM 15401);
END $$;
