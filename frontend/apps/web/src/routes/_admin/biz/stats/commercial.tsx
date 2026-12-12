import { createFileRoute } from "@tanstack/react-router"
import { StatsCommercialContainer } from "@/features/business-analytics"
export const Route = createFileRoute("/_admin/biz/stats/commercial")({ component: StatsCommercialContainer })
