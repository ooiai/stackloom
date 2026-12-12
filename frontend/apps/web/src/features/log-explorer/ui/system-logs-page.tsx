import { SystemLogDetailSheet } from "./system-log-detail-sheet"
import { SystemLogsPageView } from "./system-logs-page-container"
import { useSystemLogsController } from "../model/use-system-logs-controller"

export function SystemLogsPage() {
  const { view, detail } = useSystemLogsController()
  return (
    <>
      <SystemLogsPageView {...view} />
      <SystemLogDetailSheet
        open={detail.open}
        log={detail.log}
        onOpenChange={(open) => {
          if (!open) detail.onClose()
        }}
      />
    </>
  )
}
