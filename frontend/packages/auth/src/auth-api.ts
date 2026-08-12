import type {
  HttpClient,
  HttpRequestConfig,
} from "@ooiai/stackloom-http"

import type { AuthClientProfile } from "./client-profile.ts"
import {
  createAuthBasicConfig,
  createAuthClientHeaders,
} from "./auth-headers.ts"
import type {
  AccountSigninParam,
  AuthTokenResult,
  QuerySigninTenantsParam,
  RefreshTokenParam,
  SigninTenantOption,
  SwitchTenantAuthParam,
} from "./contracts.ts"

const AUTH_SIGNIN_API_PREFIX = "/apiv1/auth/signin"

function mergeRequestConfig(
  base: HttpRequestConfig,
  override?: HttpRequestConfig
): HttpRequestConfig {
  return {
    ...base,
    ...override,
    headers: {
      ...base.headers,
      ...override?.headers,
    },
  }
}

export function createAuthApi(
  http: HttpClient,
  profile: AuthClientProfile
) {
  return {
    queryTenants: async (
      params: QuerySigninTenantsParam
    ): Promise<SigninTenantOption[]> =>
      http.post(
        `${AUTH_SIGNIN_API_PREFIX}/tenants`,
        params,
        createAuthBasicConfig(profile, "auth")
      ),
    accountSignin: async (
      params: AccountSigninParam
    ): Promise<AuthTokenResult> =>
      http.post(
        `${AUTH_SIGNIN_API_PREFIX}/account`,
        params,
        createAuthBasicConfig(profile, "auth")
      ),
    switchAccountAuth: async (
      params: SwitchTenantAuthParam
    ): Promise<AuthTokenResult> =>
      http.post(`${AUTH_SIGNIN_API_PREFIX}/switch_account_auth`, params, {
        headers: createAuthClientHeaders(profile),
      }),
    refreshToken: async (
      params: RefreshTokenParam,
      config?: HttpRequestConfig
    ): Promise<AuthTokenResult> =>
      http.post(
        `${AUTH_SIGNIN_API_PREFIX}/refresh_token`,
        params,
        mergeRequestConfig(
          createAuthBasicConfig(profile, "refresh"),
          config
        )
      ),
    logout: async (): Promise<void> => {
      await http.post(`${AUTH_SIGNIN_API_PREFIX}/logout`, {}, {
        headers: createAuthClientHeaders(profile),
      })
    },
  }
}
