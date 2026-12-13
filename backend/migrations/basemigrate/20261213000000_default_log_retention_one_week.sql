-- An existing NULL is an explicit choice to keep all logs.
INSERT INTO log_retention_policies (id, log_type, retention_days)
VALUES
    (650000000000000106, 'system_log', 7),
    (650000000000000107, 'audit_log', 7),
    (650000000000000108, 'operation_log', 7)
ON CONFLICT (log_type) DO NOTHING;
