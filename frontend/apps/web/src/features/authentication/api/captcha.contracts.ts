export interface SliderCaptcha {
  code: string
  account: string
  password?: string
}

export interface CaptchaSliderConfig {
  enabled: boolean
  provider: string
}
