import { HTTP_REQUEST_ENUM } from "@/shared/config/enums"
import CryptUtil from "@/shared/lib/crypto/crypt"
import { get, post } from "@/shared/api/http/client"

import type {
  CaptchaSliderConfig,
  SliderCaptcha,
} from "./captcha.contracts"

const basicAuthorization = `Basic ${CryptUtil.encodeBase64Double(
  HTTP_REQUEST_ENUM.BASIC_AUTH
)}`

export const captchaApi = {
  getSlider: (params: SliderCaptcha) =>
    post("/apiv1/sys/captcha/slider", params, {
      headers: { Authorization: basicAuthorization },
    }),
  getSliderConfig: (): Promise<CaptchaSliderConfig> =>
    get("/apiv1/sys/captcha/slider/config", undefined, {
      headers: { Authorization: basicAuthorization },
    }),
}
