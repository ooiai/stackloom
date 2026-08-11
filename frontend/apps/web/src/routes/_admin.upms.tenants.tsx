import { createFileRoute } from "@tanstack/react-router"
import { TenantMutateSheet, TenantsPageView, useTenantsController } from "@/features/tenant-management"
export const Route = createFileRoute("/_admin/upms/tenants")({ component: TenantsRoute })
function TenantsRoute() { const { view, sheet } = useTenantsController(); return <><TenantsPageView {...view} /><TenantMutateSheet open={sheet.open} mode={sheet.mode} tenant={sheet.tenant} parent={sheet.parent} isPending={sheet.isSubmitting} onOpenChange={(open) => { if (!open) sheet.onClose() }} onSubmit={sheet.onSubmit} /></> }
