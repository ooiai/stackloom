"use client"

import { createContext, useCallback, useContext, useMemo } from "react"

import {
  writeLocaleCookie,
  type LocaleCookiePolicy,
} from "./locale-cookie"
import { translate, type AppLocale, type MessageTree, type TranslateFn } from "./messages"

interface I18nContextValue {
  locale: AppLocale
  setLocale: (locale: AppLocale) => void
  t: TranslateFn
}

const I18nContext = createContext<I18nContextValue | null>(null)

export function I18nProvider({
  children,
  locale,
  messages,
  cookiePolicy,
}: {
  children: React.ReactNode
  locale: AppLocale
  messages: MessageTree
  cookiePolicy: LocaleCookiePolicy
}) {
  const t = useMemo<TranslateFn>(
    () => (key, values, fallback) => translate(messages, key, values, fallback),
    [messages]
  )

  const setLocale = useCallback(
    (nextLocale: AppLocale) => {
      writeLocaleCookie(nextLocale, cookiePolicy)
      window.location.reload()
    },
    [cookiePolicy]
  )

  const value = useMemo<I18nContextValue>(
    () => ({ locale, setLocale, t }),
    [locale, setLocale, t]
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
