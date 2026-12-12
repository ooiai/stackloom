import { createFileRoute } from "@tanstack/react-router"
import { DashboardPageView } from "@/widgets/member-dashboard"
export const Route = createFileRoute("/_member/dashboard")({ component: DashboardPageView })
