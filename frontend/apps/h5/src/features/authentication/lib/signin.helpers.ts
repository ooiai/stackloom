import type {
  AccountSigninParam,
  QuerySigninTenantsParam,
  SigninTenantOption,
} from "@ooiai/stackloom-auth"
import { hashAuthPassword } from "@ooiai/stackloom-auth/password"
import type { TranslateFn } from "@ooiai/stackloom-i18n"
import { z } from "zod"

export const CAPTCHA_DISABLED_CODE = "captcha_slider_disabled"
export const CAPTCHA_SLIDER_PROVIDER = "captcha_slider"

export interface SigninFormValues {
  account: string
  password: string
}

export type SigninFormErrors = Partial<
  Record<keyof SigninFormValues, string>
>

export interface CaptchaCoordinate {
  x: number
  y: number
}

export const DEFAULT_SIGNIN_VALUES: SigninFormValues = {
  account: "",
  password: "",
}

export function createSigninFormSchema(t: TranslateFn) {
  return z.object({
    account: z.string().trim().min(1, t("auth.signin.validation.accountRequired")),
    password: z.string().min(8, t("auth.signin.validation.passwordMin")),
  })
}

export function getSigninFormErrors(error: z.ZodError): SigninFormErrors {
  const errors: SigninFormErrors = {}
  for (const issue of error.issues) {
    const field = issue.path[0] as keyof SigninFormValues | undefined
    if (field && !errors[field]) errors[field] = issue.message
  }
  return errors
}

export function buildSigninQueryPayload(
  values: SigninFormValues,
  proof: CaptchaCoordinate | string,
): QuerySigninTenantsParam {
  return {
    account: values.account.trim(),
    password: hashAuthPassword(values.password),
    code: typeof proof === "string" ? proof : JSON.stringify(proof),
  }
}

export function buildAccountSigninPayload(
  query: QuerySigninTenantsParam,
  membership: SigninTenantOption,
): AccountSigninParam {
  if (membership.status !== 1) {
    throw new Error("inactive membership cannot sign in")
  }

  return {
    ...query,
    membership_id: membership.membership_id,
    tenant_id: membership.tenant_id,
  }
}

export function isActiveMembership(membership: SigninTenantOption) {
  return membership.status === 1
}
