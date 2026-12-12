import { ArrowLeftIcon, RefreshCwIcon } from "lucide-react"
import { ManagementPageHeader } from "@ooiai/stackloom-ui/components/topui/management-page-header"
import { Button } from "@ooiai/stackloom-ui/components/ui/button"
import { Skeleton } from "@ooiai/stackloom-ui/components/ui/skeleton"
import { Spinner } from "@ooiai/stackloom-ui/components/ui/spinner"
import { usePermissionAccess } from "@/entities/account"
import { useI18n } from "@/shared/i18n/provider"
import {
  CLUSTER_MONITOR_PERMISSION,
  useMonitorController,
} from "../model/use-monitor-controller"
import { ClusterMonitorPanel } from "./cluster-monitor-panel"
import { MonitorPageContainer } from "./monitor-page-container"
import { SelectedNodeDetails } from "./selected-node-details"

export function MonitorPage() {
  const access = usePermissionAccess()
  // Node selections and trends belong to one authenticated monitoring scope.
  const scope = [
    access.user?.id,
    access.user?.tenant_id,
    access.hasPerm(CLUSTER_MONITOR_PERMISSION),
  ]
  return <MonitorWorkspace key={JSON.stringify(scope)} access={access} />
}

function MonitorWorkspace({
  access,
}: {
  access: ReturnType<typeof usePermissionAccess>
}) {
  const { t, locale } = useI18n()
  const monitor = useMonitorController(access)
  const { cluster, metrics, selection, selected } = monitor
  const sampledAt = metrics?.snapshot.sampled_at_ms

  return (
    <div className="space-y-6 p-6">
      <ManagementPageHeader
        title={t("monitor.title")}
        description={t("monitor.description")}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={monitor.refresh}
            disabled={!monitor.canRefresh || monitor.isFetching}
            aria-busy={monitor.isFetching}
          >
            {monitor.isFetching ? (
              <Spinner className="size-4" aria-hidden="true" />
            ) : (
              <RefreshCwIcon className="size-4" />
            )}
            {t("monitor.refresh")}
          </Button>
        }
      >
        <ClusterMonitorPanel
          data={cluster}
          allowed={access.hasPerm(CLUSTER_MONITOR_PERMISSION)}
          accessLoading={access.isLoading}
          isError={monitor.directoryError || access.isError}
          currentRun={metrics?.snapshot.source_id}
          offset={monitor.offset}
          selection={selection}
          onSelect={monitor.setSelection}
          onPage={monitor.setOffset}
        />
      </ManagementPageHeader>

      {selection === null ? (
        <section aria-label={t("monitor.local_view")} className="space-y-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <h2 className="text-lg font-semibold">
                {t("monitor.local_view")}
              </h2>
              {metrics?.snapshot.hostname && sampledAt !== 0 && (
                <span className="text-sm font-medium">
                  {metrics.snapshot.hostname}
                  {metrics.snapshot.source_id &&
                    ` / ${metrics.snapshot.source_id.slice(0, 8)}`}
                </span>
              )}
              {sampledAt != null && sampledAt > 0 && (
                <span className="text-xs text-muted-foreground">
                  {t("monitor.cluster_sampled_at")} ·{" "}
                  {new Date(sampledAt).toLocaleString(locale)}
                </span>
              )}
            </div>
            <p className="text-sm text-muted-foreground">
              {t("monitor.local_scope")}
            </p>
          </div>
          {monitor.localError ? (
            <p role="alert">{t("monitor.cluster_failed")}</p>
          ) : (
            <MonitorPageContainer
              metrics={metrics}
              snapshotHistory={monitor.history}
            />
          )}
        </section>
      ) : (
        <div className="space-y-4">
          <Button
            variant="outline"
            size="sm"
            onClick={() => monitor.setSelection(null)}
          >
            <ArrowLeftIcon className="size-4" />
            {t("monitor.back_to_current")}
          </Button>
          {monitor.isSelecting ? (
            <Skeleton
              role="status"
              aria-label={t("monitor.cluster_loading")}
              className="h-32 motion-reduce:animate-none"
            />
          ) : (
            cluster?.available &&
            cluster.configured &&
            (selected ? (
              <SelectedNodeDetails
                node={selected}
                snapshot={monitor.snapshot}
                history={monitor.history}
                sampledAt={cluster.snapshot?.sampled_at_ms}
                redisPool={cluster.redis_pool}
              />
            ) : (
              <p role="status">{t("monitor.cluster_missing")}</p>
            ))
          )}
        </div>
      )}
    </div>
  )
}
