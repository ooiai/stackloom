import type { AuthClientProfile } from "./client-profile.ts"
import { createBrowserTokenStore } from "./token-store.ts"
import type { AuthTokenResult, SigninTenantOption } from "./contracts.ts"

type Identity = Pick<SigninTenantOption, "user_id" | "tenant_id">

function identityKey(identity?: Identity) {
  if (!identity?.user_id || !identity.tenant_id) return undefined
  return JSON.stringify([identity.user_id, identity.tenant_id])
}

/** Identity changes notify the app; routine refreshes keep its cache alive. */
export function createSessionStore(profile: AuthClientProfile) {
  const tokens = createBrowserTokenStore(profile)
  const resumeKey = `${profile.storageNamespace}:resume`
  const listeners = new Set<() => void>()
  let version = 0
  let ended: { identity?: string } | undefined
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
    set: (token: AuthTokenResult, identity?: Identity) => {
      tokens.set({ ...token, returnIdentity: identityKey(identity) })
      ended = undefined
      changed()
    },
    rememberProfile: (user: { id: string; tenant_id: string }, expectedVersion: number) => {
      if (version !== expectedVersion) return
      const token = tokens.get()
      const returnIdentity = identityKey({ user_id: user.id, tenant_id: user.tenant_id })
      if (token && !token.returnIdentity && returnIdentity) {
        tokens.set({ ...token, returnIdentity })
      }
    },
    clear: () => {
      ended ??= { identity: tokens.get()?.returnIdentity }
      tokens.clear()
      changed()
    },
    refresh: (token: AuthTokenResult, expectedVersion: number) => {
      if (version !== expectedVersion) return false
      tokens.set({ ...token, returnIdentity: tokens.get()?.returnIdentity })
      return true
    },
    signinSearch: (path: string): URLSearchParams => {
      const token = tokens.get()
      if (!ended && !token) return new URLSearchParams({ returnTo: path })

      // An ended session must never turn into an anonymous deep link.
      const identity = ended?.identity ?? token?.returnIdentity
      if (identity) {
        try {
          const resume = crypto.randomUUID()
          window.sessionStorage.setItem(resumeKey, JSON.stringify({ resume, identity, path }))
          return new URLSearchParams({ resume })
        } catch {
          // Without tab storage there is no safe destination to restore.
        }
      }
      return new URLSearchParams()
    },
    takeReturnTo: (resume: string, identity: Identity): string | null => {
      try {
        const saved = JSON.parse(window.sessionStorage.getItem(resumeKey) ?? "null")
        if (!resume || saved?.resume !== resume) return null
        window.sessionStorage.removeItem(resumeKey)
        const key = identityKey(identity)
        return key && saved.identity === key && typeof saved.path === "string" ? saved.path : null
      } catch {
        return null
      }
    },
  }
}
