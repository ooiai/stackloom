import { OperationLogDetailSheet } from "./operation-log-detail-sheet"
import { OperationLogsPageView } from "./operation-logs-page-container"
import { useOperationLogsController } from "../model/use-operation-logs-controller"

export function OperationLogsPage() {
  const { view, detail } = useOperationLogsController()
  return (
    <>
      <OperationLogsPageView {...view} />
      <OperationLogDetailSheet
        open={detail.open}
        log={detail.log}
        onOpenChange={(open) => {
          if (!open) detail.onClose()
        }}
      />
    </>
  )
}
