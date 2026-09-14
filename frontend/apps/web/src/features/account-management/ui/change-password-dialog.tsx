"use client"

import { navigateTo } from "@/shared/routing/navigation-runtime"
import { useMemo, useState } from "react"

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"
import { useMutation } from "@tanstack/react-query"
import { toast } from "sonner"

import PasswordStrengthInput from "@ooiai/stackloom-ui/components/topui/password-strength-input"
import { Button } from "@ooiai/stackloom-ui/components/ui/button"
import { Field, FieldError, FieldLabel } from "@ooiai/stackloom-ui/components/ui/field"
import { Input } from "@ooiai/stackloom-ui/components/ui/input"
import { Spinner } from "@ooiai/stackloom-ui/components/ui/spinner"
import { webSession } from "@/shared/api/http/session"
import CryptUtil from "@/shared/lib/crypto/crypt"
import { ROUTER_ENUM } from "@/shared/config/enums"
import { useI18n } from "@/shared/i18n/provider"
import { createPasswordStrengthLabels } from "@/shared/i18n/password-strength"
import { accountManagementApi } from "@/features/account-management/api/account-management.api"
import {
  createChangePasswordSchema,
  DEFAULT_CHANGE_PASSWORD_VALUES,
  getChangePasswordFormErrors,
  type ChangePasswordFormErrors,
  type ChangePasswordFormValues,
} from "@/features/account-management/change-password.helpers"

interface ChangePasswordDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ChangePasswordDialog({
  open,
  onOpenChange,
}: ChangePasswordDialogProps) {
  const { t } = useI18n()
  const passwordStrengthLabels = createPasswordStrengthLabels(t)
  const [values, setValues] = useState<ChangePasswordFormValues>(
    DEFAULT_CHANGE_PASSWORD_VALUES
  )
  const [errors, setErrors] = useState<ChangePasswordFormErrors>({})
  const schema = useMemo(() => createChangePasswordSchema(t), [t])

  const changePasswordMutation = useMutation({
    mutationFn: accountManagementApi.changePassword,
    onSuccess: () => {
      toast.success(t("account.passwordDialog.success"))
      webSession.clear()
      void navigateTo(ROUTER_ENUM.SIGNIN, true)
    },
  })

  const isBusy = changePasswordMutation.isPending

  const resetForm = () => {
    setValues(DEFAULT_CHANGE_PASSWORD_VALUES)
    setErrors({})
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && isBusy) {
      return
    }

    onOpenChange(nextOpen)

    if (!nextOpen) {
      resetForm()
    }
  }

  const handleValueChange = (
    key: keyof ChangePasswordFormValues,
    value: string
  ) => {
    setValues((current) => ({ ...current, [key]: value }))
    setErrors((current) => ({
      ...current,
      [key]: undefined,
    }))
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const parsed = schema.safeParse(values)
    if (!parsed.success) {
      setErrors(getChangePasswordFormErrors(parsed.error))
      return
    }

    setErrors({})
    await changePasswordMutation.mutateAsync({
      current_password: CryptUtil.md5Double(values.current_password),
      new_password: CryptUtil.md5Double(values.new_password),
    })
  }

  return (
    <DialogPrimitive.Root open={open} onOpenChange={handleOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/20 backdrop-blur-xs" />
        <DialogPrimitive.Popup className="fixed top-1/2 left-1/2 z-50 w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border/70 bg-background p-5 shadow-2xl outline-none">
          <div className="mb-4 space-y-1">
            <DialogPrimitive.Title className="text-base font-semibold">
              {t("account.passwordDialog.title")}
            </DialogPrimitive.Title>
            <DialogPrimitive.Description className="text-sm text-muted-foreground">
              {t("account.passwordDialog.description")}
            </DialogPrimitive.Description>
          </div>

          <form className="space-y-4" onSubmit={handleSubmit}>
            <Field data-invalid={!!errors.current_password}>
              <FieldLabel htmlFor="change-current-password">
                {t("account.passwordDialog.currentPasswordLabel")}
              </FieldLabel>
              <Input
                id="change-current-password"
                type="password"
                disabled={isBusy}
                value={values.current_password}
                onChange={(event) =>
                  handleValueChange("current_password", event.target.value)
                }
                placeholder={t("account.passwordDialog.currentPasswordPlaceholder")}
              />
              {errors.current_password ? (
                <FieldError>{errors.current_password}</FieldError>
              ) : null}
            </Field>

            <Field data-invalid={!!errors.new_password}>
              <FieldLabel htmlFor="change-new-password">
                {t("account.passwordDialog.newPasswordLabel")}
              </FieldLabel>
              <PasswordStrengthInput
                labels={passwordStrengthLabels}
                id="change-new-password"
                disabled={isBusy}
                value={values.new_password}
                onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
                  handleValueChange("new_password", event.target.value)
                }
                placeholder={t("account.passwordDialog.newPasswordPlaceholder")}
              />
              {errors.new_password ? (
                <FieldError>{errors.new_password}</FieldError>
              ) : null}
            </Field>

            <Field data-invalid={!!errors.confirm_password}>
              <FieldLabel htmlFor="change-confirm-password">
                {t("account.passwordDialog.confirmPasswordLabel")}
              </FieldLabel>
              <Input
                id="change-confirm-password"
                type="password"
                disabled={isBusy}
                value={values.confirm_password}
                onChange={(event) =>
                  handleValueChange("confirm_password", event.target.value)
                }
                placeholder={t("account.passwordDialog.confirmPasswordPlaceholder")}
              />
              {errors.confirm_password ? (
                <FieldError>{errors.confirm_password}</FieldError>
              ) : null}
            </Field>

            <div className="flex justify-end gap-2">
              <DialogPrimitive.Close
                render={<Button type="button" variant="outline" />}
                disabled={isBusy}
              >
                {t("account.passwordDialog.cancel")}
              </DialogPrimitive.Close>
              <Button type="submit" disabled={isBusy}>
                {isBusy ? <Spinner className="size-4" /> : null}
                {isBusy
                  ? t("account.passwordDialog.submitting")
                  : t("account.passwordDialog.submit")}
              </Button>
            </div>
          </form>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
