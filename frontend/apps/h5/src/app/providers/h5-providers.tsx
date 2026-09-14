"use client"

import { useEffect, useSyncExternalStore, type ReactNode } from "react"
import { useRouter } from "@tanstack/react-router"
import { h5Session } from "@/entities/session"

import {
  QueryClient,
  QueryClientProvider,
  environmentManager,
} from "@tanstack/react-query"
import { I18nProvider } from "@ooiai/stackloom-i18n"
import { Toaster } from "@ooiai/stackloom-ui/components/ui/sonner"
import { ThemeProvider } from "@ooiai/stackloom-ui/providers/theme-provider"

import {
  LOCALE_COOKIE_POLICY,
  type AppLocale,
  type MessageTree,
} from "@/shared/i18n/messages"

function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: 1,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        refetchOnMount: false,
      },
    },
  })
}

let browserQueryClient: QueryClient | undefined
let browserSessionVersion = 0

function getQueryClient() {
  if (environmentManager.isServer()) return createQueryClient()
  if (browserSessionVersion !== h5Session.getVersion()) {
    browserQueryClient?.clear()
    browserQueryClient = undefined
    browserSessionVersion = h5Session.getVersion()
  }
  browserQueryClient ??= createQueryClient()
  return browserQueryClient
}

export function H5Providers({
  children,
  locale,
  messages,
}: {
  children: ReactNode
  locale: AppLocale
  messages: MessageTree
}) {
  const version = useSyncExternalStore(h5Session.subscribe, h5Session.getVersion, () => 0)
  const router = useRouter()
  useEffect(() => h5Session.subscribe(() => { router.clearCache() }), [router])
  const queryClient = getQueryClient()

  return (
    <ThemeProvider>
      <I18nProvider
        cookiePolicy={LOCALE_COOKIE_POLICY}
        locale={locale}
        messages={messages}
      >
        <QueryClientProvider key={version} client={queryClient}>{children}</QueryClientProvider>
        <Toaster richColors />
      </I18nProvider>
    </ThemeProvider>
  )
}
