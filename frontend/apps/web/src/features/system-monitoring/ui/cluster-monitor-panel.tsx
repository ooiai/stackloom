import { Button } from "@ooiai/stackloom-ui/components/ui/button"
import { Skeleton } from "@ooiai/stackloom-ui/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ooiai/stackloom-ui/components/ui/table"
import { useI18n } from "@/shared/i18n/provider"
import type { ClusterMetrics } from "../api/monitor.contracts"
import { CLUSTER_PAGE_SIZE } from "../model/use-monitor-controller"

interface ClusterMonitorPanelProps {
  data?: ClusterMetrics
  allowed: boolean
  accessLoading: boolean
  isError: boolean
  currentRun?: string
  offset: number
  selection: string | null
  onSelect: (id: string) => void
  onPage: (offset: number) => void
}

export function ClusterMonitorPanel({
  data,
  allowed,
  accessLoading,
  isError,
  currentRun,
  offset,
  selection,
  onSelect,
  onPage,
}: ClusterMonitorPanelProps) {
  const { t, locale } = useI18n()
  if (accessLoading || (allowed && !data && !isError)) {
    return (
      <div role="status" className="space-y-3">
        <span className="sr-only">{t("monitor.cluster_loading")}</span>
        <Skeleton className="h-5 w-48 motion-reduce:animate-none" />
        <Skeleton className="h-9 w-full motion-reduce:animate-none" />
      </div>
    )
  }
  if (!allowed || !data?.configured || !data.available) {
    const message = isError
      ? "cluster_failed"
      : !allowed
        ? "cluster_forbidden"
        : !data?.configured
          ? "cluster_unconfigured"
          : "cluster_unavailable"
    return (
      <p role="status" className="text-sm text-muted-foreground">
        {t(`monitor.${message}`)}
      </p>
    )
  }

  const summary = [
    ["cluster_reported", data.total],
    ["online_count", data.online_count],
    ["offline_count", data.offline_count],
    ["conflict_count", data.conflict_count],
  ] as const

  return (
    <section
      className="space-y-3 [&_[data-slot=table-container]]:max-h-64"
      aria-label={t("monitor.cluster_view")}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold">
          {data.environment} / {data.cluster}
        </h2>
        <dl className="flex flex-wrap gap-x-5 gap-y-2 text-xs">
          {summary.map(
            ([key, count]) =>
              count !== undefined && (
                <div key={key} className="flex items-baseline gap-1.5">
                  <dt className="text-muted-foreground">
                    {t(`monitor.${key}`)}
                  </dt>
                  <dd className="font-semibold tabular-nums">{count}</dd>
                </div>
              )
          )}
        </dl>
      </div>
      {data.capacity_reached && (
        <p role="alert">{t("monitor.cluster_capacity")}</p>
      )}
      {data.total === 0 ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t("monitor.cluster_empty")}
        </p>
      ) : (
        <Table>
          <TableHeader className="sticky top-0 z-10 bg-card">
            <TableRow>
              <TableHead>{t("monitor.cluster_node")}</TableHead>
              <TableHead>{t("monitor.cluster_instance")}</TableHead>
              <TableHead>{t("monitor.view_scope")}</TableHead>
              <TableHead>{t("monitor.cluster_heartbeat")}</TableHead>
              <TableHead>{t("monitor.cluster_last_seen")}</TableHead>
              <TableHead>
                <span className="sr-only">{t("monitor.cluster_select")}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.nodes.map((node) => (
              <TableRow
                key={node.id}
                data-state={selection === node.id ? "selected" : undefined}
              >
                <TableCell className="font-medium">
                  {node.node_id}
                  {node.scope === "application" &&
                    node.run_id === currentRun && (
                      <span className="ml-2 text-xs text-primary">
                        {t("monitor.last_diagnosed")}
                      </span>
                    )}
                </TableCell>
                <TableCell>
                  {node.instance_id}
                  <span
                    title={node.run_id}
                    className="ml-2 font-mono text-xs text-muted-foreground"
                  >
                    {node.run_id.slice(0, 8)}
                  </span>
                </TableCell>
                <TableCell>
                  {t(
                    node.scope === "host"
                      ? "monitor.cluster_host"
                      : "monitor.cluster_application"
                  )}
                </TableCell>
                <TableCell>
                  <span
                    className={
                      node.conflict || !node.online
                        ? "font-medium text-destructive"
                        : ""
                    }
                  >
                    {t(
                      node.conflict
                        ? "monitor.conflict_label"
                        : node.online
                          ? "monitor.cluster_online"
                          : "monitor.cluster_offline"
                    )}
                  </span>
                </TableCell>
                <TableCell>
                  {new Date(node.last_seen_ms).toLocaleString(locale)}
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="outline"
                    size="sm"
                    aria-pressed={selection === node.id}
                    aria-label={`${t("monitor.cluster_select")} ${node.node_id} / ${node.instance_id} / ${node.run_id.slice(0, 8)}`}
                    onClick={() => onSelect(node.id)}
                  >
                    {t(
                      selection === node.id
                        ? "monitor.selected"
                        : "monitor.cluster_select"
                    )}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {(offset > 0 || data.total > CLUSTER_PAGE_SIZE) && (
        <div className="flex items-center justify-end gap-3">
          <Button
            variant="outline"
            size="sm"
            disabled={offset === 0}
            onClick={() => onPage(Math.max(0, offset - CLUSTER_PAGE_SIZE))}
          >
            {t("monitor.cluster_previous")}
          </Button>
          <span className="text-xs tabular-nums">
            {data.nodes.length
              ? `${offset + 1}–${offset + data.nodes.length} / `
              : ""}
            {data.total}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={offset + CLUSTER_PAGE_SIZE >= data.total}
            onClick={() => onPage(offset + CLUSTER_PAGE_SIZE)}
          >
            {t("monitor.cluster_next")}
          </Button>
        </div>
      )}
    </section>
  )
}
