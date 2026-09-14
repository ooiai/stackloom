import assert from "node:assert/strict"
import { after, test } from "node:test"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { QueryClient } from "@tanstack/react-query"
import {
  createRouter,
  createRootRoute,
  createMemoryHistory,
  RouterProvider,
  Outlet,
} from "@tanstack/react-router"
import { createServer } from "vite"

const vite = await createServer({
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true },
})
after(() => vite.close())

test("root loader failure retains the localized provider-safe error surface", async () => {
  const { Route } = await vite.ssrLoadModule("/src/routes/__root.tsx")
  const router = createRouter({
    routeTree: createRootRoute({
      loader: () => {
        throw new Error("root loader fixture")
      },
      shellComponent: Route.options.shellComponent,
      errorComponent: Route.options.errorComponent,
      component: Outlet,
    }),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  })
  await router.load()
  const markup = renderToStaticMarkup(createElement(RouterProvider, { router }))
  assert.match(markup, /500.svg/)
  assert.match(markup, /发生错误/)
  assert.doesNotMatch(markup, /must be used within/)
})

test("profile consumers share one request and keep raw account data", async () => {
  const { accountApi } = await vite.ssrLoadModule(
    "/src/entities/account/api/account.api.ts",
  )
  const { accountProfileQueryOptions } = await vite.ssrLoadModule(
    "/src/entities/account/model/profile-query.ts",
  )
  const original = accountApi.getProfile
  const pending = Promise.withResolvers()
  let requests = 0
  accountApi.getProfile = () => {
    requests += 1
    return pending.promise
  }
  const client = new QueryClient()
  try {
    const one = client.fetchQuery(accountProfileQueryOptions())
    const two = client.fetchQuery(accountProfileQueryOptions())
    pending.resolve({ id: "opaque-id", avatar: "raw-storage-key" })
    assert.deepEqual(await one, await two)
    assert.equal(requests, 1)
    await client.fetchQuery(accountProfileQueryOptions())
    assert.equal(requests, 1)
  } finally {
    accountApi.getProfile = original
    client.clear()
  }
})

test("stats keys include days and cancellation prevents a late result entering cache", async () => {
  const { statsApi } = await vite.ssrLoadModule(
    "/src/features/business-analytics/api/stats.api.ts",
  )
  const { statsQueries } = await vite.ssrLoadModule(
    "/src/features/business-analytics/model/stats-queries.ts",
  )
  const original = statsApi.overview
  const pending = Promise.withResolvers()
  const signals = []
  statsApi.overview = (params, signal) => {
    signals.push(signal)
    return params.days === 7
      ? pending.promise
      : Promise.resolve({ days: params.days })
  }
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  try {
    const old = client
      .fetchQuery(statsQueries.overview(7))
      .catch(() => undefined)
    const fresh = await client.fetchQuery(statsQueries.overview(30))
    await client.cancelQueries({ queryKey: statsQueries.overview(7).queryKey })
    assert.equal(signals[0].aborted, true)
    pending.resolve({ days: 7 })
    await old
    assert.deepEqual(fresh, { days: 30 })
    assert.equal(
      client.getQueryData(statsQueries.overview(7).queryKey),
      undefined,
    )
    assert.deepEqual(client.getQueryData(statsQueries.overview(30).queryKey), {
      days: 30,
    })
  } finally {
    statsApi.overview = original
    client.clear()
  }
})

test("URL codecs retain opaque IDs, repeated params and existing pagination bounds", async () => {
  const { parseSearch, stringifySearch } = await vite.ssrLoadModule(
    "/src/shared/routing/search.ts",
  )
  const { validatePaginationSearch } = await vite.ssrLoadModule(
    "/src/shared/routing/pagination-search.ts",
  )
  const { validateTreeSearch } = await vite.ssrLoadModule(
    "/src/shared/routing/tree-search.ts",
  )
  assert.deepEqual(
    { ...parseSearch("?tag=a&tag=b&node=000123") },
    { tag: ["a", "b"], node: "000123" },
  )
  assert.equal(
    stringifySearch({ tag: ["a", "b"], node: "000123" }),
    "?tag=a&tag=b&node=000123",
  )
  assert.deepEqual(
    {
      ...validatePaginationSearch({ page: "-1", size: "101", node: "000123" }),
    },
    { node: "000123" },
  )
  assert.deepEqual(
    { ...validatePaginationSearch({ page: "2.8", size: "20" }) },
    { page: "2", size: "20" },
  )
  assert.deepEqual(
    { ...validateTreeSearch({ node: "000123", tree: "  name  " }) },
    { node: "000123", tree: "name" },
  )
})
