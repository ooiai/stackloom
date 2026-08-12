import { useRef, useState } from "react"

import { useI18n } from "@ooiai/stackloom-i18n"

import type { CaptchaCoordinate } from "@/features/authentication/lib/signin.helpers"

const CAPTCHA_MAX = 100

export function CaptchaSlider({
  disabled,
  onVerify,
}: {
  disabled: boolean
  onVerify(coordinate: CaptchaCoordinate): Promise<void> | void
}) {
  const { t } = useI18n()
  const [position, setPosition] = useState(0)
  const verificationInFlight = useRef(false)

  return (
    <div className="rounded-2xl border bg-muted/30 p-4">
      <label
        className="mb-3 block text-center text-sm text-muted-foreground"
        htmlFor="h5-captcha-slider"
      >
        {t("auth.captcha.instruction")}
      </label>
      <input
        id="h5-captcha-slider"
        data-testid="h5-captcha-slider"
        className="h-10 w-full accent-primary"
        type="range"
        min="0"
        max={CAPTCHA_MAX}
        step="1"
        disabled={disabled}
        value={position}
        aria-valuetext={
          position === CAPTCHA_MAX
            ? t("auth.captcha.ready")
            : t("auth.captcha.pending")
        }
        onChange={(event) => {
          const nextPosition = Number(event.target.value)
          setPosition(nextPosition)
          if (
            !disabled &&
            !verificationInFlight.current &&
            nextPosition === CAPTCHA_MAX
          ) {
            verificationInFlight.current = true
            void Promise.resolve()
              .then(() => onVerify({ x: nextPosition, y: 0 }))
              .finally(() => {
                setPosition(0)
                verificationInFlight.current = false
              })
          }
        }}
      />
    </div>
  )
}
