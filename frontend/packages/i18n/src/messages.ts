export type AppLocale = string

export interface MessageTree {
  [key: string]: string | MessageTree
}

export type TranslationValues = Record<string, string | number>
export type TranslateFn = (
  key: string,
  values?: TranslationValues,
  fallback?: string
) => string

export type MessageModuleLoader = () => Promise<MessageTree>
export type LocaleModuleLoaders<Locale extends AppLocale = AppLocale> = Record<
  Locale,
  Record<string, MessageModuleLoader>
>

export function resolveLocale<Locale extends AppLocale>(
  value: unknown,
  locales: readonly Locale[],
  defaultLocale: Locale
): Locale {
  return typeof value === "string" && locales.includes(value as Locale)
    ? (value as Locale)
    : defaultLocale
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

export function translate(
  messages: MessageTree,
  key: string,
  values?: TranslationValues,
  fallback = key
) {
  const value = getMessageValue(messages, key, fallback)
  return values
    ? value.replace(/\{(\w+)\}/g, (_, name: string) =>
        String(values[name] ?? `{${name}}`)
      )
    : value
}

export function createMessageLoader<Locale extends AppLocale>({
  locales,
  defaultLocale,
  loaders,
}: {
  locales: readonly Locale[]
  defaultLocale: Locale
  loaders: LocaleModuleLoaders<Locale>
}) {
  return async (locale: Locale) => {
    const resolvedLocale = resolveLocale(locale, locales, defaultLocale)
    const moduleEntries = await Promise.all(
      Object.entries(loaders[resolvedLocale]).map(async ([moduleName, load]) =>
        [moduleName, await load()] as const
      )
    )

    return Object.fromEntries(moduleEntries) as MessageTree
  }
}
