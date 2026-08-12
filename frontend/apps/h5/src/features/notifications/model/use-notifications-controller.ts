import { useEffect, useMemo, useState } from "react"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { h5NotificationApi } from "../api/notification.api"
import {
  getPageAfterNotificationResponse,
  getNotificationPageMeta,
  toNotificationViewModel,
} from "../lib/notification.helpers"

const PAGE_SIZE = 10

export function useNotificationsController() {
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)
  const [unreadOnly, setUnreadOnly] = useState(false)
  const offset = (page - 1) * PAGE_SIZE

  const unreadCountQuery = useQuery({
    queryKey: ["shared", "notifications", "unread-count"],
    queryFn: h5NotificationApi.unreadCount,
  })
  const notificationsQuery = useQuery({
    queryKey: [
      "shared",
      "notifications",
      "page",
      { archived: false, unread_only: unreadOnly, limit: PAGE_SIZE, offset },
    ],
    queryFn: () =>
      h5NotificationApi.page({
        archived: false,
        unread_only: unreadOnly,
        limit: PAGE_SIZE,
        offset,
      }),
  })

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["shared", "notifications", "unread-count"],
      }),
      queryClient.invalidateQueries({
        queryKey: ["shared", "notifications", "page"],
      }),
    ])
  }
  const markReadMutation = useMutation({
    mutationFn: (id: string) => h5NotificationApi.markRead({ ids: [id] }),
    onSuccess: refresh,
  })
  const markAllReadMutation = useMutation({
    mutationFn: h5NotificationApi.markAllRead,
    onSuccess: refresh,
  })

  const items = useMemo(
    () =>
      (notificationsQuery.data?.items ?? []).map(toNotificationViewModel),
    [notificationsQuery.data?.items],
  )
  const responseTotal = notificationsQuery.data?.total
  const total = responseTotal ?? 0
  const pageMeta = getNotificationPageMeta({
    page,
    pageSize: PAGE_SIZE,
    total,
  })

  useEffect(() => {
    if (responseTotal === undefined) return
    // The server response bounds local navigation; returning the current value avoids a redundant render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPage((currentPage) => {
      const nextPage = getPageAfterNotificationResponse({
        page: currentPage,
        pageSize: PAGE_SIZE,
        responseTotal,
      })
      return nextPage === currentPage ? currentPage : nextPage
    })
  }, [responseTotal])

  return {
    view: {
      items,
      total,
      unreadCount: unreadCountQuery.data?.count ?? 0,
      unreadOnly,
      ...pageMeta,
      isLoading: notificationsQuery.isPending,
      isBusy:
        notificationsQuery.isFetching ||
        unreadCountQuery.isFetching ||
        markReadMutation.isPending ||
        markAllReadMutation.isPending,
      isError: notificationsQuery.isError,
      onUnreadOnlyChange: (nextUnreadOnly: boolean) => {
        setUnreadOnly(nextUnreadOnly)
        setPage(1)
      },
      onPageChange: setPage,
      onRetry: () => {
        void Promise.all([
          notificationsQuery.refetch(),
          unreadCountQuery.refetch(),
        ])
      },
      onMarkRead: (id: string) => markReadMutation.mutate(id),
      onMarkAllRead: () => markAllReadMutation.mutate(),
    },
  }
}
