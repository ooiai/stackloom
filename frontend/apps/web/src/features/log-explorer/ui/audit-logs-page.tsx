import { AuditLogDetailSheet } from "./audit-log-detail-sheet"
import { AuditLogsPageView } from "./audit-logs-page-container"
import { useAuditLogsController } from "../model/use-audit-logs-controller"

export function AuditLogsPage() {
  const { view, detail } = useAuditLogsController()
  return (
    <>
      <AuditLogsPageView {...view} />
      <AuditLogDetailSheet
        open={detail.open}
        log={detail.log}
        onOpenChange={(open) => {
          if (!open) detail.onClose()
        }}
      />
    </>
  )
}
