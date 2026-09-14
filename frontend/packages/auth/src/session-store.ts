import type { AuthClientProfile } from "./client-profile.ts"
import { createBrowserTokenStore } from "./token-store.ts"
import type { AuthTokenResult } from "./contracts.ts"

/** Identity changes notify the app; routine refreshes keep its cache alive. */
export function createSessionStore(profile: AuthClientProfile) {
  const tokens = createBrowserTokenStore(profile)
  const listeners = new Set<() => void>()
  let version = 0
  const changed = () => {
    version += 1
    listeners.forEach((listener) => listener())
  }
  return {
    key: tokens.key,
    get: tokens.get,
    getVersion: () => version,
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    set: (token: AuthTokenResult) => {
      tokens.set(token)
      changed()
    },
    clear: () => {
      tokens.clear()
      changed()
    },
    refresh: (token: AuthTokenResult, expectedVersion: number) => {
      if (version !== expectedVersion) return false
      tokens.set(token)
      return true
    },
  }
}
