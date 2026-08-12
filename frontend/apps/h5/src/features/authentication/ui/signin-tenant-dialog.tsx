import { useMemo, useState } from "react"

import type { SigninTenantOption } from "@ooiai/stackloom-auth"
import { useI18n } from "@ooiai/stackloom-i18n"
import { Button } from "@ooiai/stackloom-ui/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@ooiai/stackloom-ui/components/ui/sheet"
import { Spinner } from "@ooiai/stackloom-ui/components/ui/spinner"
import { cn } from "@ooiai/stackloom-ui/lib/cn"

import { isActiveMembership } from "@/features/authentication/lib/signin.helpers"

export interface SigninTenantDialogProps {
  open: boolean
  tenants: SigninTenantOption[]
  loading: boolean
  onOpenChange(open: boolean): void
  onSubmit(tenant: SigninTenantOption): Promise<void> | void
}

export function SigninTenantDialog({
  open,
  tenants,
  loading,
  onOpenChange,
  onSubmit,
}: SigninTenantDialogProps) {
  const { locale, t } = useI18n()
  const [selectedMembershipId, setSelectedMembershipId] = useState("")
  const selectedTenant = useMemo(() => {
    const selected = tenants.find(
      (tenant) => tenant.membership_id === selectedMembershipId,
    )
    return selected && isActiveMembership(selected)
      ? selected
      : tenants.find(isActiveMembership)
  }, [selectedMembershipId, tenants])

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="max-h-[80dvh] rounded-t-3xl"
      >
        <SheetHeader className="pb-2 text-left">
          <SheetTitle>{t("auth.tenantDialog.title")}</SheetTitle>
          <SheetDescription>
            {t("auth.tenantDialog.description")}
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-3 overflow-y-auto px-4 pb-2">
          {tenants.map((tenant) => {
            const active = isActiveMembership(tenant)
            const selected =
              selectedTenant?.membership_id === tenant.membership_id
            const roles = tenant.role_names.join(
              locale === "zh-CN" ? "、" : ", ",
            )

            return (
              <Button
                key={`${tenant.membership_id}:${tenant.tenant_id}`}
                type="button"
                variant="outline"
                disabled={!active || loading}
                aria-pressed={selected}
                className={cn(
                  "h-auto w-full justify-start rounded-2xl px-4 py-3 text-left whitespace-normal",
                  selected && "border-primary bg-primary/5",
                )}
                onClick={() => setSelectedMembershipId(tenant.membership_id)}
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">
                    {tenant.tenant_name}
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {tenant.display_name ||
                      tenant.nickname ||
                      tenant.username}
                    {" · "}
                    {roles || t("auth.tenantDialog.noRoles")}
                  </span>
                  {!active ? (
                    <span className="mt-1 block text-xs text-amber-600">
                      {tenant.status === 2
                        ? t("auth.tenantDialog.pending")
                        : t("auth.tenantDialog.unavailable")}
                    </span>
                  ) : null}
                </span>
              </Button>
            )
          })}
        </div>

        <SheetFooter className="grid grid-cols-2 border-t">
          <Button
            type="button"
            variant="outline"
            disabled={loading}
            onClick={() => onOpenChange(false)}
          >
            {t("auth.tenantDialog.cancel")}
          </Button>
          <Button
            type="button"
            disabled={!selectedTenant || loading}
            onClick={() => selectedTenant && void onSubmit(selectedTenant)}
          >
            {loading ? <Spinner className="size-4" /> : null}
            {t("auth.tenantDialog.confirm")}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
