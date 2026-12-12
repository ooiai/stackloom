import { validateStringSearch } from "@/shared/routing/search"
import {
  createFileRoute,
  Outlet,
  useChildMatches,
} from "@tanstack/react-router"
import { NotificationsPage } from "@/features/notifications"
export const Route = createFileRoute("/_admin/tools/notifications")({
  validateSearch: validateStringSearch,
  component: NotificationsLayoutRoute,
})

function NotificationsLayoutRoute() {
  const hasChild = useChildMatches({ select: (matches) => matches.length > 0 })
  return hasChild ? <Outlet /> : <NotificationsPage />
}
