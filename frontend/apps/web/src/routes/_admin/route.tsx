import { Outlet, createFileRoute } from "@tanstack/react-router"
import { StartAdminLayout } from "@/widgets/admin-shell"

export const Route = createFileRoute("/_admin")({
  component: () => (
    <StartAdminLayout>
      <Outlet />
    </StartAdminLayout>
  ),
})
