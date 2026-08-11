import { Badge } from "@ooiai/stackloom-ui/components/reui/badge"
import { getPermStatusMeta } from "@/features/permission-management/lib/permission.helpers"
import { useI18n } from "@/shared/i18n/provider"
import type { PermStatus } from "@/features/permission-management/api/permission.contracts"

export function PermStatusBadge({ status }: { status: PermStatus }) {
  const { t } = useI18n()
  const meta = getPermStatusMeta(status, t)

  return <Badge variant={meta.badgeVariant}>{meta.label}</Badge>
}
