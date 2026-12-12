import { createFileRoute } from "@tanstack/react-router"
import { StatsFunnelContainer, useStatsController } from "@/features/business-analytics"
export const Route = createFileRoute("/_admin/biz/stats/funnel")({ component: StatsFunnelRoute })
function StatsFunnelRoute() { const { days } = useStatsController(); return <StatsFunnelContainer days={days} /> }
