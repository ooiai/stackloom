import type { ReactNode } from "react"

import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRoute,
  useRouterState,
} from "@tanstack/react-router"

import "@/app/styles/globals.css"
import { StartProviders } from "@/app/providers/start-providers"
import {
  DEFAULT_LOCALE,
  getLocaleMessages,
  type MessageTree,
} from "@/shared/i18n/messages"
import ErrorState from "@ooiai/stackloom-ui/components/topui/error-state"
import { useI18n } from "@/shared/i18n/provider"
import Link from "@/shared/routing/link"
import { validateStringSearch } from "@/shared/routing/search"

export const Route = createRootRoute({
  validateSearch: validateStringSearch,
  loader: () => getLocaleMessages(DEFAULT_LOCALE),
  shellComponent: RootDocument,
  notFoundComponent: StartNotFound,
  errorComponent: StartError,
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
    ],
  }),
  component: RootComponent,
})

function RootComponent() {
  return <Outlet />
}

function StartError() {
  const { t } = useI18n()
  return (
    <ErrorState
      src="/svg/500.svg"
      alt="500"
      title={t("errors.http.unknown", undefined, "发生错误，请稍后重试")}
      description={t("errors.http.internal", undefined, "请稍后重试")}
      buttonText={t("errors.notFound.button", undefined, "返回首页")}
      action={<Link href="/" />}
    />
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
      action={<Link href="/" />}
    />
  )
}

function RootDocument({
  children,
}: {
  children: ReactNode
}) {
  const messages = useRouterState({
    select: (state) => state.matches.find((match) => match.routeId === "__root__")?.loaderData as MessageTree | undefined,
  })
  return (
    <html lang="zh-CN">
      <head>
        <HeadContent />
      </head>
      <body>
        <StartProviders messages={messages ?? {}}>{children}</StartProviders>
        <Scripts />
      </body>
    </html>
  )
}
