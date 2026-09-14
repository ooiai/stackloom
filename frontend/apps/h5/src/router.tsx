import { createRouter } from "@tanstack/react-router"

import { routeTree } from "./routeTree.gen"
import { setH5SessionNavigator } from "./entities/session"

export function getRouter() {
  const router = createRouter({ routeTree, scrollRestoration: true, defaultPreload: "intent" })
  if (typeof window !== "undefined") {
    setH5SessionNavigator(async (href) => { await router.navigate({ href, replace: true }) })
  }
  return router
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
