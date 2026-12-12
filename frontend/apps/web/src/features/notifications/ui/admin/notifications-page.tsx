import { NotificationsPageContainer } from "./notifications-page-container"
import { NotificationsRuleDialog } from "./notifications-rule-dialog"
import { NotificationsSendDialog } from "./notifications-send-dialog"
import { NotificationsTemplateDialog } from "./notifications-template-dialog"
import { useNotificationsController } from "../../model/use-notifications-controller"

export function NotificationsPage() {
  const controller = useNotificationsController()
  return (
    <>
      <NotificationsPageContainer {...controller.view} />
      <NotificationsSendDialog {...controller.sendDialog} />
      <NotificationsTemplateDialog {...controller.templateDialog} />
      <NotificationsRuleDialog {...controller.ruleDialog} />
    </>
  )
}
