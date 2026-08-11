"use client"

import { useQuery } from "@tanstack/react-query"

import { currentTenantApi } from "@/entities/tenant"

export const MY_TENANTS_QUERY_KEY = ["myTenants"] as const

export function useMyTenants() {
  return useQuery({
    queryKey: [...MY_TENANTS_QUERY_KEY],
    queryFn: () => currentTenantApi.listMine(),
    staleTime: 60 * 1000,
    refetchOnWindowFocus: true,
    refetchOnMount: true,
  })
}
