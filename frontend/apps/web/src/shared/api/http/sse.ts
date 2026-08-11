import { BizErrorCode } from "./status"

export interface SSECallback {
  (data: unknown): void
}

export type SSEStatus = "connecting" | "open" | "closed" | "error"

interface SSEAuthRuntime {
  clearAuthentication: () => void
  getAccessToken: () => string | undefined
  refreshToken: () => Promise<string | null>
}

function parseEventData(data: string) {
  try {
    return JSON.parse(data) as unknown
  } catch {
    return data
  }
}

function isExpiredTokenPayload(data: unknown) {
  if (!data || typeof data !== "object" || !("code" in data)) {
    return false
  }
  const code = (data as { code?: unknown }).code
  return code === 401 || code === BizErrorCode.TOKEN_EXPIRED
}

export function createSseTransport(runtime: SSEAuthRuntime) {
  const sse = (url: string, callback: SSECallback): Promise<EventSource> => {
    let eventSource: EventSource | null = null
    let closed = false
    let resolved = false

    let resolve: (eventSource: EventSource) => void
    const promise = new Promise<EventSource>((resolver) => {
      resolve = resolver
    })

    const connect = async () => {
      const urlObject = new URL(url, window.location.origin)
      const accessToken = runtime.getAccessToken()
      if (accessToken) urlObject.searchParams.set("accessToken", accessToken)

      eventSource = new EventSource(urlObject.toString())
      eventSource.onopen = () => {
        if (!resolved) {
          resolved = true
          resolve(eventSource!)
        }
      }

      eventSource.onmessage = async (event) => {
        if (closed) return
        const data = parseEventData(event.data)
        if (isExpiredTokenPayload(data)) {
          eventSource?.close()
          const newToken = await runtime.refreshToken()
          if (newToken && !closed) {
            await connect()
          } else {
            runtime.clearAuthentication()
          }
          return
        }
        callback(data)
      }

      eventSource.onerror = async () => {
        if (closed || eventSource?.readyState !== EventSource.CLOSED) return
        eventSource.close()
        const newToken = await runtime.refreshToken()
        if (newToken && !closed) {
          await connect()
        } else {
          runtime.clearAuthentication()
        }
      }
    }

    void connect()
    ;(promise as Promise<EventSource> & { safeClose: () => void }).safeClose =
      () => {
        closed = true
        eventSource?.close()
      }

    return promise
  }

  const createSSE = (
    url: string,
    callback: SSECallback,
    options?: { onStatusChange?: (status: SSEStatus) => void }
  ) => {
    let eventSource: EventSource | null = null
    let closed = false

    const notifyStatus = (status: SSEStatus) => {
      options?.onStatusChange?.(status)
    }

    const connect = async (): Promise<void> => {
      notifyStatus("connecting")

      const urlObject = new URL(url, window.location.origin)
      const accessToken = runtime.getAccessToken()
      if (accessToken) urlObject.searchParams.set("accessToken", accessToken)

      eventSource = new EventSource(urlObject.toString())
      eventSource.onopen = () => notifyStatus("open")

      eventSource.onmessage = async (event) => {
        if (closed) return
        const data = parseEventData(event.data)
        if (isExpiredTokenPayload(data)) {
          eventSource?.close()
          const newToken = await runtime.refreshToken()
          if (newToken && !closed) {
            await connect()
          } else {
            notifyStatus("closed")
          }
          return
        }
        callback(data)
      }

      eventSource.onerror = async () => {
        if (closed) return
        notifyStatus("error")
        if (eventSource?.readyState !== EventSource.CLOSED) return

        eventSource.close()
        const newToken = await runtime.refreshToken()
        if (newToken && !closed) {
          await connect()
        } else {
          notifyStatus("closed")
        }
      }
    }

    return {
      start: async () => {
        if (closed || eventSource) return
        await connect()
      },
      close: () => {
        closed = true
        eventSource?.close()
        notifyStatus("closed")
        eventSource = null
      },
      getInstance: () => eventSource,
    }
  }

  return { createSSE, sse }
}
