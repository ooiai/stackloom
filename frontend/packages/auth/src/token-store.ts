import {
  getStorageItem,
  removeStorageItem,
  setStorageItem,
} from "@ooiai/stackloom-toolkit/persisted-state"

import { STACKLOOM_WEB_AUTH_PROFILE, type AuthClientProfile } from "./client-profile.ts"
import type { AuthTokenResult } from "./contracts.ts"

const LEGACY_WEB_TOKEN_KEY = "token"
const WEB_STORAGE_NAMESPACE = STACKLOOM_WEB_AUTH_PROFILE.storageNamespace

type StoredToken = AuthTokenResult & { returnIdentity?: string }

type TokenReadResult =
  | { status: "missing" }
  | { status: "invalid" }
  | { status: "valid"; token: StoredToken }

function isAuthTokenResult(value: unknown): value is AuthTokenResult {
  if (typeof value !== "object" || value === null) return false

  const token = value as Record<string, unknown>
  return (
    typeof token.access_token === "string" &&
    typeof token.expires_at === "number" &&
    typeof token.refresh_token === "string" &&
    typeof token.refresh_expires_at === "number"
  )
}

function readToken(key: string): TokenReadResult {
  try {
    const value = getStorageItem(key)
    if (value === null) return { status: "missing" }
    if (typeof value !== "string") return { status: "invalid" }

    const token: unknown = JSON.parse(value)
    return isAuthTokenResult(token)
      ? { status: "valid", token }
      : { status: "invalid" }
  } catch {
    return { status: "invalid" }
  }
}

export interface TokenStore {
  readonly key: string
  get(): StoredToken | null
  set(token: StoredToken): void
  clear(): void
}

export function createBrowserTokenStore(
  profile: AuthClientProfile
): TokenStore {
  const key = `${profile.storageNamespace}:token`

  const set = (token: StoredToken) => {
    setStorageItem(key, JSON.stringify(token), token.refresh_expires_at)
  }

  return {
    key,
    get: () => {
      const current = readToken(key)
      if (current.status === "valid") return current.token
      if (current.status === "invalid") return null

      if (profile.storageNamespace !== WEB_STORAGE_NAMESPACE) return null
      const legacy = readToken(LEGACY_WEB_TOKEN_KEY)
      if (legacy.status !== "valid") return null

      set(legacy.token)
      removeStorageItem(LEGACY_WEB_TOKEN_KEY)
      return legacy.token
    },
    set,
    clear: () => {
      removeStorageItem(key)
      if (profile.storageNamespace === WEB_STORAGE_NAMESPACE) {
        removeStorageItem(LEGACY_WEB_TOKEN_KEY)
      }
    },
  }
}
