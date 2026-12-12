import { PermMutateSheet } from "./perm-mutate-sheet"
import { PermsPageView } from "./perms-page-container"
import { usePermsController } from "../model/use-perms-controller"

export function PermsPage() {
  const { view, sheet } = usePermsController()
  return (
    <>
      <PermsPageView {...view} />
      <PermMutateSheet
        open={sheet.open}
        mode={sheet.mode}
        perm={sheet.perm}
        parent={sheet.parent}
        parentTree={sheet.parentTree}
        isParentTreeLoading={sheet.isParentTreeLoading}
        isPending={sheet.isSubmitting}
        onOpenChange={(open) => {
          if (!open) sheet.onClose()
        }}
        onSubmit={sheet.onSubmit}
      />
    </>
  )
}
