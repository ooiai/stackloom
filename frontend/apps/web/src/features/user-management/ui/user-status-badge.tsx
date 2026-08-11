import { Badge } from "@ooiai/stackloom-ui/components/reui/badge"
import { getUserStatusMeta } from "@/features/user-management/lib/user.helpers"
import { useI18n } from "@/shared/i18n/provider"
import type { UserStatus } from "@/features/user-management/api/user.contracts"

interface UserStatusBadgeProps {
  status: UserStatus
}

export function UserStatusBadge({ status }: UserStatusBadgeProps) {
  const { t } = useI18n()
  const meta = getUserStatusMeta(status, t)

  return (
    <Badge variant={meta.badgeVariant} radius="full">
      {meta.label}
    </Badge>
  )
}
