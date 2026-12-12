"use client"

import { Eye, EyeOff, LockKeyhole, UserRound } from "lucide-react"
import { useState } from "react"
import {
  Field,
  FieldError,
  FieldLabel,
} from "@ooiai/stackloom-ui/components/ui/field"
import { Input } from "@ooiai/stackloom-ui/components/ui/input"
import { Button } from "@ooiai/stackloom-ui/components/ui/button"
import { useI18n } from "@/shared/i18n/provider"
import type {
  SigninFormErrors,
  SigninFormValues,
} from "@/features/authentication/lib/signin.helpers"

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
  const [showPassword, setShowPassword] = useState(false)

  return (
    <>
      <Field data-invalid={!!errors.account}>
        <FieldLabel htmlFor="form-signin-account">
          {t("auth.signin.accountLabel")}
          <span className="sr-only">{t("auth.signin.accountPlaceholder")}</span>
        </FieldLabel>
        <div className="relative">
          <UserRound
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id="form-signin-account"
            name="account"
            className="h-12 rounded-xl pl-11 text-foreground"
            type="text"
            placeholder={t("auth.signin.accountPlaceholder")}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            aria-invalid={!!errors.account}
            aria-describedby={
              errors.account ? "signin-account-error" : undefined
            }
            disabled={isLoading}
            value={values.account}
            onChange={(event) => onValueChange("account", event.target.value)}
          />
        </div>
        {errors.account ? (
          <FieldError id="signin-account-error">{errors.account}</FieldError>
        ) : null}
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
            className="-my-2 ml-auto h-9 border-0 p-0 font-normal dark:text-indigo-300"
          >
            {t("auth.signin.forgotPassword")}
          </Button>
        </div>
        <div className="relative">
          <LockKeyhole
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id="form-signin-password"
            name="password"
            className="h-12 rounded-xl px-11 text-foreground"
            type={showPassword ? "text" : "password"}
            placeholder={t("auth.signin.passwordPlaceholder")}
            autoComplete="current-password"
            aria-invalid={!!errors.password}
            aria-describedby={
              errors.password ? "signin-password-error" : undefined
            }
            disabled={isLoading}
            value={values.password}
            onChange={(event) => onValueChange("password", event.target.value)}
          />
          <Button
            variant="ghost"
            type="button"
            className="absolute inset-y-0 right-0 size-12 rounded-xl text-muted-foreground hover:bg-transparent"
            disabled={isLoading}
            aria-label={
              showPassword
                ? t("common.passwordStrength.hidePassword")
                : t("common.passwordStrength.showPassword")
            }
            aria-controls="form-signin-password"
            onClick={() => setShowPassword((visible) => !visible)}
          >
            {showPassword ? (
              <EyeOff aria-hidden="true" />
            ) : (
              <Eye aria-hidden="true" />
            )}
          </Button>
        </div>
        {errors.password ? (
          <FieldError id="signin-password-error">{errors.password}</FieldError>
        ) : null}
      </Field>
    </>
  )
}
