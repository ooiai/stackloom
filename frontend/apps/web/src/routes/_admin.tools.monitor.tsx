import { createFileRoute } from "@tanstack/react-router"
import { MonitorPageContainer, useMonitorController } from "@/features/system-monitoring"
export const Route = createFileRoute("/_admin/tools/monitor")({ component: MonitorRoute })
function MonitorRoute() { return <MonitorPageContainer {...useMonitorController().view} /> }
