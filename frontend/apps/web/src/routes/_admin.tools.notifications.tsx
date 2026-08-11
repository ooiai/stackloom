import { createFileRoute } from "@tanstack/react-router"
import { NotificationsPageContainer, NotificationsRuleDialog, NotificationsSendDialog, NotificationsTemplateDialog, useNotificationsController } from "@/features/notifications"
export const Route = createFileRoute("/_admin/tools/notifications")({ component: NotificationsRoute })
function NotificationsRoute() { const controller = useNotificationsController(); return <><NotificationsPageContainer {...controller.view} /><NotificationsSendDialog {...controller.sendDialog} /><NotificationsTemplateDialog {...controller.templateDialog} /><NotificationsRuleDialog {...controller.ruleDialog} /></> }
