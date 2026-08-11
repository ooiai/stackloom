import { Badge } from "@ooiai/stackloom-ui/components/reui/badge"
import { getTenantApplyStatusMeta } from "@/features/tenant-application-review/lib/tenant-application.helpers"
import { useI18n } from "@/shared/i18n/provider"
import type { TenantApplyMembershipStatus } from "@/features/tenant-application-review/api/tenant-application.contracts"

interface TenantApplyStatusBadgeProps {
  status: TenantApplyMembershipStatus
}

export function TenantApplyStatusBadge({ status }: TenantApplyStatusBadgeProps) {
  const { t } = useI18n()
  const meta = getTenantApplyStatusMeta(status, t)

  return (
    <Badge variant={meta.badgeVariant} radius="full">
      {meta.label}
    </Badge>
  )
}
