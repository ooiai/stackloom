import { createFileRoute } from "@tanstack/react-router"
import { StatsBehaviorContainer, useStatsController } from "@/features/business-analytics"
export const Route = createFileRoute("/_admin/biz/stats/behavior")({ component: StatsBehaviorRoute })
function StatsBehaviorRoute() { const { days } = useStatsController(); return <StatsBehaviorContainer days={days} /> }
