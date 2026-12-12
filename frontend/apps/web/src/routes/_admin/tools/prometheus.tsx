import { createFileRoute } from "@tanstack/react-router"
import { ObservabilityPage } from "@/features/observability"

export const Route = createFileRoute("/_admin/tools/prometheus")({
  component: () => <ObservabilityPage tool="prometheus" />,
})
