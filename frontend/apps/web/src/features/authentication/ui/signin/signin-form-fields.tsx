"use client"

import PasswordStrengthInput from "@ooiai/stackloom-ui/components/topui/password-strength-input"
import {
  Field,
  FieldError,
  FieldLabel,
} from "@ooiai/stackloom-ui/components/ui/field"
import { Input } from "@ooiai/stackloom-ui/components/ui/input"
import { Button } from "@ooiai/stackloom-ui/components/ui/button"
import { useI18n } from "@/shared/i18n/provider"
import { createPasswordStrengthLabels } from "@/shared/i18n/password-strength"
import type { SigninFormErrors, SigninFormValues } from "@/features/authentication/lib/signin.helpers"

interface SigninFormFieldsProps {
  values: SigninFormValues
  errors: SigninFormErrors
  isLoading: boolean
  onValueChange: (key: keyof SigninFormValues, value: string) => void
  onForgotPassword: () => void
}

export function SigninFormFields({
  values,
  errors,
  isLoading,
  onValueChange,
  onForgotPassword,
}: SigninFormFieldsProps) {
  const { t } = useI18n()
  const passwordStrengthLabels = createPasswordStrengthLabels(t)

  return (
    <>
      <Field data-invalid={!!errors.account}>
        <FieldLabel htmlFor="form-signin-account">
          {t("auth.signin.accountLabel")}
        </FieldLabel>
        <Input
          id="form-signin-account"
          type="text"
          placeholder={t("auth.signin.accountPlaceholder")}
          autoComplete="username"
          disabled={isLoading}
          value={values.account}
          onChange={(event) => onValueChange("account", event.target.value)}
        />
        {errors.account ? <FieldError>{errors.account}</FieldError> : null}
      </Field>

      <Field data-invalid={!!errors.password}>
        <div className="flex items-center">
          <FieldLabel htmlFor="form-signin-password">
            {t("auth.signin.passwordLabel")}
          </FieldLabel>
          <Button
            variant="link"
            type="button"
            onClick={onForgotPassword}
            className="ml-auto h-auto rounded-none border-0 p-0 text-sm font-normal text-inherit underline-offset-4 hover:underline"
          >
            {t("auth.signin.forgotPassword")}
          </Button>
        </div>
        <PasswordStrengthInput
          labels={passwordStrengthLabels}
          id="form-signin-password"
          placeholder={t("auth.signin.passwordPlaceholder")}
          autoComplete="current-password"
          disabled={isLoading}
          value={values.password}
          onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
            onValueChange("password", event.target.value)
          }
        />
        {errors.password ? <FieldError>{errors.password}</FieldError> : null}
      </Field>
    </>
  )
}
