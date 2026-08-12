import assert from "node:assert/strict"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { after, describe, it } from "node:test"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { createServer } from "vite"
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from "@tanstack/react-router"

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const vite = await createServer({
  root: appRoot,
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true },
})

after(async () => {
  await vite.close()
})

describe("H5 root error surface", () => {
  it("declares the formal root shell and renders localized errors without throwing", async () => {
    const { Route, RootError, RootShell } = await vite.ssrLoadModule(
      "/src/routes/__root.tsx",
    )

    assert.equal(typeof Route.options.shellComponent, "function")
    assert.equal(Route.options.shellComponent, RootShell)
    assert.equal(typeof RootError, "function")
    const testRootRoute = createRootRoute({
      loader: () => {
        throw new Error("task-7 root error fixture")
      },
      shellComponent: RootShell,
      errorComponent: RootError,
      component: Outlet,
    })
    const router = createRouter({
      routeTree: testRootRoute,
      history: createMemoryHistory({ initialEntries: ["/"] }),
    })

    await router.load()
    const markup = renderToStaticMarkup(createElement(RouterProvider, { router }))

    assert.match(markup, /<html lang="zh-CN">/)
    assert.match(markup, /出现错误/)
    assert.match(markup, /请稍后重试/)
    assert.doesNotMatch(markup, /useI18n must be used within an I18nProvider/)
  })
})
