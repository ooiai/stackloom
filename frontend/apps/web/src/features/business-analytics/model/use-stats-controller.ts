"use client"

import { useRouteSearchState } from "@/shared/routing/use-route-search-state"
import { statsSearch } from "./stats-search"

export function useStatsController() {
  const [days] = useRouteSearchState(statsSearch)
  return { days }
}
