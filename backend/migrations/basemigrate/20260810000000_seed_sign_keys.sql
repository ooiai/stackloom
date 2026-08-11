-- Add the sign-key management menu without changing the already-applied
-- 20260507180000 seed migration checksum.

INSERT INTO menus (
    id,
    tenant_id,
    parent_id,
    code,
    name,
    path,
    component,
    redirect,
    icon,
    menu_type,
    sort,
    visible,
    keep_alive,
    status,
    created_at,
    updated_at,
    deleted_at,
    description
) VALUES (
    626591988388475495,
    NULL,
    617274543580459623,
    'TOOLS::SIGNKEYS',
    '签名工具',
    '/dev/sign-keys',
    NULL,
    NULL,
    'FilePenLine',
    2,
    30,
    true,
    false,
    1,
    '2026-07-02 15:52:08.870226+00',
    '2026-07-02 15:52:08.870226+00',
    NULL,
    '签名工具'
)
ON CONFLICT DO NOTHING;
