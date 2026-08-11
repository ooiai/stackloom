"use client"

import { useSearchParams } from "@/shared/routing/navigation"

export function useStatsController() {
  const searchParams = useSearchParams()
  return { days: resolveDays(searchParams.get("days")) }
}

function resolveDays(value: string | null) {
  const days = Number(value)
  return Number.isFinite(days) && days > 0 ? days : 30
}
