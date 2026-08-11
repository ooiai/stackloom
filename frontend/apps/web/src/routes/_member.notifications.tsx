import { createFileRoute } from "@tanstack/react-router"
import { NotificationsPageView, useWebNotificationsController } from "@/features/notifications"
export const Route = createFileRoute("/_member/notifications")({ component: MemberNotificationsRoute })
function MemberNotificationsRoute() { return <NotificationsPageView {...useWebNotificationsController()} /> }
