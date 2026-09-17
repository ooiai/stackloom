-- Add an opt-in platform permission. Preserve all existing codes, IDs and role grants.
DO $$
DECLARE
    monitor_id BIGINT;
    existing RECORD;
BEGIN
    SELECT m.id INTO STRICT monitor_id FROM perms m
    JOIN perms root ON root.id = m.parent_id
    WHERE m.tenant_id IS NULL AND m.code = 'SYSTEM:MONITOR'
      AND m.deleted_at IS NULL AND m.action IS NULL AND m.method IS NULL
      AND root.tenant_id IS NULL AND root.code = 'SYSTEM'
      AND root.parent_id IS NULL AND root.deleted_at IS NULL;

    SELECT id, parent_id, action, method INTO existing FROM perms
    WHERE tenant_id IS NULL AND code = 'SYSTEM:MONITOR:CLUSTER_METRICS';
    IF FOUND THEN
        IF existing.parent_id IS DISTINCT FROM monitor_id
           OR existing.action IS DISTINCT FROM '/sys/monitor/cluster_metrics'
           OR existing.method IS DISTINCT FROM 'POST' THEN
            RAISE EXCEPTION 'Cluster monitor permission conflicts with existing hierarchy or endpoint';
        END IF;
    ELSE
        INSERT INTO perms (id, parent_id, code, name, resource, action, method, sort, description)
        VALUES (650000000000000105, monitor_id, 'SYSTEM:MONITOR:CLUSTER_METRICS',
            '查询集群监控', 'monitor', '/sys/monitor/cluster_metrics', 'POST', 1532,
            '查看平台所有已纳管节点；仅授予受信任的平台运维角色');
    END IF;
END $$;
