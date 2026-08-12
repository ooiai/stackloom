import { readLocaleCookie } from "@ooiai/stackloom-i18n"

import { LOCALE_COOKIE_POLICY, resolveLocale } from "@/shared/i18n/messages"

export async function getRequestLocale() {
  return resolveLocale(readLocaleCookie(LOCALE_COOKIE_POLICY))
}
