import { createFileRoute } from "@tanstack/react-router"
import { MonitorPage } from "@/features/system-monitoring"
export const Route = createFileRoute("/_admin/tools/monitor")({ component: MonitorRoute })
function MonitorRoute() { return <MonitorPage /> }
