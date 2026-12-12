import { DictMutateSheet } from "./dict-mutate-sheet"
import { DictsPageView } from "./dicts-page-container"
import { useDictsController } from "../model/use-dicts-controller"

export function DictsPage() {
  const { view, sheet } = useDictsController()
  return (
    <>
      <DictsPageView {...view} />
      <DictMutateSheet
        open={sheet.open}
        mode={sheet.mode}
        dict={sheet.dict}
        parent={sheet.parent}
        isPending={sheet.isSubmitting}
        onOpenChange={(open) => {
          if (!open) sheet.onClose()
        }}
        onSubmit={sheet.onSubmit}
      />
    </>
  )
}
