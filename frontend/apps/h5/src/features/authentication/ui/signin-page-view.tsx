import { Button } from "@ooiai/stackloom-ui/components/ui/button"
import { Spinner } from "@ooiai/stackloom-ui/components/ui/spinner"
import { useI18n } from "@ooiai/stackloom-i18n"

import type {
  CaptchaCoordinate,
  SigninFormErrors,
  SigninFormValues,
} from "@/features/authentication/lib/signin.helpers"
import { CaptchaSlider } from "@/features/authentication/ui/captcha-slider"
import { SigninFormFields } from "@/features/authentication/ui/signin-form-fields"

export interface SigninPageViewProps {
  values: SigninFormValues
  errors: SigninFormErrors
  requestError: string | null
  isLoading: boolean
  showCaptcha: boolean
  onSubmit(event: React.FormEvent<HTMLFormElement>): Promise<void> | void
  onFieldChange(field: keyof SigninFormValues, value: string): void
  onCaptchaVerify(coordinate: CaptchaCoordinate): Promise<void> | void
}

export function SigninPageView({
  values,
  errors,
  requestError,
  isLoading,
  showCaptcha,
  onSubmit,
  onFieldChange,
  onCaptchaVerify,
}: SigninPageViewProps) {
  const { t } = useI18n()

  return (
    <main className="flex min-h-dvh items-center justify-center bg-muted/30 px-4 py-[max(1rem,env(safe-area-inset-top))]">
      <section className="w-full max-w-sm rounded-3xl border bg-background p-6 shadow-sm">
        <div className="mb-7 flex flex-col items-center text-center">
          <div
            className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-primary text-xl font-bold text-primary-foreground"
            aria-hidden="true"
          >
            S
          </div>
          <p className="text-sm font-medium text-primary">
            {t("common.appName")}
          </p>
          <h1 className="mt-2 text-2xl font-semibold">
            {t("auth.signin.title")}
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {t("auth.signin.subtitle")}
          </p>
        </div>

        <form className="space-y-5" onSubmit={(event) => void onSubmit(event)}>
          <SigninFormFields
            values={values}
            errors={errors}
            disabled={isLoading}
            onValueChange={onFieldChange}
          />

          {showCaptcha ? (
            <CaptchaSlider disabled={isLoading} onVerify={onCaptchaVerify} />
          ) : null}

          {requestError ? (
            <p role="alert" className="text-sm text-destructive">
              {requestError}
            </p>
          ) : null}

          <Button className="h-11 w-full" disabled={isLoading} type="submit">
            {isLoading ? <Spinner className="size-4" /> : null}
            {isLoading
              ? t("auth.signin.submitting")
              : t("auth.signin.submit")}
          </Button>
        </form>
      </section>
    </main>
  )
}
