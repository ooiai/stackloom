import { createFileRoute } from "@tanstack/react-router"
import { StatsGrowthContainer, useStatsController } from "@/features/business-analytics"
export const Route = createFileRoute("/_admin/biz/stats/growth")({ component: StatsGrowthRoute })
function StatsGrowthRoute() { const { days } = useStatsController(); return <StatsGrowthContainer days={days} /> }
