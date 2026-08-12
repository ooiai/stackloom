import {
  I18nProvider as SharedI18nProvider,
  useI18n as useSharedI18n,
} from "@ooiai/stackloom-i18n"

import type {
  AppLocale,
  MessageTree,
  TranslateFn,
} from "@/shared/i18n/messages"
import { LOCALE_COOKIE_POLICY } from "@/shared/i18n/messages"

interface I18nContextValue {
  locale: AppLocale
  setLocale: (locale: AppLocale) => void
  t: TranslateFn
}

export function I18nProvider({
  children,
  locale,
  messages,
}: {
  children: React.ReactNode
  locale: AppLocale
  messages: MessageTree
}) {
  return (
    <SharedI18nProvider
      cookiePolicy={LOCALE_COOKIE_POLICY}
      locale={locale}
      messages={messages}
    >
      {children}
    </SharedI18nProvider>
  )
}

export function useI18n() {
  return useSharedI18n() as I18nContextValue
}
