"use client"

import { useEffect, useState } from "react"

import { Toaster } from "@ooiai/stackloom-ui/components/ui/sonner"

import { AlertDialogProvider } from "@/shared/ui/alert-dialog-provider"
import { AxiosErrorHandler } from "./setup-http-runtime"
import { QueryProviders } from "./query-providers"
import { I18nProvider } from "@/shared/i18n/provider"
import {
  DEFAULT_LOCALE,
  getLocaleMessages,
  isAppLocale,
  type MessageTree,
} from "@/shared/i18n/messages"
import { LOCALE_COOKIE_NAME } from "@/shared/config/constants"

export function StartProviders({
  children,
  messages,
}: {
  children: React.ReactNode
  messages: MessageTree
}) {
  const [locale] = useState(() => {
    if (typeof document === "undefined") return DEFAULT_LOCALE

    const cookie = document.cookie
      .split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${LOCALE_COOKIE_NAME}=`))
      ?.slice(LOCALE_COOKIE_NAME.length + 1)

    const value = decodeURIComponent(cookie ?? "")
    return isAppLocale(value) ? value : DEFAULT_LOCALE
  })
  const [resolvedMessages, setResolvedMessages] = useState(messages)

  useEffect(() => {
    if (locale === DEFAULT_LOCALE) {
      return
    }

    void getLocaleMessages(locale).then(setResolvedMessages)
  }, [locale])

  return (
    <StartThemeProvider>
      <I18nProvider locale={locale} messages={resolvedMessages}>
        <AlertDialogProvider>
          <QueryProviders>{children}</QueryProviders>
        </AlertDialogProvider>
        <AxiosErrorHandler />
        <Toaster richColors />
      </I18nProvider>
    </StartThemeProvider>
  )
}

function StartThemeProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const root = document.documentElement
    const storedTheme = window.localStorage.getItem("theme")
    let theme = storedTheme === "dark" ? "dark" : "light"

    const applyTheme = () => {
      root.classList.remove("light", "dark")
      root.classList.add(theme)
      root.style.colorScheme = theme
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.key.toLowerCase() !== "d"
      ) {
        return
      }

      const target = event.target
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      ) {
        return
      }

      theme = theme === "dark" ? "light" : "dark"
      window.localStorage.setItem("theme", theme)
      applyTheme()
    }

    applyTheme()
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  return <>{children}</>
}
