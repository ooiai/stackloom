import { createFileRoute } from "@tanstack/react-router"
import { NotificationInboxPageContainer, useNotificationInboxController } from "@/features/notifications"
export const Route = createFileRoute("/_admin/tools/notifications/inbox")({ component: NotificationInboxRoute })
function NotificationInboxRoute() { return <NotificationInboxPageContainer {...useNotificationInboxController()} /> }
