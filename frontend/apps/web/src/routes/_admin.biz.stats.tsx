import { createFileRoute, Outlet, redirect } from "@tanstack/react-router"
import { validateStringSearch } from "@/shared/routing/search"

export const Route = createFileRoute("/_admin/biz/stats")({
  validateSearch: validateStringSearch,
  beforeLoad: ({ location, search }) => {
    if (location.pathname.replace(/\/$/, "") === "/biz/stats") {
      throw redirect({ to: "/biz/stats/overview", search, replace: true })
    }
  },
  component: Outlet,
})
