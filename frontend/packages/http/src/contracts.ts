import type {
  AxiosProgressEvent,
  AxiosRequestConfig,
  CreateAxiosDefaults,
} from "axios"

export interface RequestClientProfile {
  scope: string
  clientId: string
}

export interface HttpAuthenticationRuntime {
  getSessionVersion?(): number
  getAccessToken(): string | undefined
  refreshAccessToken(): Promise<string | null>
  clearAuthentication(): void
}

export interface NormalizedHttpError {
  kind: "response" | "network" | "request" | "decode"
  status?: number
  code?: number
  message: string
  errorKey?: string
  data?: unknown
  url?: string
  method?: string
}

export type HttpErrorHandler = (
  error: NormalizedHttpError,
  cause: unknown
) => void | Promise<void>

export interface HttpRuntime {
  baseURL: string
  signatureKey: string
  profile: RequestClientProfile
  authentication: HttpAuthenticationRuntime
  getRequestId(): string
  onAuthenticationLost?(): void | Promise<void>
  onError?: HttpErrorHandler
  axiosConfig?: CreateAxiosDefaults
  now?: () => number
}

export type HttpRequestConfig = Omit<AxiosRequestConfig, "cancelToken"> & {
  cancelPrevious?: boolean
  skipErrorHandler?: boolean
}

export interface UploadOptions extends HttpRequestConfig {
  onProgress?: (progressEvent: AxiosProgressEvent) => void
}

export interface DownloadOptions extends HttpRequestConfig {
  filename?: string
  onProgress?: (progressEvent: AxiosProgressEvent) => void
}

export interface PathParams {
  [key: string]: string | number
}

export interface ResponseData<T = unknown> {
  code: number
  data: T
  message: string
}

export interface SSECallback {
  (data: unknown): void
}

export type SSEStatus = "connecting" | "open" | "closed" | "error"

export interface SSEConnection {
  start(): Promise<void>
  close(): void
  getInstance(): EventSource | null
}

export interface HttpClient {
  get<T>(url: string, params?: unknown, config?: HttpRequestConfig): Promise<T>
  post<T>(url: string, data?: unknown, config?: HttpRequestConfig): Promise<T>
  put<T>(url: string, data?: unknown, config?: HttpRequestConfig): Promise<T>
  delete<T>(
    url: string,
    params?: unknown,
    config?: HttpRequestConfig
  ): Promise<T>
}

export interface HttpRuntimeClient extends HttpClient {
  upload<T>(
    url: string,
    file: File | Blob,
    options?: UploadOptions
  ): Promise<T>
  download(url: string, options?: DownloadOptions): Promise<void>
  path<T>(
    url: string,
    pathParams: PathParams,
    config?: HttpRequestConfig
  ): Promise<T>
  cancelAllRequests(): void
  refreshAccessToken(): Promise<string | null>
  createSSE(
    url: string,
    callback: SSECallback,
    options?: { onStatusChange?: (status: SSEStatus) => void }
  ): SSEConnection
  sse(url: string, callback: SSECallback): Promise<EventSource> & {
    safeClose(): void
  }
  setErrorHandler(handler?: HttpErrorHandler): void
}
