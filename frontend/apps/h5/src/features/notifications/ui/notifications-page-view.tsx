import { useI18n } from "@ooiai/stackloom-i18n"
import { formatDateTime } from "@ooiai/stackloom-toolkit/date"
import { Button } from "@ooiai/stackloom-ui/components/ui/button"
import { Skeleton } from "@ooiai/stackloom-ui/components/ui/skeleton"

import type { NotificationViewModel } from "../lib/notification.helpers"

import { useNotificationsController } from "../model/use-notifications-controller"

export function NotificationsPage() {
  const { view } = useNotificationsController()
  return <NotificationsPageView {...view} />
}

interface NotificationsPageViewProps {
  items: NotificationViewModel[]
  total: number
  unreadCount: number
  unreadOnly: boolean
  page: number
  totalPages: number
  hasPreviousPage: boolean
  hasNextPage: boolean
  isLoading: boolean
  isBusy: boolean
  isError: boolean
  onUnreadOnlyChange(value: boolean): void
  onPageChange(page: number): void
  onRetry(): void
  onMarkRead(id: string): void
  onMarkAllRead(): void
}

export function NotificationsPageView({
  items,
  total,
  unreadCount,
  unreadOnly,
  page,
  totalPages,
  hasPreviousPage,
  hasNextPage,
  isLoading,
  isBusy,
  isError,
  onUnreadOnlyChange,
  onPageChange,
  onRetry,
  onMarkRead,
  onMarkAllRead,
}: NotificationsPageViewProps) {
  const { t } = useI18n()

  return (
    <section className="space-y-5" aria-labelledby="notifications-title">
      <div className="space-y-1">
        <h1 id="notifications-title" className="text-2xl font-semibold">
          {t("notifications.title")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("notifications.summary", { total, unread: unreadCount })}
        </p>
      </div>

      <div className="flex items-center justify-between gap-3 rounded-2xl border bg-card p-3">
        <Button
          type="button"
          size="sm"
          variant={unreadOnly ? "default" : "outline"}
          aria-pressed={unreadOnly}
          onClick={() => onUnreadOnlyChange(!unreadOnly)}
        >
          {t("notifications.actions.unreadOnly")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={unreadCount === 0 || isBusy}
          onClick={onMarkAllRead}
        >
          {t("notifications.actions.markAllRead")}
        </Button>
      </div>

      {isLoading ? (
        <div data-testid="notifications-loading" className="space-y-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="space-y-2 rounded-2xl border p-4">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          ))}
        </div>
      ) : isError ? (
        <div role="alert" className="rounded-2xl border border-destructive/40 p-5 text-center">
          <p className="text-sm font-medium text-destructive">
            {t("notifications.error")}
          </p>
          <Button className="mt-3" type="button" variant="outline" onClick={onRetry}>
            {t("common.actions.retry")}
          </Button>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed px-5 py-12 text-center text-sm text-muted-foreground">
          {t("notifications.empty")}
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <article key={item.id} className="rounded-2xl border bg-card p-4 shadow-sm">
              <div className="flex items-start gap-3">
                <span
                  className={item.isUnread ? "mt-2 size-2 shrink-0 rounded-full bg-primary" : "mt-2 size-2 shrink-0 rounded-full bg-muted"}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1 space-y-2">
                  <h2 className="font-semibold">{item.title}</h2>
                  <p className="text-sm leading-6 text-muted-foreground">{item.body}</p>
                  <div className="flex items-center justify-between gap-2">
                    <time className="text-xs text-muted-foreground" dateTime={item.createdAt}>
                      {formatDateTime(item.createdAt)}
                    </time>
                    {item.isUnread ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() => onMarkRead(item.id)}
                      >
                        {t("notifications.actions.markRead")}
                      </Button>
                    ) : null}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {!isLoading && !isError && items.length > 0 ? (
        <div className="flex items-center justify-between gap-3 pt-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!hasPreviousPage || isBusy}
            onClick={() => onPageChange(page - 1)}
          >
            {t("common.actions.previous")}
          </Button>
          <p className="text-xs text-muted-foreground">
            {t("notifications.pagination", { page, totalPages })}
          </p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!hasNextPage || isBusy}
            onClick={() => onPageChange(page + 1)}
          >
            {t("common.actions.next")}
          </Button>
        </div>
      ) : null}
    </section>
  )
}
