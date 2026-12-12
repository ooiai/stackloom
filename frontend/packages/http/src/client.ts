import axios, {
  AxiosHeaders,
  type AxiosInstance,
  type AxiosRequestHeaders,
  type AxiosResponse,
  type Canceler,
  type InternalAxiosRequestConfig,
} from "axios"

import type {
  DownloadOptions,
  HttpErrorHandler,
  HttpRequestConfig,
  HttpRuntime,
  HttpRuntimeClient,
  NormalizedHttpError,
  PathParams,
  UploadOptions,
} from "./contracts.ts"
import { getEncodedDeviceInfo } from "./device-info.ts"
import {
  decryptResponseData,
  encryptRequestData,
  isEncryptedRequestData,
} from "./request-crypto.ts"
import { createRefreshCoordinator } from "./refresh-coordinator.ts"
import { signRequest } from "./request-signing.ts"
import { createSseTransport } from "./sse.ts"

const TOKEN_EXPIRED = 400008

export const ContentType = {
  json: "application/json",
  stream: "text/event-stream",
  audio: "audio/mpeg",
  form: "application/x-www-form-urlencoded; charset=UTF-8",
  download: "application/octet-stream",
  upload: "multipart/form-data",
} as const

type RuntimeRequestConfig = InternalAxiosRequestConfig & {
  _stackloomSessionVersion?: number
  _stackloomOriginalData?: unknown
  _stackloomRetry?: boolean
  cancelPrevious?: boolean
  skipErrorHandler?: boolean
}

function requestKey(config: HttpRequestConfig): string {
  return [
    config.method,
    config.url,
    JSON.stringify(config.params),
    JSON.stringify(config.data),
  ].join("&")
}

function responseData(response: AxiosResponse | undefined): unknown {
  if (!response) return undefined
  if (response.config.responseType === "blob") return response
  if (isEncryptedRequestData(response.data)) {
    return decryptResponseData(response.data)
  }
  return response.data
}

export function normalizeHttpError(
  cause: unknown,
  kind?: NormalizedHttpError["kind"]
): NormalizedHttpError {
  if (!axios.isAxiosError(cause)) {
    return {
      kind: kind ?? "request",
      message: cause instanceof Error ? cause.message : "HTTP request failed",
    }
  }

  const data = cause.response?.data as
    | {
        code?: unknown
        data?: unknown
        error_key?: unknown
        message?: unknown
      }
    | undefined
  return {
    kind: kind ?? (cause.response ? "response" : cause.request ? "network" : "request"),
    ...(typeof cause.response?.status === "number"
      ? { status: cause.response.status }
      : {}),
    ...(typeof data?.code === "number" ? { code: data.code } : {}),
    message:
      typeof data?.message === "string" ? data.message : cause.message,
    ...(typeof data?.error_key === "string"
      ? { errorKey: data.error_key }
      : {}),
    ...(data && "data" in data ? { data: data.data } : {}),
    ...(cause.config?.url ? { url: cause.config.url } : {}),
    ...(cause.config?.method ? { method: cause.config.method } : {}),
  }
}

function usesBasicAuthentication(config: RuntimeRequestConfig): boolean {
  return String(config.headers.get("Authorization") ?? "").startsWith(
    "Basic "
  )
}

