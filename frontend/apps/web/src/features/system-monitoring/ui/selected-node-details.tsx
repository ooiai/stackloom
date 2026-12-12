import { MetricCard } from "@ooiai/stackloom-ui/components/topui/metric-card"
import { useI18n } from "@/shared/i18n/provider"
import type {
  ClusterMetrics,
  ClusterNode,
  SystemSnapshot,
} from "../api/monitor.contracts"
import { MonitorNodeResources } from "./monitor-node-resources"
import { MonitorProcessGrid } from "./monitor-process-grid"
import { MonitorSectionGroup } from "./monitor-section-group"

interface SelectedNodeDetailsProps {
  node: ClusterNode
  snapshot: SystemSnapshot | null
  history: SystemSnapshot[]
  sampledAt?: number
  redisPool: ClusterMetrics["redis_pool"]
}

export function SelectedNodeDetails({
  node,
  snapshot,
  history,
  sampledAt,
  redisPool,
}: SelectedNodeDetailsProps) {
  const { t, locale } = useI18n()
  return (
    <section aria-label={t("monitor.cluster_details")} className="space-y-4">
      <div className="space-y-1">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h2 className="text-lg font-semibold">
            {node.node_id} / {node.instance_id}
          </h2>
          <span
            className="font-mono text-xs text-muted-foreground"
            title={node.run_id}
          >
            {node.run_id.slice(0, 8)}
          </span>
          {sampledAt != null && sampledAt > 0 && (
            <span className="text-xs text-muted-foreground">
              {t("monitor.cluster_sampled_at")} ·{" "}
              {new Date(sampledAt).toLocaleString(locale)}
            </span>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          {t(
            node.scope === "host"
              ? "monitor.cluster_host_scope"
              : "monitor.cluster_application_scope"
          )}
        </p>
      </div>
      {!snapshot ? (
        <p role="status">
          {t(
            node.conflict
              ? "monitor.cluster_conflict"
              : !node.online
                ? "monitor.cluster_offline"
                : "monitor.cluster_stale"
          )}
        </p>
      ) : (
        <>
          <MonitorNodeResources snapshot={snapshot} snapshotHistory={history} />
          {node.scope === "application" && (
            <MonitorSectionGroup title={t("monitor.group_runtime")}>
              <MonitorProcessGrid snapshot={snapshot} />
              <div className="grid gap-4 md:grid-cols-2">
                <MetricCard
                  label={t("monitor.db_pool")}
                  value={`${snapshot.db_pool_idle} / ${snapshot.db_pool_size}`}
                  hint={t("monitor.db_pool_hint")}
                />
                {redisPool && (
                  <MetricCard
                    label={t("monitor.redis_pool")}
                    value={`${redisPool.idle} / ${redisPool.size}`}
                    hint={`${t("monitor.cluster_pool_max")}: ${redisPool.max}`}
                  />
                )}
              </div>
            </MonitorSectionGroup>
          )}
          <p className="text-sm text-muted-foreground">
            {t("monitor.cluster_shared_scope")}
          </p>
        </>
      )}
    </section>
  )
}
