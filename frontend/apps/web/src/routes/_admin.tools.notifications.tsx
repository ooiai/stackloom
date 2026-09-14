import { validateStringSearch } from "@/shared/routing/search"
import { createFileRoute, Outlet, useChildMatches } from "@tanstack/react-router"
import { NotificationsPageContainer, NotificationsRuleDialog, NotificationsSendDialog, NotificationsTemplateDialog, useNotificationsController } from "@/features/notifications"
export const Route = createFileRoute("/_admin/tools/notifications")({ validateSearch: validateStringSearch, component: NotificationsLayoutRoute })
function NotificationsRoute() { const controller = useNotificationsController(); return <><NotificationsPageContainer {...controller.view} /><NotificationsSendDialog {...controller.sendDialog} /><NotificationsTemplateDialog {...controller.templateDialog} /><NotificationsRuleDialog {...controller.ruleDialog} /></> }

function NotificationsLayoutRoute() {
  const hasChild = useChildMatches({ select: (matches) => matches.length > 0 })
  return hasChild ? <Outlet /> : <NotificationsRoute />
}
