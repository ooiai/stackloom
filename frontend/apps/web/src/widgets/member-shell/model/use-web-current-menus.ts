"use client"

import { useQuery } from "@tanstack/react-query"

import { headerSharedQueryOptions } from "@/entities/account"
import { navigationApi } from "@/entities/navigation"

export const WEB_CURRENT_MENUS_QUERY_KEY = ["webCurrentMenus"] as const

export function useWebCurrentMenus() {
  const query = useQuery({
    queryKey: [...WEB_CURRENT_MENUS_QUERY_KEY],
    queryFn: async () => {
      try {
        return await navigationApi.listCurrentMenus("FRONTEND")
      } catch {
        return []
      }
    },
    ...headerSharedQueryOptions,
  })

  return {
    ...query,
    menus: query.data ?? [],
  }
}
