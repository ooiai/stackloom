"use client"

import { useSyncExternalStore } from "react"
import { useQuery } from "@tanstack/react-query"
import { accountProfileQueryOptions } from "@/entities/account"
import { webSession } from "@/shared/api/http/session"

const subscribe = () => () => {}
export type AuthVerificationState = ReturnType<typeof useAuthVerification>
export function useAuthVerification() {
  const mounted = useSyncExternalStore(subscribe, () => true, () => false)
  useSyncExternalStore(webSession.subscribe, webSession.getVersion, () => 0)
  const hasToken = mounted && Boolean(webSession.get())
  const query = useQuery({ ...accountProfileQueryOptions(), enabled: hasToken, retry: false })
  return {
    isLoading: !mounted || (hasToken && query.isPending),
    isAuthenticated: hasToken && query.isSuccess,
    user: hasToken ? query.data ?? null : null,
    error: query.error,
  }
}
