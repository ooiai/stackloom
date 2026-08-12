import { createFileRoute } from "@tanstack/react-router"

import {
  NotificationsPageView,
  useNotificationsController,
} from "@/features/notifications"

export const Route = createFileRoute("/_authenticated/notifications")({
  component: NotificationsRoute,
})

function NotificationsRoute() {
  const { view } = useNotificationsController()
  return <NotificationsPageView {...view} />
}
