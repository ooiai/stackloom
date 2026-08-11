export const SUPPORTED_LOCALES = ["zh-CN", "en-US"] as const
export const DEFAULT_TIME_ZONE = "Asia/Shanghai"

export type AppLocale = (typeof SUPPORTED_LOCALES)[number]
export const LOCALE_MESSAGE_MODULES = [
  "common",
  "navigation",
  "metadata",
  "errors",
  "auth",
  "legal",
  "users",
  "dicts",
  "menus",
  "roles",
  "perms",
  "tenants",
  "logs",
  "storage",
  "monitor",
  "members",
  "pricing",
  "join",
  "account",
  "notifications",
  "tenant-apply",
  "stats",
  "oauth-clients",
  "sign-keys",
] as const

export type LocaleMessageModule = (typeof LOCALE_MESSAGE_MODULES)[number]
export type TranslationValues = Record<string, string | number>
export type TranslateFn = (
  key: string,
  values?: TranslationValues,
  fallback?: string
) => string

export const DEFAULT_LOCALE: AppLocale = "zh-CN"

export function isAppLocale(value: unknown): value is AppLocale {
  return (
    typeof value === "string" &&
    (SUPPORTED_LOCALES as readonly string[]).includes(value)
  )
}

export function resolveLocale(value: unknown): AppLocale {
  return isAppLocale(value) ? value : DEFAULT_LOCALE
}

export interface MessageTree {
  [key: string]: string | MessageTree
}

type MessageModule = Record<string, string | MessageTree>

const MESSAGE_MODULE_LOADERS: Record<
  AppLocale,
  Record<LocaleMessageModule, () => Promise<MessageModule>>
> = {
  "en-US": {
    common: async () => (await import("@/shared/i18n/messages/en-US/common.json")).default,
    navigation: async () =>
      (await import("@/shared/i18n/messages/en-US/navigation.json")).default,
    metadata: async () =>
      (await import("@/shared/i18n/messages/en-US/metadata.json")).default,
    errors: async () => (await import("@/shared/i18n/messages/en-US/errors.json")).default,
    auth: async () => (await import("@/shared/i18n/messages/en-US/auth.json")).default,
    legal: async () => (await import("@/shared/i18n/messages/en-US/legal.json")).default,
    users: async () => (await import("@/shared/i18n/messages/en-US/users.json")).default,
    dicts: async () => (await import("@/shared/i18n/messages/en-US/dicts.json")).default,
    menus: async () => (await import("@/shared/i18n/messages/en-US/menus.json")).default,
    roles: async () => (await import("@/shared/i18n/messages/en-US/roles.json")).default,
    perms: async () => (await import("@/shared/i18n/messages/en-US/perms.json")).default,
    tenants: async () => (await import("@/shared/i18n/messages/en-US/tenants.json")).default,
    logs: async () => (await import("@/shared/i18n/messages/en-US/logs.json")).default,
    storage: async () => (await import("@/shared/i18n/messages/en-US/storage.json")).default,
    monitor: async () => (await import("@/shared/i18n/messages/en-US/monitor.json")).default,
    members: async () => (await import("@/shared/i18n/messages/en-US/members.json")).default,
    pricing: async () => (await import("@/shared/i18n/messages/en-US/pricing.json")).default,
    join: async () => (await import("@/shared/i18n/messages/en-US/join.json")).default,
    account: async () => (await import("@/shared/i18n/messages/en-US/account.json")).default,
    notifications: async () =>
      (await import("@/shared/i18n/messages/en-US/notifications.json")).default,
    "tenant-apply": async () =>
      (await import("@/shared/i18n/messages/en-US/tenant-apply.json")).default,
    stats: async () => (await import("@/shared/i18n/messages/en-US/stats.json")).default,
    "oauth-clients": async () =>
      (await import("@/shared/i18n/messages/en-US/oauth-clients.json")).default,
    "sign-keys": async () =>
      (await import("@/shared/i18n/messages/en-US/sign-keys.json")).default,
  },
  "zh-CN": {
    common: async () => (await import("@/shared/i18n/messages/zh-CN/common.json")).default,
    navigation: async () =>
      (await import("@/shared/i18n/messages/zh-CN/navigation.json")).default,
    metadata: async () =>
      (await import("@/shared/i18n/messages/zh-CN/metadata.json")).default,
    errors: async () => (await import("@/shared/i18n/messages/zh-CN/errors.json")).default,
    auth: async () => (await import("@/shared/i18n/messages/zh-CN/auth.json")).default,
    legal: async () => (await import("@/shared/i18n/messages/zh-CN/legal.json")).default,
    users: async () => (await import("@/shared/i18n/messages/zh-CN/users.json")).default,
    dicts: async () => (await import("@/shared/i18n/messages/zh-CN/dicts.json")).default,
    menus: async () => (await import("@/shared/i18n/messages/zh-CN/menus.json")).default,
    roles: async () => (await import("@/shared/i18n/messages/zh-CN/roles.json")).default,
    perms: async () => (await import("@/shared/i18n/messages/zh-CN/perms.json")).default,
    tenants: async () => (await import("@/shared/i18n/messages/zh-CN/tenants.json")).default,
    logs: async () => (await import("@/shared/i18n/messages/zh-CN/logs.json")).default,
    storage: async () => (await import("@/shared/i18n/messages/zh-CN/storage.json")).default,
    monitor: async () => (await import("@/shared/i18n/messages/zh-CN/monitor.json")).default,
    members: async () => (await import("@/shared/i18n/messages/zh-CN/members.json")).default,
    pricing: async () => (await import("@/shared/i18n/messages/zh-CN/pricing.json")).default,
    join: async () => (await import("@/shared/i18n/messages/zh-CN/join.json")).default,
    account: async () => (await import("@/shared/i18n/messages/zh-CN/account.json")).default,
    notifications: async () =>
      (await import("@/shared/i18n/messages/zh-CN/notifications.json")).default,
    "tenant-apply": async () =>
      (await import("@/shared/i18n/messages/zh-CN/tenant-apply.json")).default,
    stats: async () => (await import("@/shared/i18n/messages/zh-CN/stats.json")).default,
    "oauth-clients": async () =>
      (await import("@/shared/i18n/messages/zh-CN/oauth-clients.json")).default,
    "sign-keys": async () =>
      (await import("@/shared/i18n/messages/zh-CN/sign-keys.json")).default,
  },
}

export function getMessageValue(
  messages: MessageTree,
  path: string,
  fallback = ""
) {
  const value = path.split(".").reduce<string | MessageTree | undefined>(
    (current, segment) =>
      current && typeof current === "object" ? current[segment] : undefined,
    messages
  )

  return typeof value === "string" ? value : fallback
}

export async function getLocaleMessages(locale: AppLocale) {
  const resolvedLocale = resolveLocale(locale)

  const moduleLoaders = MESSAGE_MODULE_LOADERS[resolvedLocale]
  const moduleEntries = await Promise.all(
    LOCALE_MESSAGE_MODULES.map(async (moduleName) => {
      const moduleMessages = await moduleLoaders[moduleName]()
      return [moduleName, moduleMessages] as const
    })
  )

  return Object.fromEntries(moduleEntries) as MessageTree
}
