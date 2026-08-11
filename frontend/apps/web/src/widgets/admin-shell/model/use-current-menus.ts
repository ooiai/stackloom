"use client"

import { useQuery } from "@tanstack/react-query"

import {
  CURRENT_MENUS_QUERY_KEY,
  headerSharedQueryOptions,
} from "@/entities/account"
import { navigationApi } from "@/entities/navigation"

export function useCurrentMenus() {
  const query = useQuery({
    queryKey: [...CURRENT_MENUS_QUERY_KEY],
    queryFn: () => navigationApi.listCurrentMenus(),
    ...headerSharedQueryOptions,
  })

  return {
    ...query,
    menus: query.data ?? [],
  }
}
