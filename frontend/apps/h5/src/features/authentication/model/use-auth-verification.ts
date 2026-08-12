import { useSyncExternalStore } from "react"

import { hasH5Session } from "@/entities/session"

const subscribe = () => () => {}

export function useAuthVerification() {
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  )

  return {
    isLoading: !mounted,
    isAuthenticated: mounted && hasH5Session(),
  }
}
