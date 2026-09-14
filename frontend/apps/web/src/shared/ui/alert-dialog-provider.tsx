import type { ReactNode } from "react"
import { AlertDialogProvider as SharedAlertDialogProvider } from "@ooiai/stackloom-ui/providers/alert-dialog-provider"

export { useAlertDialog } from "@ooiai/stackloom-ui/providers/alert-dialog-provider"

const defaultLabels = { cancel: "Cancel", confirm: "Continue" }

export function AlertDialogProvider({ children }: { children: ReactNode }) {
  return (
    <SharedAlertDialogProvider defaultLabels={defaultLabels}>
      {children}
    </SharedAlertDialogProvider>
  )
}
