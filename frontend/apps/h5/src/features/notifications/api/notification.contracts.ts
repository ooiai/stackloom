export interface UserNotificationData {
  id: string
  dispatch_id: string
  title: string
  body: string
  action_url: string | null
  read_at: string | null
  archived_at: string | null
  created_at: string
}

export interface PageUserNotificationParam {
  unread_only?: boolean
  archived?: boolean
  limit?: number
  offset?: number
}

export interface PaginateUserNotification {
  items: UserNotificationData[]
  total: number
}

export interface NotificationUnreadCountData {
  count: number
}

export interface MarkReadNotificationsParam {
  ids: string[]
}
