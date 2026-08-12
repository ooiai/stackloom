import { createAuthApi } from "@ooiai/stackloom-auth/auth-api"
import { createAuthBasicConfig } from "@ooiai/stackloom-auth/auth-headers"
import { STACKLOOM_WEB_AUTH_PROFILE } from "@ooiai/stackloom-auth/client-profile"
import {
  AuthTokenResult,
  del,
  get,
  post,
  put,
} from "@/shared/api/http/client"
import type {
  AccountSigninParam,
  AccountSignupParam,
  AccountSignupResult,
  InviteSignupParam,
  QuerySigninTenantsParam,
  ResetPasswordParam,
  SendPasswordResetCodeParam,
  SendSignupCodeParam,
  SigninTenantOption,
  SwitchTenantAuthParam,
} from "@/features/authentication/api/auth.contracts"

const BASIC_AUTH_CONFIG = createAuthBasicConfig(
  STACKLOOM_WEB_AUTH_PROFILE,
  "auth"
)

const AUTH_SIGNUP_API_PREFIX = "/apiv1/auth/signup"

const sharedAuthApi = createAuthApi(
  { get, post, put, delete: del },
  STACKLOOM_WEB_AUTH_PROFILE
)

export const signinApi = {
  queryTenants: async (params: QuerySigninTenantsParam): Promise<SigninTenantOption[]> =>
    sharedAuthApi.queryTenants(params),
  accountSignin: async (params: AccountSigninParam): Promise<AuthTokenResult> =>
    sharedAuthApi.accountSignin(params),
  switchAccountAuth: async (
    params: SwitchTenantAuthParam
  ): Promise<AuthTokenResult> => {
    return sharedAuthApi.switchAccountAuth(params)
  },
  logout: async (): Promise<void> => {
    await sharedAuthApi.logout()
  },
  sendPasswordResetCode: async (params: SendPasswordResetCodeParam): Promise<void> => {
    await post(`/apiv1/auth/signin/recover/send_code`, params, BASIC_AUTH_CONFIG)
  },
  resetPassword: async (params: ResetPasswordParam): Promise<void> => {
    await post(`/apiv1/auth/signin/recover/reset`, params, BASIC_AUTH_CONFIG)
  },
}

export const signupApi = {
  sendSignupCode: async (params: SendSignupCodeParam): Promise<void> => {
    await post(`${AUTH_SIGNUP_API_PREFIX}/send_code`, params, BASIC_AUTH_CONFIG)
  },
  accountSignup: async (
    params: AccountSignupParam
  ): Promise<AccountSignupResult> => {
    return post(`${AUTH_SIGNUP_API_PREFIX}/account`, params, BASIC_AUTH_CONFIG)
  },
  inviteSignup: async (params: InviteSignupParam): Promise<AccountSignupResult> => {
    return post(`${AUTH_SIGNUP_API_PREFIX}/invite`, params, BASIC_AUTH_CONFIG)
  },
}

export const applyApi = {}

const AUTH_OAUTH_API_PREFIX = "/apiv1/auth/oauth"

export const oauthProviderApi = {
  /** Returns the provider's authorization URL for the browser to navigate to. */
  providerLogin: async (
    provider: string
  ): Promise<{ redirect_url: string }> => {
    return post(`${AUTH_OAUTH_API_PREFIX}/providers/${provider}/login`, {})
  },
  /** Exchange the code+state from the provider callback for session tokens. */
  providerExchange: async (
    provider: string,
    code: string,
    state: string
  ): Promise<AuthTokenResult> => {
    return post(`${AUTH_OAUTH_API_PREFIX}/providers/exchange`, {
      provider,
      code,
      state,
    })
  },
}
