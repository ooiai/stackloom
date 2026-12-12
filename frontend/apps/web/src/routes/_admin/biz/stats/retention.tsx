import { createFileRoute } from "@tanstack/react-router"
import { StatsRetentionContainer, useStatsController } from "@/features/business-analytics"
export const Route = createFileRoute("/_admin/biz/stats/retention")({ component: StatsRetentionRoute })
function StatsRetentionRoute() { const { days } = useStatsController(); return <StatsRetentionContainer days={days} /> }
