import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useEffect } from "react"

export const Route = createFileRoute("/_admin/biz/stats")({ component: StatsRedirectRoute })
function StatsRedirectRoute() {
  const navigate = useNavigate()
  useEffect(() => { void navigate({ to: "/biz/stats/overview", replace: true }) }, [navigate])
  return null
}
