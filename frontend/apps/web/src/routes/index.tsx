import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useEffect } from "react"

import { useAuthVerification } from "@/features/authentication"
import { ROUTER_ENUM } from "@/shared/config/enums"
import { SpinnerOverlay } from "@ooiai/stackloom-ui/components/topui/spinner-overlay"

export const Route = createFileRoute("/")({ component: HomeRoute })

function HomeRoute() {
  const navigate = useNavigate()
  const { isLoading, isAuthenticated } = useAuthVerification()

  useEffect(() => {
    if (!isLoading) {
      const go = navigate as unknown as (options: {
        to: string
        replace?: boolean
      }) => Promise<unknown>
      void go({
        to: isAuthenticated ? ROUTER_ENUM.DASHBOARD : ROUTER_ENUM.SIGNIN,
        replace: true,
      })
    }
  }, [isAuthenticated, isLoading, navigate])

  return <SpinnerOverlay visible delay={300} />
}
