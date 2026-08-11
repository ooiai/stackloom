"use client"

import { createContext, useCallback, useContext, useMemo } from "react"

import { LOCALE_COOKIE_NAME } from "@/shared/config/constants"
import {
  getMessageValue,
  type AppLocale,
  type MessageTree,
  type TranslateFn,
} from "@/shared/i18n/messages"

const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365

interface I18nContextValue {
  locale: AppLocale
  setLocale: (locale: AppLocale) => void
  t: TranslateFn
}

const I18nContext = createContext<I18nContextValue | null>(null)

function writeLocaleCookie(locale: AppLocale) {
  if (typeof document === "undefined") {
    return
  }

  document.cookie = `${LOCALE_COOKIE_NAME}=${encodeURIComponent(
    locale
  )}; path=/; max-age=${LOCALE_COOKIE_MAX_AGE}; samesite=lax`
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
  const translate = useMemo<TranslateFn>(() => {
    return (key, values, fallback) => {
      const value = getMessageValue(messages, key, fallback ?? key)
      return values
        ? value.replace(/\{(\w+)\}/g, (_, name: string) =>
            String(values[name] ?? `{${name}}`)
          )
        : value
    }
  }, [messages])

  const setLocale = useCallback((nextLocale: AppLocale) => {
    writeLocaleCookie(nextLocale)
    window.location.reload()
  }, [])

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale,
      t: translate,
    }),
    [locale, setLocale, translate]
  )

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n() {
  const context = useContext(I18nContext)

  if (!context) {
    throw new Error("useI18n must be used within an I18nProvider")
  }

  return context
}
