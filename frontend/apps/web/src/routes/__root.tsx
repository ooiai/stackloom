import type { ReactNode } from "react"

import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRoute,
} from "@tanstack/react-router"

import "@/app/styles/globals.css"
import { StartProviders } from "@/app/providers/start-providers"
import {
  DEFAULT_LOCALE,
  getLocaleMessages,
} from "@/shared/i18n/messages"
import ErrorState from "@ooiai/stackloom-ui/components/topui/error-state"
import { useI18n } from "@/shared/i18n/provider"

export const Route = createRootRoute({
  loader: () => getLocaleMessages(DEFAULT_LOCALE),
  notFoundComponent: StartNotFound,
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
    ],
  }),
  component: RootComponent,
})

function RootComponent() {
  const messages = Route.useLoaderData()

  return (
    <RootDocument messages={messages}>
      <Outlet />
    </RootDocument>
  )
}

function StartNotFound() {
  const { t } = useI18n()

  return (
    <ErrorState
      src="/svg/404.svg"
      alt={t("errors.notFound.alt", undefined, "404")}
      title={t("errors.notFound.title", undefined, "页面丢失了")}
      description={t(
        "errors.notFound.description",
        undefined,
        "抱歉，您访问的页面不存在或已被移除。"
      )}
      buttonText={t("errors.notFound.button", undefined, "返回首页")}
      href="/"
    />
  )
}

function RootDocument({
  children,
  messages,
}: {
  children: ReactNode
  messages: Awaited<ReturnType<typeof getLocaleMessages>>
}) {
  return (
    <html lang="zh-CN">
      <head>
        <HeadContent />
      </head>
      <body>
        <StartProviders messages={messages}>{children}</StartProviders>
        <Scripts />
      </body>
    </html>
  )
}
