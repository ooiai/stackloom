import type { AppLocale } from "./messages"

export type LocaleCookieSameSite = "lax" | "strict" | "none"

export interface LocaleCookiePolicy {
  name: string
  path: string
  maxAge: number
  sameSite: LocaleCookieSameSite
}

export function readLocaleCookie(policy: LocaleCookiePolicy): string | undefined {
  if (typeof document === "undefined") {
    return undefined
  }

  const cookie = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${policy.name}=`))
    ?.slice(policy.name.length + 1)

  if (!cookie) {
    return undefined
  }

  try {
    return decodeURIComponent(cookie)
  } catch {
    return undefined
  }
}

export function writeLocaleCookie(locale: AppLocale, policy: LocaleCookiePolicy) {
  if (typeof document === "undefined") {
    return
  }

  document.cookie = `${policy.name}=${encodeURIComponent(
    locale
  )}; path=${policy.path}; max-age=${policy.maxAge}; samesite=${policy.sameSite}`
}
