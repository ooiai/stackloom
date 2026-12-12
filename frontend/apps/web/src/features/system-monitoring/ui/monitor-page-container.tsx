"use client"

import { memo } from "react"
import { Skeleton } from "@ooiai/stackloom-ui/components/ui/skeleton"
import { useI18n } from "@/shared/i18n/provider"
import type { MonitorMetrics, SystemSnapshot } from "@/features/system-monitoring/api/monitor.contracts"
import { MonitorAppStatsGrid } from "./monitor-app-stats-grid"
import { MonitorBusinessSummary } from "./monitor-business-summary"
import { MonitorDatabaseGrid } from "./monitor-database-grid"
import { MonitorDatabaseTopQueries } from "./monitor-database-top-queries"
import { MonitorDbRowsChart } from "./monitor-db-rows-chart"
import { MonitorGpuChart } from "./monitor-gpu-chart"
import { MonitorGpuGrid } from "./monitor-gpu-grid"
import { MonitorLatencyChart } from "./monitor-latency-chart"
import { MonitorNodeResources } from "./monitor-node-resources"
import { MonitorOverviewStrip } from "./monitor-overview-strip"
import { MonitorProcessGrid } from "./monitor-process-grid"
import { MonitorRedisGrid } from "./monitor-redis-grid"
import { MonitorRedisHitChart } from "./monitor-redis-hit-chart"
import { MonitorRequestChart } from "./monitor-request-chart"
import { MonitorSectionGroup } from "./monitor-section-group"
import { MonitorStatusChart } from "./monitor-status-chart"
import { MonitorTopEndpoints } from "./monitor-top-endpoints"

interface MonitorPageContainerProps {
  metrics: MonitorMetrics | undefined
  snapshotHistory: SystemSnapshot[]
}

export const MonitorPageContainer = memo(function MonitorPageContainer({
  metrics,
  snapshotHistory,
}: MonitorPageContainerProps) {
  const { t } = useI18n()

  return (
    <div className="space-y-8">
      {metrics ? <MonitorOverviewStrip metrics={metrics} /> : <OverviewSkeleton />}

      <MonitorSectionGroup
        title={t("monitor.group_charts")}
        description={t("monitor.group_charts_description")}
        summary={t("monitor.last_24_hours")}
      >
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-4">
          {!metrics ? (
            <>
              <Skeleton className="h-80 rounded-2xl motion-reduce:animate-none xl:col-span-3" />
              <Skeleton className="h-80 rounded-2xl motion-reduce:animate-none" />
            </>
          ) : (
            <>
              <div className="xl:col-span-3">
                <MonitorRequestChart hourlyStats={metrics.hourly_stats} />
              </div>
              <MonitorLatencyChart hourlyStats={metrics.hourly_stats} />
            </>
          )}
        </div>
        {metrics && (
          <MonitorStatusChart statusDistribution={metrics.status_distribution} />
        )}
      </MonitorSectionGroup>

      {metrics && (
        <MonitorDetails metrics={metrics} snapshotHistory={snapshotHistory} />
      )}
    </div>
  )
})

function OverviewSkeleton() {
  const { t } = useI18n()
  const cards = [
    [t("monitor.overview_requests"), t("monitor.overview_requests_hint")],
    [t("monitor.overview_errors"), t("monitor.overview_errors_hint")],
    [t("monitor.overview_latency"), t("monitor.overview_latency_hint")],
    [t("monitor.overview_runtime"), t("monitor.overview_runtime_hint")],
  ]

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      <span className="sr-only" role="status">
        {t("monitor.cluster_loading")}
      </span>
      {cards.map(([label, hint]) => (
        <div key={label} className="rounded-2xl border border-border/70 p-5 shadow-sm">
          <p className="text-sm text-muted-foreground">{label}</p>
          <Skeleton className="mt-1 h-9 w-24 bg-primary/10 motion-reduce:animate-none md:h-10" />
          <p className="mt-3 text-xs leading-5 text-muted-foreground">{hint}</p>
          <Skeleton className="mt-1.5 h-4 w-2/5 motion-reduce:animate-none" />
        </div>
      ))}
    </div>
  )
}

function MonitorDetails({
  metrics,
  snapshotHistory,
}: { metrics: MonitorMetrics; snapshotHistory: SystemSnapshot[] }) {
  const { t } = useI18n()
  const snapshotReady = metrics.snapshot.sampled_at_ms !== 0

  return (
    <>
      {/* Group 1: System Resources */}
      {snapshotReady ? (
        <MonitorNodeResources
          snapshot={metrics.snapshot}
          snapshotHistory={snapshotHistory}
          gpuStats={metrics.gpu_stats}
        />
      ) : (
        <p role="status" className="text-sm text-muted-foreground">
          {t("monitor.cluster_stale")}
        </p>
      )}

      {/* Group 1.5: GPU */}
      <MonitorSectionGroup
        title={t("monitor.group_gpu")}
        description={t("monitor.group_gpu_description")}
      >
        <MonitorGpuGrid gpuStats={metrics.gpu_stats} />
        <MonitorGpuChart gpuStats={metrics.gpu_stats} />
      </MonitorSectionGroup>

      {/* Group 2: App Runtime */}
      {snapshotReady && (
        <MonitorSectionGroup
          title={t("monitor.group_runtime")}
          description={t("monitor.group_runtime_description")}
        >
          <MonitorProcessGrid snapshot={metrics.snapshot} />
        </MonitorSectionGroup>
      )}

      {/* Group 3: Database */}
      <MonitorSectionGroup
        title={t("monitor.group_database")}
        description={t("monitor.group_database_description")}
      >
        <MonitorDatabaseGrid databaseStats={metrics.database_stats} />
        <MonitorDbRowsChart databaseStats={metrics.database_stats} />
        <MonitorDatabaseTopQueries databaseStats={metrics.database_stats} />
      </MonitorSectionGroup>

      {/* Group 4: Redis */}
      <MonitorSectionGroup
        title={t("monitor.group_redis")}
        description={t("monitor.group_redis_description")}
      >
        <MonitorRedisGrid redisStats={metrics.redis_stats} />
        <MonitorRedisHitChart redisStats={metrics.redis_stats} />
      </MonitorSectionGroup>

      {/* Group 5: App Performance */}
      <MonitorSectionGroup
        title={t("monitor.group_performance")}
        description={t("monitor.group_performance_description")}
      >
        <MonitorAppStatsGrid appStats={metrics.app_stats} />
      </MonitorSectionGroup>

      {/* Group 6: Business Overview */}
      <MonitorSectionGroup
        title={t("monitor.group_business")}
        description={t("monitor.group_business_description")}
      >
        <MonitorBusinessSummary businessSummary={metrics.business_summary} />
      </MonitorSectionGroup>

      {/* Group 8: Endpoint Analysis */}
      <MonitorSectionGroup
        title={t("monitor.group_endpoints")}
        description={t("monitor.group_endpoints_description")}
      >
        <MonitorTopEndpoints
          topSlow={metrics.top_slow_endpoints}
          topError={metrics.top_error_endpoints}
        />
      </MonitorSectionGroup>
    </>
  )
}
