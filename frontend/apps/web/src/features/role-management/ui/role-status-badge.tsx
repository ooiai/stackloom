import { Badge } from "@ooiai/stackloom-ui/components/reui/badge"
import { getRoleStatusMeta } from "@/features/role-management/lib/role.helpers"
import { useI18n } from "@/shared/i18n/provider"
import type { RoleStatus } from "@/features/role-management/api/role.contracts"

export function RoleStatusBadge({ status }: { status: RoleStatus }) {
  const { t } = useI18n()
  const meta = getRoleStatusMeta(status, t)

  return <Badge variant={meta.badgeVariant}>{meta.label}</Badge>
}
