import { Button } from "@ooiai/stackloom-ui/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ooiai/stackloom-ui/components/ui/table"
import { ManagementPageHeader } from "@ooiai/stackloom-ui/components/topui/management-page-header"
import { MetricCard } from "@ooiai/stackloom-ui/components/topui/metric-card"
import { useI18n } from "@/shared/i18n/provider"
import {
  CLUSTER_PAGE_SIZE,
  useClusterMonitor,
} from "../model/use-cluster-monitor"
import { MonitorSnapshotGrid } from "./monitor-snapshot-grid"
import { MonitorSystemInfo } from "./monitor-system-info"
import { MonitorProcessGrid } from "./monitor-process-grid"
import { MonitorCpuCoresGrid } from "./monitor-cpu-cores-grid"
import { MonitorLoadAvgGrid } from "./monitor-load-avg-grid"
import { MonitorNetworkGrid } from "./monitor-network-grid"

export function ClusterMonitorPanel() {
  const { t } = useI18n()
  const {
    allowed,
    accessLoading,
    query,
    data,
    history,
    offset,
    setOffset,
    selection,
    setSelection,
  } = useClusterMonitor()
  const selected = data?.selected
  const snapshot = data?.sample_fresh ? data.snapshot : null
  const state = accessLoading
    ? "cluster_loading"
    : !allowed
      ? "cluster_forbidden"
      : query.isError
        ? "cluster_failed"
        : !data
          ? "cluster_loading"
          : !data.configured
            ? "cluster_unconfigured"
            : !data.available
              ? "cluster_unavailable"
              : null
  return (
    <div className="space-y-6 p-6">
      <ManagementPageHeader
        title={t("monitor.cluster_view")}
        description={t("monitor.cluster_description")}
        actions={
          <Button
            variant="outline"
            size="sm"
            disabled={!allowed || query.isFetching}
            onClick={() => void query.refetch()}
          >
            {t("monitor.refresh")}
          </Button>
        }
      />
      {state ? (
        <p role="status">{t(`monitor.${state}`)}</p>
      ) : (
        data && (
          <>
            <p className="text-sm text-muted-foreground">
              {data.environment} / {data.cluster} ·{" "}
              {t("monitor.cluster_reported")}: {data.total}
            </p>
            {data.capacity_reached && (
              <p role="alert">{t("monitor.cluster_capacity")}</p>
            )}
            {data.total === 0 ? (
              <p role="status">{t("monitor.cluster_empty")}</p>
            ) : (
              <>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("monitor.cluster_node")}</TableHead>
                      <TableHead>{t("monitor.cluster_instance")}</TableHead>
                      <TableHead>{t("monitor.view_scope")}</TableHead>
                      <TableHead>{t("monitor.cluster_heartbeat")}</TableHead>
                      <TableHead>{t("monitor.cluster_last_seen")}</TableHead>
                      <TableHead>{t("monitor.cluster_select")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.nodes.map((node) => (
                      <TableRow
                        key={node.id}
                        data-state={
                          selection === node.id ? "selected" : undefined
                        }
                      >
                        <TableCell>{node.node_id}</TableCell>
                        <TableCell>
                          <div>{node.instance_id}</div>
                          <div className="text-xs text-muted-foreground">
                            {node.run_id.slice(0, 8)}
                          </div>
                        </TableCell>
                        <TableCell>
                          {t(
                            node.scope === "host"
                              ? "monitor.cluster_host"
                              : "monitor.cluster_application"
                          )}
                        </TableCell>
                        <TableCell>
                          {t(
                            node.conflict
                              ? "monitor.cluster_conflict"
                              : node.online
                                ? "monitor.cluster_online"
                                : "monitor.cluster_offline"
                          )}
                        </TableCell>
                        <TableCell>
                          {new Date(node.last_seen_ms).toLocaleString()}
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="outline"
                            size="sm"
                            aria-pressed={selection === node.id}
                            aria-label={`${t("monitor.cluster_select")} ${node.node_id} / ${node.instance_id} / ${node.run_id.slice(0, 8)}`}
                            onClick={() => setSelection(node.id)}
                          >
                            {t("monitor.cluster_select")}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <div className="flex items-center gap-3">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={offset === 0 || query.isFetching}
                    onClick={() =>
                      setOffset(Math.max(0, offset - CLUSTER_PAGE_SIZE))
                    }
                  >
                    {t("monitor.cluster_previous")}
                  </Button>
                  <span className="text-sm">
                    {Math.min(offset + 1, data.total)}–
                    {Math.min(offset + CLUSTER_PAGE_SIZE, data.total)} /{" "}
                    {data.total}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={
                      offset + CLUSTER_PAGE_SIZE >= data.total ||
                      query.isFetching
                    }
                    onClick={() => setOffset(offset + CLUSTER_PAGE_SIZE)}
                  >
                    {t("monitor.cluster_next")}
                  </Button>
                </div>
              </>
            )}
            {!selection ? (
              <p role="status">{t("monitor.cluster_choose")}</p>
            ) : !selected ? (
              <p role="status">{t("monitor.cluster_missing")}</p>
            ) : (
              <section
                className="space-y-4"
                aria-label={t("monitor.cluster_details")}
              >
                <h2 className="text-lg font-semibold">
                  {selected.node_id} / {selected.instance_id}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {t(
                    selected.scope === "host"
                      ? "monitor.cluster_host_scope"
                      : "monitor.cluster_application_scope"
                  )}
                </p>
                {data.snapshot?.sampled_at_ms && (
                  <p className="text-sm text-muted-foreground">
                    {t("monitor.cluster_sampled_at")}:{" "}
                    {new Date(data.snapshot.sampled_at_ms).toLocaleString()}
                  </p>
                )}
                {!snapshot ? (
                  <p role="status">
                    {t(
                      selected.conflict
                        ? "monitor.cluster_conflict"
                        : !selected.online
                          ? "monitor.cluster_offline"
                          : "monitor.cluster_stale"
                    )}
                  </p>
                ) : (
                  <>
                    <MonitorSystemInfo snapshot={snapshot} />
                    <MonitorSnapshotGrid
                      snapshot={snapshot}
                      snapshotHistory={history}
                    />
                    <MonitorCpuCoresGrid snapshot={snapshot} />
                    <MonitorNetworkGrid
                      snapshot={snapshot}
                      snapshotHistory={history}
                    />
                    <MonitorLoadAvgGrid snapshot={snapshot} />
                    {selected.scope === "application" && (
                      <>
                        <MonitorProcessGrid snapshot={snapshot} />
                        <div className="grid gap-4 md:grid-cols-2">
                          <MetricCard
                            label={t("monitor.db_pool")}
                            value={`${snapshot.db_pool_idle} / ${snapshot.db_pool_size}`}
                            hint={t("monitor.db_pool_hint")}
                          />
                          {data.redis_pool && (
                            <MetricCard
                              label={t("monitor.redis_pool")}
                              value={`${data.redis_pool.idle} / ${data.redis_pool.size}`}
                              hint={`${t("monitor.cluster_pool_max")}: ${data.redis_pool.max}`}
                            />
                          )}
                        </div>
                      </>
                    )}
                    <p className="text-sm text-muted-foreground">
                      {t("monitor.cluster_gpu_unavailable")}
                    </p>
                  </>
                )}
              </section>
            )}
            <p className="text-sm text-muted-foreground">
              {t("monitor.cluster_shared_scope")}
            </p>
          </>
        )
      )}
    </div>
  )
}
