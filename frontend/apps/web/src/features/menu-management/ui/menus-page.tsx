import { MenuMutateSheet } from "./menu-mutate-sheet"
import { MenusPageView } from "./menus-page-container"
import { useMenusController } from "../model/use-menus-controller"

export function MenusPage() {
  const { view, sheet } = useMenusController()
  return (
    <>
      <MenusPageView {...view} />
      <MenuMutateSheet
        open={sheet.open}
        mode={sheet.mode}
        menu={sheet.menu}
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
