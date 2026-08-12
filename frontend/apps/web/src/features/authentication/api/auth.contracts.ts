export type {
  AccountSigninParam,
  QuerySigninTenantsParam,
  SigninTenantOption,
  SwitchTenantAuthParam,
} from "@ooiai/stackloom-auth"

export interface AccountSignupParam {
  channel: RecoveryChannel
  contact: string
  captcha: string
  password: string
  nickname?: string
  tenant_name?: string
}

export interface InviteSignupParam {
  channel: RecoveryChannel
  contact: string
  captcha: string
  password: string
  nickname?: string
  invite_code: string
}

export interface AccountSignupResult {
  account: string
  username: string
  tenant_name: string
  tenant_slug: string
  signin_path: string
}

export type RecoveryChannel = "phone" | "email"
export type SignupChannel = RecoveryChannel

export interface SendSignupCodeParam {
  channel: SignupChannel
  contact: string
  code: string
}

export interface SendPasswordResetCodeParam {
  channel: RecoveryChannel
  account: string
  code: string
}

export interface ResetPasswordParam {
  channel: RecoveryChannel
  account: string
  captcha: string
  new_password: string
}
