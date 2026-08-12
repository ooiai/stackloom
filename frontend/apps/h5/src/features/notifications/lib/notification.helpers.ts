import type { UserNotificationData } from "../api/notification.contracts.ts"

export interface NotificationViewModel {
  id: string
  title: string
  body: string
  actionUrl: string | null
  createdAt: string
  isUnread: boolean
}

export function toNotificationViewModel(
  notification: UserNotificationData,
): NotificationViewModel {
  return {
    id: notification.id,
    title: notification.title,
    body: notification.body,
    actionUrl: notification.action_url,
    createdAt: notification.created_at,
    isUnread: notification.read_at === null,
  }
}

export function getNotificationPageMeta({
  page,
  pageSize,
  total,
}: {
  page: number
  pageSize: number
  total: number
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const boundedPage = Math.min(Math.max(1, page), totalPages)
  return {
    page: boundedPage,
    totalPages,
    hasPreviousPage: boundedPage > 1,
    hasNextPage: boundedPage < totalPages,
  }
}

export function getPageAfterNotificationResponse({
  page,
  pageSize,
  responseTotal,
}: {
  page: number
  pageSize: number
  responseTotal: number | undefined
}) {
  if (responseTotal === undefined) return page
  return getNotificationPageMeta({
    page,
    pageSize,
    total: responseTotal,
  }).page
}
