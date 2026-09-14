import { post } from "@/shared/api/http/client"
import type { StatsBehaviorData, StatsFunnelData, StatsGrowthData, StatsOverviewData, StatsQueryParam, StatsRetentionData } from "./stats.contracts"

const prefix = "/apiv1/base/stats"
export const statsApi = {
  overview: (params: StatsQueryParam, signal?: AbortSignal): Promise<StatsOverviewData> => post(`${prefix}/overview`, params, { signal }),
  growth: (params: StatsQueryParam, signal?: AbortSignal): Promise<StatsGrowthData> => post(`${prefix}/growth`, params, { signal }),
  retention: (params: StatsQueryParam, signal?: AbortSignal): Promise<StatsRetentionData> => post(`${prefix}/retention`, params, { signal }),
  behavior: (params: StatsQueryParam, signal?: AbortSignal): Promise<StatsBehaviorData> => post(`${prefix}/behavior`, params, { signal }),
  funnel: (params: StatsQueryParam, signal?: AbortSignal): Promise<StatsFunnelData> => post(`${prefix}/funnel`, params, { signal }),
}
