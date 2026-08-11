"use client"

import { NotificationBellPopoverWithData } from "@/features/notifications"
import { ROUTER_ENUM } from "@/shared/config/enums"
import type { NotificationBellData } from "@/features/notifications"

export function WebHeaderNotificationBell({
  data,
}: {
  data: NotificationBellData
}) {
  return (
    <NotificationBellPopoverWithData
      data={data}
      viewAllHref={ROUTER_ENUM.NOTIFICATIONS}
    />
  )
}
