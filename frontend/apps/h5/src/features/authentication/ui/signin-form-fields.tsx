import { Field, FieldError, FieldLabel } from "@ooiai/stackloom-ui/components/ui/field"
import { Input } from "@ooiai/stackloom-ui/components/ui/input"
import { useI18n } from "@ooiai/stackloom-i18n"

import type {
  SigninFormErrors,
  SigninFormValues,
} from "@/features/authentication/lib/signin.helpers"

export interface SigninFormFieldsProps {
  values: SigninFormValues
  errors: SigninFormErrors
  disabled: boolean
  onValueChange(field: keyof SigninFormValues, value: string): void
}

export function SigninFormFields({
  values,
  errors,
  disabled,
  onValueChange,
}: SigninFormFieldsProps) {
  const { t } = useI18n()

  return (
    <div className="space-y-4">
      <Field data-invalid={Boolean(errors.account)}>
        <FieldLabel htmlFor="h5-signin-account">
          {t("auth.signin.accountLabel")}
        </FieldLabel>
        <Input
          id="h5-signin-account"
          autoComplete="username"
          disabled={disabled}
          placeholder={t("auth.signin.accountPlaceholder")}
          value={values.account}
          onChange={(event) => onValueChange("account", event.target.value)}
        />
        {errors.account ? <FieldError>{errors.account}</FieldError> : null}
      </Field>

      <Field data-invalid={Boolean(errors.password)}>
        <FieldLabel htmlFor="h5-signin-password">
          {t("auth.signin.passwordLabel")}
        </FieldLabel>
        <Input
          id="h5-signin-password"
          type="password"
          autoComplete="current-password"
          disabled={disabled}
          placeholder={t("auth.signin.passwordPlaceholder")}
          value={values.password}
          onChange={(event) => onValueChange("password", event.target.value)}
        />
        {errors.password ? <FieldError>{errors.password}</FieldError> : null}
      </Field>
    </div>
  )
}
