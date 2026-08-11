import { post } from "@/shared/api/http/client"
import type { MonitorMetrics } from "@/features/system-monitoring/api/monitor.contracts"

export const monitorApi = {
  getMetrics: async (): Promise<MonitorMetrics> => post("/apiv1/sys/monitor/metrics", {}),
}
