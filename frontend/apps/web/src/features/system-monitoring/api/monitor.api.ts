import { post } from "@/shared/api/http/client"
import type { MonitorMetrics, ClusterMetrics, ClusterMetricsQuery } from "@/features/system-monitoring/api/monitor.contracts"

export const monitorApi = {
  getClusterMetrics: (query: ClusterMetricsQuery): Promise<ClusterMetrics> => post("/apiv1/sys/monitor/cluster_metrics", query),
  getMetrics: async (): Promise<MonitorMetrics> => post("/apiv1/sys/monitor/metrics", {}),
}
