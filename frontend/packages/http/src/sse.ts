import type {
  SSECallback,
  SSEConnection,
  SSEStatus,
} from "./contracts.ts"

const TOKEN_EXPIRED = 400008

export interface SseAuthenticationRuntime {
  baseURL?: string
  clientId?: string
  getAccessToken(): string | undefined
  refreshAccessToken(): Promise<string | null>
  onAuthenticationLost(): void | Promise<void>
}

function parseEventData(data: string): unknown {
  try {
    return JSON.parse(data) as unknown
  } catch {
    return data
  }
}

function isExpiredTokenPayload(data: unknown): boolean {
  if (!data || typeof data !== "object" || !("code" in data)) return false
  const code = (data as { code?: unknown }).code
  return code === 401 || code === TOKEN_EXPIRED
}

export function createSseTransport(runtime: SseAuthenticationRuntime) {
  const streamUrl = (url: string) => {
    const target = new URL(url, runtime.baseURL || window.location.origin)
    const accessToken = runtime.getAccessToken()
    if (accessToken) target.searchParams.set("accessToken", accessToken)
    if (runtime.clientId) target.searchParams.set("clientId", runtime.clientId)
    return target.toString()
  }
  const reconnectAfterRefresh = async (
    closed: () => boolean,
    connect: () => Promise<void>
  ) => {
    let newToken: string | null
    try {
      newToken = await runtime.refreshAccessToken()
    } catch {
      await runtime.onAuthenticationLost()
      return false
    }
    if (newToken && !closed()) {
      await connect()
      return true
    }
    if (!newToken) await runtime.onAuthenticationLost()
    return false
  }

  const sse = (
    url: string,
    callback: SSECallback
  ): Promise<EventSource> & { safeClose(): void } => {
    let eventSource: EventSource | null = null
    let closed = false
    let resolved = false
    let resolveConnection: (source: EventSource) => void
    const connection = new Promise<EventSource>((resolve) => {
      resolveConnection = resolve
    }) as Promise<EventSource> & { safeClose(): void }

    const connect = async () => {
      eventSource = new EventSource(streamUrl(url))
      eventSource.onopen = () => {
        if (!resolved) {
          resolved = true
          resolveConnection(eventSource!)
        }
      }
      eventSource.onmessage = async (event) => {
        if (closed) return
        const data = parseEventData(event.data)
        if (isExpiredTokenPayload(data)) {
          eventSource?.close()
          await reconnectAfterRefresh(() => closed, connect)
          return
        }
        callback(data)
      }
      eventSource.onerror = async () => {
        if (closed || eventSource?.readyState !== EventSource.CLOSED) return
        eventSource.close()
        await reconnectAfterRefresh(() => closed, connect)
      }
    }

    connection.safeClose = () => {
      closed = true
      eventSource?.close()
    }
    void connect()
    return connection
  }

  const createSSE = (
    url: string,
    callback: SSECallback,
    options?: { onStatusChange?: (status: SSEStatus) => void }
  ): SSEConnection => {
    let eventSource: EventSource | null = null
    let closed = false
    const notifyStatus = (status: SSEStatus) => {
      options?.onStatusChange?.(status)
    }

    const connect = async (): Promise<void> => {
      notifyStatus("connecting")
      eventSource = new EventSource(streamUrl(url))
      eventSource.onopen = () => notifyStatus("open")
      eventSource.onmessage = async (event) => {
        if (closed) return
        const data = parseEventData(event.data)
        if (isExpiredTokenPayload(data)) {
          eventSource?.close()
          const reconnected = await reconnectAfterRefresh(
            () => closed,
            connect
          )
          if (!reconnected) notifyStatus("closed")
          return
        }
        callback(data)
      }
      eventSource.onerror = async () => {
        if (closed) return
        notifyStatus("error")
        if (eventSource?.readyState !== EventSource.CLOSED) return
        eventSource.close()
        const reconnected = await reconnectAfterRefresh(() => closed, connect)
        if (!reconnected) notifyStatus("closed")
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
        eventSource = null
        notifyStatus("closed")
      },
      getInstance: () => eventSource,
    }
  }

  return { createSSE, sse }
}
