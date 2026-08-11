import { createFileRoute } from "@tanstack/react-router"

import { JoinPageView, useJoinController } from "@/features/tenant-membership"

export const Route = createFileRoute("/join")({ component: JoinRoute })

function JoinRoute() {
  const controller = useJoinController()
  return <JoinPageView {...controller} />
}
