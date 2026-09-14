"use client"

import { createAuthApi } from "@ooiai/stackloom-auth/auth-api"
import { STACKLOOM_WEB_AUTH_PROFILE } from "@ooiai/stackloom-auth/client-profile"
import type { AuthTokenResult } from "@ooiai/stackloom-auth"
import { webSession } from "./session"
import {
  ContentType,
  createHttpClient,
  type DownloadOptions,
  type HttpErrorHandler,
  type HttpRequestConfig,
  type PathParams,
  type ResponseData,
  type SSECallback,
  type SSEStatus,
  type UploadOptions,
} from "@ooiai/stackloom-http"

import { getDeviceFingerprint } from "./device-fingerprint"
import { defaultHandleAxiosError } from "./errors"
import { PUBLIC_BASE_URL, PUBLIC_SIGNATURE_KEY } from "@/shared/config/constants"
import { redirectToSigninWithCurrentPath } from "@/shared/routing/return-to"

export type {
  AuthTokenResult,
  DownloadOptions,
  HttpRequestConfig,
  PathParams,
  ResponseData,
  SSECallback,
  SSEStatus,
  UploadOptions,
}
export { ContentType }

export const DEFAULT_CONFIG = {
  baseURL: PUBLIC_BASE_URL,
  timeout: 180_000,
  headers: { "Content-Type": ContentType.json },
} as const

const tokenStore = webSession
let errorHandler: HttpErrorHandler = defaultHandleAxiosError

async function requestRefreshToken(): Promise<string | null> {
  const version = webSession.getVersion()
  const storedToken = tokenStore.get()
  if (!storedToken?.refresh_token) return null

  const refreshed = await createAuthApi(
    client,
    STACKLOOM_WEB_AUTH_PROFILE
  ).refreshToken(
    {
      access_token: storedToken.access_token,
      refresh_token: storedToken.refresh_token,
    },
    { skipErrorHandler: true }
  )
  if (!refreshed.access_token || !refreshed.refresh_token) return null

  if (!webSession.refresh(refreshed, version)) return null
  return refreshed.access_token
}

const client = createHttpClient({
  baseURL: PUBLIC_BASE_URL,
  signatureKey: PUBLIC_SIGNATURE_KEY,
  profile: STACKLOOM_WEB_AUTH_PROFILE,
  authentication: {
    getSessionVersion: webSession.getVersion,
    getAccessToken: () => tokenStore.get()?.access_token,
    refreshAccessToken: requestRefreshToken,
    clearAuthentication: () => tokenStore.clear(),
  },
  getRequestId: getDeviceFingerprint,
  onAuthenticationLost: redirectToSigninWithCurrentPath,
  onError: (error, cause) => errorHandler(error, cause),
})

export const setErrorHandler = (handler: HttpErrorHandler) => {
  errorHandler = handler
}

export const getStoreToken = (): AuthTokenResult | null => tokenStore.get()
export const refreshToken = (): Promise<string | null> =>
  client.refreshAccessToken()

export const get = <T = unknown>(
  url: string,
  params?: unknown,
  config?: HttpRequestConfig
): Promise<T> => client.get<T>(url, params, config)

export const post = <T = unknown>(
  url: string,
  data?: unknown,
  config?: HttpRequestConfig
): Promise<T> => client.post<T>(url, data, config)

export const put = <T = unknown>(
  url: string,
  data?: unknown,
  config?: HttpRequestConfig
): Promise<T> => client.put<T>(url, data, config)

export const del = <T = unknown>(
  url: string,
  params?: unknown,
  config?: HttpRequestConfig
): Promise<T> => client.delete<T>(url, params, config)

export const upload = <T = unknown>(
  url: string,
  file: File | Blob,
  options?: UploadOptions
): Promise<T> => client.upload<T>(url, file, options)

export const download = (
  url: string,
  options?: DownloadOptions
): Promise<void> => client.download(url, options)

export const path = <T = unknown>(
  url: string,
  pathParams: PathParams,
  config?: HttpRequestConfig
): Promise<T> => client.path<T>(url, pathParams, config)

export const cancelAllRequests = () => client.cancelAllRequests()
export const createSSE = client.createSSE
export const sse = client.sse
