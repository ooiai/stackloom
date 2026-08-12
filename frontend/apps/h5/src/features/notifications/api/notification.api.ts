import { h5Http } from "@/entities/session"

import type {
  MarkReadNotificationsParam,
  NotificationUnreadCountData,
  PageUserNotificationParam,
  PaginateUserNotification,
} from "./notification.contracts"

const INBOX_PREFIX = "/apiv1/shared/notifications"

export const h5NotificationApi = {
  page: (params: PageUserNotificationParam): Promise<PaginateUserNotification> =>
    h5Http.post(`${INBOX_PREFIX}/page`, params),
  unreadCount: (): Promise<NotificationUnreadCountData> =>
    h5Http.post(`${INBOX_PREFIX}/unread_count`, {}),
  markRead: (params: MarkReadNotificationsParam): Promise<void> =>
    h5Http.post(`${INBOX_PREFIX}/mark_read`, params),
  markAllRead: (): Promise<void> =>
    h5Http.post(`${INBOX_PREFIX}/mark_all_read`, {}),
}
