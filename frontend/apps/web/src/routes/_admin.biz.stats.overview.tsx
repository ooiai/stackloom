import { createFileRoute } from "@tanstack/react-router"
import { StatsOverviewContainer, useStatsController } from "@/features/business-analytics"
export const Route = createFileRoute("/_admin/biz/stats/overview")({ component: StatsOverviewRoute })
function StatsOverviewRoute() { const { days } = useStatsController(); return <StatsOverviewContainer days={days} /> }
