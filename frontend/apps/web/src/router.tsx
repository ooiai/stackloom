import { createRouter } from "@tanstack/react-router"
import { SpinnerOverlay } from "@ooiai/stackloom-ui/components/topui/spinner-overlay"

import { routeTree } from "./routeTree.gen"
import { setNavigationHandler } from "./shared/routing/navigation-runtime"
import { navigationOptions, parseSearch, stringifySearch } from "./shared/routing/search"

export function getRouter() {
  const router = createRouter({
    routeTree,
    scrollRestoration: true,
    defaultPreload: "intent",
    parseSearch,
    stringifySearch,
    defaultPendingComponent: () => <SpinnerOverlay visible delay={300} />,
    defaultPendingMs: 0,
    defaultPendingMinMs: 0,
  })
  if (typeof window !== "undefined") {
    setNavigationHandler(async (href, replace) => {
      await router.navigate({ ...navigationOptions(href), replace })
    })
  }
  return router
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
