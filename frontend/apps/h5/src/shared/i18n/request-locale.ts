import { createServerFn } from "@tanstack/react-start"
import { getCookie } from "@tanstack/react-start/server"

import {
  LOCALE_COOKIE_POLICY,
  resolveLocale,
} from "@/shared/i18n/messages"

export const getRequestLocale = createServerFn({ method: "GET" }).handler(
  () => resolveLocale(getCookie(LOCALE_COOKIE_POLICY.name)),
)
