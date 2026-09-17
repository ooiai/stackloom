import { useState } from "react"
import { Button } from "@ooiai/stackloom-ui/components/ui/button"
import { useI18n } from "@/shared/i18n/provider"
import { useMonitorController } from "../model/use-monitor-controller"
import { MonitorPageContainer } from "./monitor-page-container"
import { ClusterMonitorPanel } from "./cluster-monitor-panel"

function LocalMonitorView() {
  const { t } = useI18n()
  const { view, isError, isPending } = useMonitorController()
  if (isPending)
    return (
      <p role="status" className="p-6">
        {t("monitor.cluster_loading")}
      </p>
    )
  if (isError)
    return (
      <div className="space-y-4 p-6">
        <p role="alert">{t("monitor.cluster_failed")}</p>
        <Button variant="outline" disabled={view.isFetching} onClick={view.onRefresh}>
          {t("monitor.refresh")}
        </Button>
      </div>
    )
  return (
    <>
      <p className="px-6 pt-4 text-sm text-muted-foreground">
        {t("monitor.local_scope")}
      </p>
      <MonitorPageContainer {...view} />
    </>
  )
}

export function MonitorPage() {
  const { t } = useI18n()
  const [view, setView] = useState<"local" | "cluster">("local")
  return (
    <div>
      <div
        className="flex gap-2 px-6 pt-6"
        role="group"
        aria-label={t("monitor.view_scope")}
      >
        <Button
          variant={view === "local" ? "default" : "outline"}
          aria-pressed={view === "local"}
          onClick={() => setView("local")}
        >
          {t("monitor.local_view")}
        </Button>
        <Button
          variant={view === "cluster" ? "default" : "outline"}
          aria-pressed={view === "cluster"}
          onClick={() => setView("cluster")}
        >
          {t("monitor.cluster_view")}
        </Button>
      </div>
      {view === "local" ? <LocalMonitorView /> : <ClusterMonitorPanel />}
    </div>
  )
}
