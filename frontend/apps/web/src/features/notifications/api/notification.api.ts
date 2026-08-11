import { post } from "@/shared/api/http/client"
import type {
  ArchiveNotificationsParam, CreateNotificationRuleParam, CreateNotificationTemplateParam,
  MarkReadNotificationsParam, NotificationDispatchData, NotificationRuleData,
  NotificationTemplateData, NotificationUnreadCountData, PageNotificationDispatchParam,
  PageNotificationRuleParam, PageNotificationTemplateParam, PageUserNotificationParam,
  PaginateNotificationDispatch, PaginateNotificationRule, PaginateNotificationTemplate,
  PaginateUserNotification, SendNotificationParam, UpdateNotificationRuleParam,
  UpdateNotificationTemplateParam,
} from "@/entities/notification"

const adminPrefix = "/apiv1/base/notifications"
const inboxPrefix = "/apiv1/shared/notifications"
export const notificationAdminApi = {
  pageDispatches: (params: PageNotificationDispatchParam): Promise<PaginateNotificationDispatch> => post(`${adminPrefix}/page`, params),
  send: (params: SendNotificationParam): Promise<NotificationDispatchData> => post(`${adminPrefix}/send`, params),
  pageTemplates: (params: PageNotificationTemplateParam): Promise<PaginateNotificationTemplate> => post(`${adminPrefix}/templates/page`, params),
  createTemplate: (params: CreateNotificationTemplateParam): Promise<NotificationTemplateData> => post(`${adminPrefix}/templates/create`, params),
  updateTemplate: (params: UpdateNotificationTemplateParam): Promise<NotificationTemplateData> => post(`${adminPrefix}/templates/update`, params),
  pageRules: (params: PageNotificationRuleParam): Promise<PaginateNotificationRule> => post(`${adminPrefix}/rules/page`, params),
  createRule: (params: CreateNotificationRuleParam): Promise<NotificationRuleData> => post(`${adminPrefix}/rules/create`, params),
  updateRule: (params: UpdateNotificationRuleParam): Promise<NotificationRuleData> => post(`${adminPrefix}/rules/update`, params),
}
export const notificationInboxApi = {
  page: (params: PageUserNotificationParam): Promise<PaginateUserNotification> => post(`${inboxPrefix}/page`, params),
  unreadCount: (): Promise<NotificationUnreadCountData> => post(`${inboxPrefix}/unread_count`, {}),
  markRead: (params: MarkReadNotificationsParam): Promise<void> => post(`${inboxPrefix}/mark_read`, params),
  markAllRead: (params: Record<string, never> = {}): Promise<void> => post(`${inboxPrefix}/mark_all_read`, params),
  archive: (params: ArchiveNotificationsParam): Promise<void> => post(`${inboxPrefix}/archive`, params),
}
