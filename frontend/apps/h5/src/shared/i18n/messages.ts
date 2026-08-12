import {
  createMessageLoader,
  resolveLocale as resolveSharedLocale,
  type MessageTree,
  type TranslateFn,
  type TranslationValues,
} from "@ooiai/stackloom-i18n"

import defaultErrors from "./messages/zh-CN/errors.json"

export const SUPPORTED_LOCALES = ["zh-CN", "en-US"] as const
export const LOCALE_MESSAGE_MODULES = [
  "common",
  "errors",
  "auth",
  "navigation",
  "notifications",
  "account",
] as const
export const DEFAULT_LOCALE: AppLocale = "zh-CN"
export const DEFAULT_LOCALE_MESSAGES: MessageTree = {
  errors: defaultErrors,
}
export const LOCALE_COOKIE_POLICY = {
  name: "NEXT_LOCALE",
  path: "/",
  maxAge: 60 * 60 * 24 * 365,
  sameSite: "lax",
} as const

export type AppLocale = (typeof SUPPORTED_LOCALES)[number]
export type LocaleMessageModule = (typeof LOCALE_MESSAGE_MODULES)[number]
export type { MessageTree, TranslateFn, TranslationValues }

export function isAppLocale(value: unknown): value is AppLocale {
  return (
    typeof value === "string" &&
    (SUPPORTED_LOCALES as readonly string[]).includes(value)
  )
}

export function resolveLocale(value: unknown): AppLocale {
  return resolveSharedLocale(value, SUPPORTED_LOCALES, DEFAULT_LOCALE)
}

const MESSAGE_MODULE_LOADERS: Record<
  AppLocale,
  Record<LocaleMessageModule, () => Promise<MessageTree>>
> = {
  "en-US": {
    common: async () => (await import("./messages/en-US/common.json")).default,
    errors: async () => (await import("./messages/en-US/errors.json")).default,
    auth: async () => (await import("./messages/en-US/auth.json")).default,
    navigation: async () =>
      (await import("./messages/en-US/navigation.json")).default,
    notifications: async () =>
      (await import("./messages/en-US/notifications.json")).default,
    account: async () => (await import("./messages/en-US/account.json")).default,
  },
  "zh-CN": {
    common: async () => (await import("./messages/zh-CN/common.json")).default,
    errors: async () => defaultErrors,
    auth: async () => (await import("./messages/zh-CN/auth.json")).default,
    navigation: async () =>
      (await import("./messages/zh-CN/navigation.json")).default,
    notifications: async () =>
      (await import("./messages/zh-CN/notifications.json")).default,
    account: async () => (await import("./messages/zh-CN/account.json")).default,
  },
}

const loadLocaleMessages = createMessageLoader({
  locales: SUPPORTED_LOCALES,
  defaultLocale: DEFAULT_LOCALE,
  loaders: MESSAGE_MODULE_LOADERS,
})

export function getLocaleMessages(locale: AppLocale) {
  return loadLocaleMessages(locale)
}
