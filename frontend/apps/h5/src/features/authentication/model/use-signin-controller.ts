import { useCallback, useMemo, useState } from "react"

import type { QuerySigninTenantsParam, SigninTenantOption } from "@ooiai/stackloom-auth"
import { useMutation, useQuery } from "@tanstack/react-query"

import { h5AuthApi, h5CaptchaApi, h5Session, navigateH5Session } from "@/entities/session"
import {
  buildAccountSigninPayload,
  buildSigninQueryPayload,
  CAPTCHA_DISABLED_CODE,
  CAPTCHA_SLIDER_PROVIDER,
  createSigninFormSchema,
  DEFAULT_SIGNIN_VALUES,
  getSigninFormErrors,
  isActiveMembership,
  type CaptchaCoordinate,
  type SigninFormErrors,
  type SigninFormValues,
} from "@/features/authentication/lib/signin.helpers"
import { useI18n } from "@ooiai/stackloom-i18n"
import { resolveReturnTo } from "@/shared/routing/return-to"

export function useSigninController({ returnTo, resume }: { returnTo: string; resume?: string }) {
  const { t } = useI18n()
  const [values, setValues] = useState<SigninFormValues>(DEFAULT_SIGNIN_VALUES)
  const [errors, setErrors] = useState<SigninFormErrors>({})
  const [requestError, setRequestError] = useState<string | null>(null)
  const [showCaptcha, setShowCaptcha] = useState(false)
  const [queryPayload, setQueryPayload] =
    useState<QuerySigninTenantsParam | null>(null)
  const [tenants, setTenants] = useState<SigninTenantOption[]>([])
  const [tenantDialogOpen, setTenantDialogOpen] = useState(false)
  const schema = useMemo(() => createSigninFormSchema(t), [t])

  const captchaConfig = useQuery({
    queryKey: ["system", "captcha-slider-config"],
    queryFn: h5CaptchaApi.getConfig,
    staleTime: 60_000,
  })
  const captchaEnabled =
    !captchaConfig.data ||
    (captchaConfig.data.enabled &&
      captchaConfig.data.provider === CAPTCHA_SLIDER_PROVIDER)

  const queryTenants = useMutation({
    mutationFn: h5AuthApi.queryTenants,
  })
  const accountSignin = useMutation({
    mutationFn: h5AuthApi.accountSignin,
  })
  const captchaVerify = useMutation({
    mutationFn: h5CaptchaApi.verify,
  })
  const isLoading =
    captchaVerify.isPending || queryTenants.isPending || accountSignin.isPending

  const loadTenants = useCallback(
    async (payload: QuerySigninTenantsParam) => {
      try {
        const options = await queryTenants.mutateAsync(payload)
        const activeOptions = options.filter(isActiveMembership)
        setShowCaptcha(false)
        if (activeOptions.length === 0) {
          setRequestError(t("auth.signin.errors.noActiveMembership"))
          return
        }
        setQueryPayload(payload)
        setTenants(options)
        setTenantDialogOpen(true)
      } catch {
        setShowCaptcha(false)
        setRequestError(t("auth.signin.errors.request"))
      }
    },
    [queryTenants, t],
  )

  const handleFieldChange = useCallback(
    (field: keyof SigninFormValues, value: string) => {
      setValues((current) => ({ ...current, [field]: value }))
      setErrors((current) => ({ ...current, [field]: undefined }))
      setRequestError(null)
    },
    [],
  )

  const handleSubmit = useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault()
      const parsed = schema.safeParse(values)
      if (!parsed.success) {
        setErrors(getSigninFormErrors(parsed.error))
        return
      }

      setErrors({})
      setRequestError(null)
      setTenantDialogOpen(false)
      if (captchaEnabled) {
        setShowCaptcha(true)
        return
      }

      await loadTenants(buildSigninQueryPayload(values, CAPTCHA_DISABLED_CODE))
    },
    [captchaEnabled, loadTenants, schema, values],
  )

  const handleCaptchaVerify = useCallback(
    async (coordinate: CaptchaCoordinate) => {
      const payload = buildSigninQueryPayload(values, coordinate)
      try {
        await captchaVerify.mutateAsync({
          account: payload.account,
          code: payload.code,
        })
        await loadTenants(payload)
      } catch {
        setShowCaptcha(false)
        setRequestError(t("auth.signin.errors.captcha"))
      }
    },
    [captchaVerify, loadTenants, t, values],
  )

  const handleTenantSubmit = useCallback(
    async (membership: SigninTenantOption) => {
      if (!queryPayload) {
        setTenantDialogOpen(false)
        setRequestError(t("auth.signin.errors.captchaExpired"))
        return
      }

      try {
        const token = await accountSignin.mutateAsync(
          buildAccountSigninPayload(queryPayload, membership),
        )
        const path = resume ? h5Session.takeReturnTo(resume, membership) : returnTo
        h5Session.set(token, membership)
        void navigateH5Session(resolveReturnTo(path))
      } catch (error) {
        setRequestError(
          error instanceof Error && /inactive membership/.test(error.message)
            ? t("auth.signin.errors.inactiveMembership")
            : t("auth.signin.errors.request"),
        )
      }
    },
    [accountSignin, queryPayload, resume, returnTo, t],
  )

  return {
    view: {
      values,
      errors,
      requestError,
      isLoading,
      showCaptcha,
      onSubmit: handleSubmit,
      onFieldChange: handleFieldChange,
      onCaptchaVerify: handleCaptchaVerify,
    },
    dialog: {
      open: tenantDialogOpen,
      tenants,
      loading: accountSignin.isPending,
      onOpenChange: setTenantDialogOpen,
      onSubmit: handleTenantSubmit,
    },
  }
}
