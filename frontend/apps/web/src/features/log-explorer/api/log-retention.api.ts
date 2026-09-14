import { post } from "@/shared/api/http/client"
import type { LogRetentionPolicy } from "./log.contracts"

const prefix = "/apiv1/base/logs/retention"
export const logRetentionApi = {
  getPolicy: (logType: string, signal?: AbortSignal): Promise<LogRetentionPolicy> => post(`${prefix}/get`, { log_type: logType }, { signal }),
  updatePolicy: (logType: string, retentionDays: number | null): Promise<LogRetentionPolicy> => post(`${prefix}/update`, { log_type: logType, retention_days: retentionDays }),
}
