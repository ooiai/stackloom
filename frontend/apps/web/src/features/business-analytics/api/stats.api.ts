import { post } from "@/shared/api/http/client"
import type { StatsBehaviorData, StatsFunnelData, StatsGrowthData, StatsOverviewData, StatsQueryParam, StatsRetentionData } from "./stats.contracts"

const prefix = "/apiv1/base/stats"
export const statsApi = {
  overview: (params: StatsQueryParam): Promise<StatsOverviewData> => post(`${prefix}/overview`, params),
  growth: (params: StatsQueryParam): Promise<StatsGrowthData> => post(`${prefix}/growth`, params),
  retention: (params: StatsQueryParam): Promise<StatsRetentionData> => post(`${prefix}/retention`, params),
  behavior: (params: StatsQueryParam): Promise<StatsBehaviorData> => post(`${prefix}/behavior`, params),
  funnel: (params: StatsQueryParam): Promise<StatsFunnelData> => post(`${prefix}/funnel`, params),
}