export function createHttpClient(runtime: HttpRuntime): HttpRuntimeClient {
  const now = runtime.now ?? Date.now
  const instance: AxiosInstance = axios.create({
    baseURL: runtime.baseURL,
    timeout: 180_000,
    headers: { "Content-Type": ContentType.json },
    withCredentials: true,
    responseType: "arraybuffer",
    ...runtime.axiosConfig,
  })
  const pendingRequests = new Map<string, Canceler>()
  let errorHandler = runtime.onError

  const authenticationLost = async () => {
    runtime.authentication.clearAuthentication()
    await runtime.onAuthenticationLost?.()
  }
  const sessionVersion = () => runtime.authentication.getSessionVersion?.() ?? 0
  let refreshVersion = sessionVersion()
  const makeRefresh = (version: number) => createRefreshCoordinator(
    runtime.authentication.refreshAccessToken,
    () => { if (version === sessionVersion()) return authenticationLost() }
  )
  let coordinatedRefresh = makeRefresh(refreshVersion)
  const refreshAccessToken = () => {
    if (refreshVersion !== sessionVersion()) {
      refreshVersion = sessionVersion()
      coordinatedRefresh = makeRefresh(refreshVersion)
    }
    return coordinatedRefresh()
  }
  const assertCurrentSession = (config?: RuntimeRequestConfig) => {
    if (config?._stackloomSessionVersion !== undefined && config._stackloomSessionVersion !== sessionVersion()) {
      throw new axios.CanceledError("Session changed")
    }
  }

  const cancelPendingRequest = (key: string) => {
    pendingRequests.get(key)?.()
    pendingRequests.delete(key)
  }

  instance.interceptors.request.use((request) => {
    const config = request as RuntimeRequestConfig
    assertCurrentSession(config)
    config._stackloomSessionVersion = sessionVersion()
    if (config.cancelPrevious) {
      const key = requestKey(config)
      cancelPendingRequest(key)
      config.cancelToken = new axios.CancelToken((cancel) => {
        pendingRequests.set(key, cancel)
      })
    }

    const requestId = runtime.getRequestId()
    const accessToken = runtime.authentication.getAccessToken()
    if (accessToken && !config.headers.has("Authorization")) {
      config.headers.set("Authorization", `Bearer ${accessToken}`)
    }
    if (!config.headers.has("Scope")) {
      config.headers.set("Scope", runtime.profile.scope)
    }

    if (!("_stackloomOriginalData" in config)) {
      config._stackloomOriginalData = config.data
    }
    const originalData = config._stackloomOriginalData
    const timestamp = Math.floor(now() / 1000)
    const method = config.method?.toUpperCase() || "GET"
    const uri = config.url || ""
    const params = (config.params ?? {}) as Record<string, unknown>
    const body = originalData ? JSON.stringify(originalData) : ""
    const deviceEncryptionKey = accessToken || requestId
    const { deviceInfo, encoded } = getEncodedDeviceInfo(
      deviceEncryptionKey,
      now()
    )
    config.headers.set("X-Device-Info", JSON.stringify(deviceInfo))
    config.headers.set(
      "X-Signature",
      signRequest(timestamp, method, uri, body, params, runtime.signatureKey)
    )
    config.headers.set("X-Timestamp", String(timestamp))
    config.headers.set("X-Device-ID", encoded)
    config.headers.set("X-Client-ID", runtime.profile.clientId)
    config.headers.set("X-REQ-ID", requestId)

    const skipEncryption =
      config.headers.get("X-Skip-Encrypt") === "1" ||
      (typeof FormData !== "undefined" && originalData instanceof FormData) ||
      (typeof Blob !== "undefined" && originalData instanceof Blob)
    config.headers.delete("X-Skip-Encrypt")
    if (!skipEncryption && originalData !== undefined) {
      config.data = encryptRequestData(originalData, deviceEncryptionKey)
    }
    return config
  })

  instance.interceptors.response.use(
    async (response) => {
      assertCurrentSession(response.config as RuntimeRequestConfig)
      pendingRequests.delete(requestKey(response.config))
      try {
        return responseData(response) as AxiosResponse
      } catch (decodeError: unknown) {
        if (!(response.config as RuntimeRequestConfig).skipErrorHandler) {
          await errorHandler?.(
            normalizeHttpError(decodeError, "decode"),
            decodeError
          )
        }
        throw decodeError
      }
    },
    async (cause: unknown) => {
      if (axios.isCancel(cause)) throw cause
      if (!axios.isAxiosError(cause)) {
        await errorHandler?.(normalizeHttpError(cause), cause)
        throw cause
      }

      const originalRequest = cause.config as RuntimeRequestConfig | undefined
      assertCurrentSession(originalRequest)
      if (originalRequest) pendingRequests.delete(requestKey(originalRequest))

      try {
        if (cause.response) cause.response.data = responseData(cause.response)
      } catch (decodeError: unknown) {
        if (!originalRequest?.skipErrorHandler) {
          await errorHandler?.(
            normalizeHttpError(decodeError, "decode"),
            decodeError
          )
        }
        throw cause
      }

      const errorData = cause.response?.data as { code?: unknown } | undefined
      const code = errorData?.code ?? cause.response?.status
      if (
        code === TOKEN_EXPIRED &&
        originalRequest &&
        !originalRequest._stackloomRetry &&
        !usesBasicAuthentication(originalRequest)
      ) {
        originalRequest._stackloomRetry = true
        let newToken: string | null
        try {
          newToken = await refreshAccessToken()
        } catch {
          throw cause
        }
        if (!newToken) throw cause
        assertCurrentSession(originalRequest)

        originalRequest.headers.set("Authorization", `Bearer ${newToken}`)
        return instance(originalRequest)
      }

      if (!originalRequest?.skipErrorHandler) {
        await errorHandler?.(normalizeHttpError(cause), cause)
      }
      throw cause
    }
  )

  // The response interceptor unwraps JSON payloads before Axios resolves.
  const payload = <T>(request: Promise<unknown>) => request as Promise<T>

  const get = async <T>(
    url: string,
    params?: unknown,
    config?: HttpRequestConfig
  ): Promise<T> =>
    payload<T>(instance.get(url, {
      params,
      ...config,
      headers: AxiosHeaders.from({
        "Content-Type": ContentType.json,
        ...(config?.headers as AxiosRequestHeaders | undefined),
      }),
    }))

  const post = async <T>(
    url: string,
    data?: unknown,
    config?: HttpRequestConfig
  ): Promise<T> => payload<T>(instance.post(url, data, config))

  const put = async <T>(
    url: string,
    data?: unknown,
    config?: HttpRequestConfig
  ): Promise<T> => payload<T>(instance.put(url, data, config))

  const del = async <T>(
    url: string,
    params?: unknown,
    config?: HttpRequestConfig
  ): Promise<T> => payload<T>(instance.delete(url, { params, ...config }))

  const sseTransport = createSseTransport({
    baseURL: runtime.baseURL,
    clientId: runtime.profile.clientId,
    getAccessToken: runtime.authentication.getAccessToken,
    refreshAccessToken,
    onAuthenticationLost: () => {},
  })

  return {
    get,
    post,
    put,
    delete: del,
    upload: async <T>(
      url: string,
      file: File | Blob,
      options: UploadOptions = {}
    ): Promise<T> => {
      const formData = new FormData()
      formData.append("file", file)
      return payload<T>(instance.post(url, formData, {
        ...options,
        headers: {
          "Content-Type": ContentType.upload,
          "X-Skip-Encrypt": "1",
          ...options.headers,
        },
        onUploadProgress: (event) => options.onProgress?.(event),
      }))
    },
    download: async (
      url: string,
      options: DownloadOptions = {}
    ): Promise<void> => {
      const response = await instance.get<Blob, AxiosResponse<Blob>>(url, {
        ...options,
        responseType: "blob",
        headers: {
          "Content-Type": ContentType.download,
          ...options.headers,
        },
        onDownloadProgress: (event) => options.onProgress?.(event),
      })
      const downloadUrl = window.URL.createObjectURL(response.data)
      const link = document.createElement("a")
      link.href = downloadUrl
      link.download = options.filename || "download"
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(downloadUrl)
    },
    path: async <T>(
      url: string,
      pathParams: PathParams,
      config?: HttpRequestConfig
    ): Promise<T> => {
      let resolvedPath = url
      for (const [key, value] of Object.entries(pathParams)) {
        resolvedPath = resolvedPath.replace(`:${key}`, String(value))
      }
      return payload<T>(instance.get(resolvedPath, config))
    },
    cancelAllRequests: () => {
      pendingRequests.forEach((cancel) => cancel())
      pendingRequests.clear()
    },
    refreshAccessToken,
    createSSE: sseTransport.createSSE,
    sse: sseTransport.sse,
    setErrorHandler: (handler?: HttpErrorHandler) => {
      errorHandler = handler
    },
  }
}
