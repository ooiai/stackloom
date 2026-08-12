"use client"

import type { ReactNode } from "react"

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

function getQueryClient() {
  if (environmentManager.isServer()) return createQueryClient()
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
  const queryClient = getQueryClient()

  return (
    <ThemeProvider>
      <I18nProvider
        cookiePolicy={LOCALE_COOKIE_POLICY}
        locale={locale}
        messages={messages}
      >
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
        <Toaster richColors />
      </I18nProvider>
    </ThemeProvider>
  )
}
