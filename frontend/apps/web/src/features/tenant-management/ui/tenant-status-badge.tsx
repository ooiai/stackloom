import { Badge } from "@ooiai/stackloom-ui/components/reui/badge"
import { getTenantStatusMeta } from "@/features/tenant-management/lib/tenant.helpers"
import { useI18n } from "@/shared/i18n/provider"
import type { TenantStatus } from "@/features/tenant-management/api/tenant.contracts"

export function TenantStatusBadge({ status }: { status: TenantStatus }) {
  const { t } = useI18n()
  const meta = getTenantStatusMeta(status, t)

  return <Badge variant={meta.badgeVariant}>{meta.label}</Badge>
}
