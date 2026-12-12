import { TenantMutateSheet } from "./tenant-mutate-sheet"
import { TenantsPageView } from "./tenants-page-container"
import { useTenantsController } from "../model/use-tenants-controller"

export function TenantsPage() {
  const { view, sheet } = useTenantsController()
  return (
    <>
      <TenantsPageView {...view} />
      <TenantMutateSheet
        open={sheet.open}
        mode={sheet.mode}
        tenant={sheet.tenant}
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
