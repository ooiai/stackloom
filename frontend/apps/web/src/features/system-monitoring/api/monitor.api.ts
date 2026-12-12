import { post } from "@/shared/api/http/client"
import type {
  ClusterMetrics,
  ClusterMetricsQuery,
  MonitorMetrics,
} from "./monitor.contracts"

export const monitorApi = {
  getClusterMetrics: (
    query: ClusterMetricsQuery,
    signal: AbortSignal
  ): Promise<ClusterMetrics> =>
    post("/apiv1/sys/monitor/cluster_metrics", query, { signal }),
  getMetrics: (signal: AbortSignal): Promise<MonitorMetrics> =>
    post("/apiv1/sys/monitor/metrics", {}, { signal }),
}
