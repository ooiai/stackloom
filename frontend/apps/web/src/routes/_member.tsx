import { Outlet, createFileRoute } from "@tanstack/react-router"
import { StartMemberLayout } from "@/widgets/member-shell"

export const Route = createFileRoute("/_member")({
  component: () => (
    <StartMemberLayout>
      <Outlet />
    </StartMemberLayout>
  ),
})
