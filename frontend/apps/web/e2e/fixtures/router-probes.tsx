import * as React from "react"
import { createRoot } from "react-dom/client"
import {
  createRouter,
  createRootRoute,
  createMemoryHistory,
  RouterProvider,
} from "@tanstack/react-router"
import {
  useRouteSearchDraft,
  useRouteSearchState,
} from "../../src/shared/routing/use-route-search-state"
import { parseSearch, stringifySearch } from "../../src/shared/routing/search"
import { StartProviders } from "../../src/app/providers/start-providers"
import { useUsersController } from "../../src/features/user-management"
import { userApi } from "../../src/features/user-management/api/user.api"
import { accountApi } from "../../src/entities/account/api/account.api"
import { webSession } from "../../src/shared/api/http/session"
import { validatePaginationSearch } from "../../src/shared/routing/pagination-search"

export async function runSearchProbe() {
  const codec = {
    keys: ["keyword"],
    read: (params: URLSearchParams) => params.get("keyword") ?? "",
    write: (value: string, params: URLSearchParams) => {
      if (value.trim()) params.set("keyword", value.trim())
    },
  }
  const pagination = {
    keys: ["page"],
    read: (params: URLSearchParams) => Number(params.get("page") ?? 1),
    write: (value: number, params: URLSearchParams) => {
      params.set("page", String(value))
    },
  }
  let updateKeyword: (value: string) => void
  let updatePage: (value: number) => void
  let mounts = 0
  const seen: Array<[string, number]> = []
  function Probe() {
    const [keyword, setKeyword] = useRouteSearchDraft(codec)
    const [currentPage, setPage] = useRouteSearchState(pagination)
    updateKeyword = setKeyword
    updatePage = setPage
    React.useEffect(() => {
      mounts += 1
    }, [])
    React.useEffect(() => {
      seen.push([keyword, currentPage])
    }, [keyword, currentPage])
    return React.createElement("span", null, `${keyword}:${currentPage}`)
  }
  const router = createRouter({
    routeTree: createRootRoute({ component: Probe }),
    history: createMemoryHistory({
      initialEntries: ["/?keyword=old&page=2&extra=keep"],
    }),
    parseSearch,
    stringifySearch,
  })
  const host = document.createElement("div")
  document.body.append(host)
  const root = createRoot(host)
  root.render(React.createElement(RouterProvider, { router }))
  const wait = async (check: () => boolean) => {
    for (let i = 0; i < 100; i++) {
      if (check()) return
      await new Promise((resolve) => setTimeout(resolve, 20))
    }
    throw new Error(`Probe timeout: ${host.textContent}`)
  }
  try {
    await wait(() => host.textContent === "old:2")
    updateKeyword!("draft ")
    updatePage!(1)
    await wait(() => host.textContent === "draft :1")
    const committed = router.latestLocation.search
    await router.navigate({
      search: { keyword: "external", page: "3", extra: "keep" },
    })
    await wait(() => host.textContent === "external:3")
    router.history.back()
    await wait(() => host.textContent === "draft:1")
    return { committed, mounts, seen }
  } finally {
    root.unmount()
    host.remove()
  }
}

export async function runUsersProbe() {
  const originalPage = userApi.page
  const originalHeader = accountApi.getHeaderContext
  const requests: Array<Parameters<typeof userApi.page>[0]> = []
  userApi.page = async (params) => {
    requests.push(params)
    return { items: [], total: 0 }
  }
  accountApi.getHeaderContext = async () =>
    ({ user: null, perm_codes: [], menu_codes: [] }) as unknown as Awaited<
      ReturnType<typeof accountApi.getHeaderContext>
    >
  let view: ReturnType<typeof useUsersController>["view"]
  let mounts = 0
  function Probe() {
    const controller = useUsersController()
    view = controller.view
    React.useEffect(() => {
      mounts += 1
    }, [])
    return (
      <span>
        {JSON.stringify({ pagination: view.pagination, filters: view.filters })}
      </span>
    )
  }
  function Wrapper() {
    return (
      <StartProviders messages={{}}>
        <Probe />
      </StartProviders>
    )
  }
  const router = createRouter({
    routeTree: createRootRoute({
      component: Wrapper,
      validateSearch: validatePaginationSearch,
    }),
    history: createMemoryHistory({ initialEntries: ["/?keyword=old&page=2"] }),
    parseSearch,
    stringifySearch,
  })
  const host = document.createElement("div")
  document.body.append(host)
  const root = createRoot(host)
  root.render(<RouterProvider router={router} />)
  const wait = async (check: () => boolean) => {
    for (let i = 0; i < 100; i++) {
      if (check()) return
      await new Promise((resolve) => setTimeout(resolve, 20))
    }
    throw new Error(
      `Users probe timeout: ${host.textContent}; ${JSON.stringify(requests)}`,
    )
  }
  try {
    await wait(() => requests.length === 1 && Boolean(view))
    view!.onFiltersChange([{ ...view!.filters[0], values: ["new"] }])
    await wait(() => requests.length === 2)
    const filtered = { ...requests[1] }
    const mountsBeforeNavigation = mounts
    await router.navigate({
      to: "/",
      search: { keyword: "external", page: "3" },
    })
    await wait(() => requests.at(-1)?.keyword === "external")
    const external = { ...requests.at(-1) }
    router.history.back()
    await wait(
      () =>
        view!.pagination.pageIndex === 0 &&
        view!.filters[0]?.values[0] === "new",
    )
    const mountsAfterNavigation = mounts
    const requestsBeforeIdentityChange = requests.length
    webSession.set({
      access_token: "fixture-only",
      refresh_token: "fixture-only",
      expires_at: 900,
      refresh_expires_at: 900,
    })
    await wait(
      () =>
        mounts === mountsAfterNavigation + 1 &&
        requests.length > requestsBeforeIdentityChange,
    )
    return {
      filtered,
      external,
      requests,
      mountsBeforeNavigation,
      mountsAfterNavigation,
      mountsAfterIdentityChange: mounts,
    }
  } finally {
    root.unmount()
    host.remove()
    webSession.clear()
    userApi.page = originalPage
    accountApi.getHeaderContext = originalHeader
  }
}
