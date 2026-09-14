import { createAuthApi } from "@ooiai/stackloom-auth/auth-api"
import { createAuthBasicConfig } from "@ooiai/stackloom-auth/auth-headers"
import { STACKLOOM_H5_AUTH_PROFILE } from "@ooiai/stackloom-auth/client-profile"
import type { TokenStore } from "@ooiai/stackloom-auth/token-store"
import type { AuthTokenResult } from "@ooiai/stackloom-auth"
import {
  createHttpClient,
  type HttpClient,
  type HttpErrorHandler,
} from "@ooiai/stackloom-http"

import {
  resolvePublicRuntimeConfig,
  type StackLoomH5PublicEnv,
} from "../config/runtime-config.ts"

export interface CaptchaSliderConfig {
  enabled: boolean
  provider: string
}

export interface CaptchaSliderPayload {
  account: string
  code: string
}

export interface H5RuntimeOptions {
  tokenStore: TokenStore
  env?: StackLoomH5PublicEnv
  onAuthenticationLost?(): void
  getSessionVersion?(): number
  refreshTokens?(token: AuthTokenResult, version: number): boolean
}

export function createH5Runtime({
  tokenStore,
  env = import.meta.env ?? {},
  onAuthenticationLost,
  getSessionVersion,
  refreshTokens,
}: H5RuntimeOptions) {
  const config = resolvePublicRuntimeConfig(env)
  let requestId: string | undefined
  let errorHandler: HttpErrorHandler = (error) => {
    console.error("H5 API error", {
      code: error.code,
      kind: error.kind,
      method: error.method,
      status: error.status,
      url: error.url,
    })
  }

  const http = createHttpClient({
    baseURL: config.baseUrl,
    signatureKey: config.signatureKey,
    profile: STACKLOOM_H5_AUTH_PROFILE,
    authentication: {
      getSessionVersion,
      getAccessToken: () => tokenStore.get()?.access_token,
      refreshAccessToken: async () => {
        const version = getSessionVersion?.() ?? 0
        const token = tokenStore.get()
        if (!token?.refresh_token) return null

        const refreshed = await createAuthApi(
          http,
          STACKLOOM_H5_AUTH_PROFILE,
        ).refreshToken(
          {
            access_token: token.access_token,
            refresh_token: token.refresh_token,
          },
          { skipErrorHandler: true },
        )
        if (!refreshed.access_token || !refreshed.refresh_token) return null
        if (refreshTokens) {
          if (!refreshTokens(refreshed, version)) return null
        } else tokenStore.set(refreshed)
        return refreshed.access_token
      },
      clearAuthentication: () => tokenStore.clear(),
    },
    getRequestId: () => {
      requestId ??=
        globalThis.crypto?.randomUUID?.() ??
        `h5-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
      return requestId
    },
    onAuthenticationLost,
    onError: (error, cause) => errorHandler(error, cause),
  })

  return {
    authApi: createAuthApi(http, STACKLOOM_H5_AUTH_PROFILE),
    http,
    setErrorHandler(handler: HttpErrorHandler) {
      errorHandler = handler
    },
  }
}

export function createH5CaptchaApi(http: HttpClient) {
  const config = createAuthBasicConfig(STACKLOOM_H5_AUTH_PROFILE, "auth")

  return {
    getConfig: () =>
      http.get<CaptchaSliderConfig>(
        "/apiv1/sys/captcha/slider/config",
        undefined,
        config,
      ),
    verify: (payload: CaptchaSliderPayload) =>
      http.post<{ success: boolean }>(
        "/apiv1/sys/captcha/slider",
        payload,
        config,
      ),
  }
}
