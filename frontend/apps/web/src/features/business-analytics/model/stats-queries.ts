import { useQuery, queryOptions } from "@tanstack/react-query"
import { statsApi } from "../api/stats.api"

export const statsQueries = {
  overview: (days: number) =>
    queryOptions({
      refetchOnMount: true,
      queryKey: ["stats", "overview", days],
      queryFn: ({ signal }) => statsApi.overview({ days }, signal),
    }),
  growth: (days: number) =>
    queryOptions({
      refetchOnMount: true,
      queryKey: ["stats", "growth", days],
      queryFn: ({ signal }) => statsApi.growth({ days }, signal),
    }),
  retention: (days: number) =>
    queryOptions({
      refetchOnMount: true,
      queryKey: ["stats", "retention", days],
      queryFn: ({ signal }) => statsApi.retention({ days }, signal),
    }),
  behavior: (days: number) =>
    queryOptions({
      refetchOnMount: true,
      queryKey: ["stats", "behavior", days],
      queryFn: ({ signal }) => statsApi.behavior({ days }, signal),
    }),
  funnel: (days: number) =>
    queryOptions({
      refetchOnMount: true,
      queryKey: ["stats", "funnel", days],
      queryFn: ({ signal }) => statsApi.funnel({ days }, signal),
    }),
}

export function useOverviewStats(days: number) {
  return useQuery(statsQueries.overview(days))
}

export function useGrowthStats(days: number) {
  return useQuery(statsQueries.growth(days))
}

export function useRetentionStats(days: number) {
  return useQuery(statsQueries.retention(days))
}

export function useBehaviorStats(days: number) {
  return useQuery(statsQueries.behavior(days))
}

export function useFunnelStats(days: number) {
  return useQuery(statsQueries.funnel(days))
}
