import { createAuthBasicConfig } from "@ooiai/stackloom-auth/auth-headers"
import { STACKLOOM_WEB_AUTH_PROFILE } from "@ooiai/stackloom-auth/client-profile"
import { get, post } from "@/shared/api/http/client"

import type {
  CaptchaSliderConfig,
  SliderCaptcha,
} from "./captcha.contracts"

const CAPTCHA_AUTH_CONFIG = createAuthBasicConfig(
  STACKLOOM_WEB_AUTH_PROFILE,
  "auth"
)

export const captchaApi = {
  getSlider: (params: SliderCaptcha) =>
    post("/apiv1/sys/captcha/slider", params, CAPTCHA_AUTH_CONFIG),
  getSliderConfig: (): Promise<CaptchaSliderConfig> =>
    get("/apiv1/sys/captcha/slider/config", undefined, CAPTCHA_AUTH_CONFIG),
}
