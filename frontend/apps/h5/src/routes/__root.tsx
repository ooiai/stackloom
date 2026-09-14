import type { ReactNode } from "react"

import {
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRoute,
  useRouterState,
} from "@tanstack/react-router"
import { useI18n } from "@ooiai/stackloom-i18n"
import { Button } from "@ooiai/stackloom-ui/components/ui/button"

import { H5Providers } from "@/app/providers/h5-providers"
import "@/app/styles/globals.css"
import {
  DEFAULT_LOCALE,
  DEFAULT_LOCALE_MESSAGES,
  getLocaleMessages,
  type AppLocale,
  type MessageTree,
} from "@/shared/i18n/messages"
import { getRequestLocale } from "@/shared/i18n/request-locale"

export interface RootLoaderData {
  locale: AppLocale
  messages: MessageTree
}

const DEFAULT_ROOT_LOADER_DATA: RootLoaderData = {
  locale: DEFAULT_LOCALE,
  messages: DEFAULT_LOCALE_MESSAGES,
}

export const Route = createRootRoute({
  loader: async (): Promise<RootLoaderData> => {
    const locale = await getRequestLocale()
    return { locale, messages: await getLocaleMessages(locale) }
  },
  shellComponent: RootShell,
  notFoundComponent: NotFound,
  errorComponent: RootError,
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1, viewport-fit=cover",
      },
    ],
  }),
  component: RootComponent,
})

function RootComponent() {
  return <Outlet />
}

function NotFound() {
  const { t } = useI18n()

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
      <p className="text-6xl font-semibold">404</p>
      <h1 className="text-xl font-semibold">{t("errors.notFound.title")}</h1>
      <p className="text-muted-foreground text-sm">
        {t("errors.notFound.description")}
      </p>
      <Button className="mt-3" nativeButton={false} render={<Link to="/" />}>
        {t("errors.notFound.button")}
      </Button>
    </main>
  )
}

export function RootError() {
  const { t } = useI18n()

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="text-xl font-semibold">{t("errors.unexpected.title")}</h1>
      <p className="text-muted-foreground text-sm">
        {t("errors.unexpected.description")}
      </p>
    </main>
  )
}

export function RootShell({
  children,
  loaderData,
}: {
  children: ReactNode
  loaderData?: RootLoaderData
}) {
  if (loaderData) {
    return <RootDocument loaderData={loaderData}>{children}</RootDocument>
  }

  return <RouterRootShell>{children}</RouterRootShell>
}

function RouterRootShell({ children }: { children: ReactNode }) {
  const loaderData = useRouterState({
    select: (state) => {
      const matches = state.matches as Array<{
        routeId: string
        loaderData?: unknown
      }>
      return matches.find((match) => match.routeId === "__root__")
        ?.loaderData as RootLoaderData | undefined
    },
  })

  return (
    <RootDocument loaderData={loaderData ?? DEFAULT_ROOT_LOADER_DATA}>
      {children}
    </RootDocument>
  )
}

function RootDocument({
  children,
  loaderData: { locale, messages },
}: {
  children: ReactNode
  loaderData: RootLoaderData
}) {
  return (
    <html lang={locale}>
      <head>
        <HeadContent />
      </head>
      <body>
        <H5Providers locale={locale} messages={messages}>
          {children}
        </H5Providers>
        <Scripts />
      </body>
    </html>
  )
}
