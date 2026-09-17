import { post } from "@/shared/api/http/client"

export type MonitoringTool = "grafana" | "prometheus"
export interface ServiceStatus {
  configured: boolean
  healthy: boolean
  public_url: string | null
}
export interface MonitoringStatus {
  grafana: ServiceStatus
  prometheus: ServiceStatus
  targets_available: boolean
  targets: {
    job: string
    instance: string
    health: string
    last_scrape: string
  }[]
}

export const observabilityApi = {
  status: (): Promise<MonitoringStatus> =>
    post("/apiv1/sys/observability/status", {}),
}
