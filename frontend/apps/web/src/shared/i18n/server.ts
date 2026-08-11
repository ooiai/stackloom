import { LOCALE_COOKIE_NAME } from "@/shared/config/constants"
import { resolveLocale } from "@/shared/i18n/messages"

export async function getRequestLocale() {
  if (typeof document === "undefined") {
    return resolveLocale(undefined)
  }

  const cookie = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${LOCALE_COOKIE_NAME}=`))
    ?.slice(LOCALE_COOKIE_NAME.length + 1)

  return resolveLocale(cookie ? decodeURIComponent(cookie) : undefined)
}
