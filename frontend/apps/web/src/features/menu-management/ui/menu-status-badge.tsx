import { Badge } from "@ooiai/stackloom-ui/components/reui/badge"
import { getMenuStatusMeta } from "@/features/menu-management/lib/menu.helpers"
import { useI18n } from "@/shared/i18n/provider"
import type { MenuStatus } from "@/features/menu-management/api/menu.contracts"

export function MenuStatusBadge({ status }: { status: MenuStatus }) {
  const { t } = useI18n()
  const meta = getMenuStatusMeta(status, t)

  return <Badge variant={meta.badgeVariant}>{meta.label}</Badge>
}
