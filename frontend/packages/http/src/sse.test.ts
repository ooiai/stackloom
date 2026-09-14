import assert from "node:assert/strict"
import test from "node:test"

import { createSseTransport } from "./sse.ts"

class FakeEventSource {
  static readonly CLOSED = 2
  static instances: FakeEventSource[] = []

  readyState = 1
  onerror: (() => void) | null = null
  onmessage: ((event: { data: string }) => void) | null = null
  onopen: (() => void) | null = null
  readonly url: string

  constructor(url: string) {
    this.url = url
    FakeEventSource.instances.push(this)
  }

  close() {
    this.readyState = FakeEventSource.CLOSED
  }

  emitMessage(data: string) {
    this.onmessage?.({ data })
  }
}

async function withSseGlobals<T>(callback: () => Promise<T>): Promise<T> {
  const windowDescriptor = Object.getOwnPropertyDescriptor(globalThis, "window")
  const eventSourceDescriptor = Object.getOwnPropertyDescriptor(
    globalThis,
    "EventSource"
  )
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { location: { origin: "https://stackloom.example.test" } },
  })
  Object.defineProperty(globalThis, "EventSource", {
    configurable: true,
    value: FakeEventSource,
  })
  FakeEventSource.instances = []

  try {
    return await callback()
  } finally {
    if (windowDescriptor) {
      Object.defineProperty(globalThis, "window", windowDescriptor)
    } else {
      delete (globalThis as { window?: Window }).window
    }
    if (eventSourceDescriptor) {
      Object.defineProperty(globalThis, "EventSource", eventSourceDescriptor)
    } else {
      delete (globalThis as { EventSource?: typeof EventSource }).EventSource
    }
  }
}

test("reports connection state and forwards parsed messages", async () => {
  await withSseGlobals(async () => {
    const statuses: string[] = []
    const messages: unknown[] = []
    const transport = createSseTransport({
      getAccessToken: () => undefined,
      refreshAccessToken: async () => null,
      onAuthenticationLost: () => {},
    })
    const connection = transport.createSSE(
      "/events",
      (message) => messages.push(message),
      { onStatusChange: (status) => statuses.push(status) }
    )

    await connection.start()
    const eventSource = FakeEventSource.instances.at(-1)
    assert.ok(eventSource)
    assert.equal(eventSource.url, "https://stackloom.example.test/events")

    eventSource.onopen?.()
    eventSource.emitMessage('{"kind":"ready"}')
    assert.deepEqual(statuses, ["connecting", "open"])
    assert.deepEqual(messages, [{ kind: "ready" }])

    connection.close()
    assert.deepEqual(statuses, ["connecting", "open", "closed"])
  })
})

test("both stream APIs use the configured API origin and client namespace", async () => {
  await withSseGlobals(async () => {
    let token = "old-token"
    const transport = createSseTransport({
      baseURL: "https://api.example.test",
      clientId: "STACKLOOM_WEB",
      getAccessToken: () => token,
      refreshAccessToken: async () => { token = "new-token"; return token },
      onAuthenticationLost: () => {},
    })
    const connection = transport.createSSE("/events?filter=unread", () => {})
    await connection.start()
    const first = FakeEventSource.instances.at(-1)!
    const target = new URL(first.url)
    assert.equal(target.origin, "https://api.example.test")
    assert.equal(target.searchParams.get("filter"), "unread")
    assert.equal(target.searchParams.get("clientId"), "STACKLOOM_WEB")
    first.emitMessage('{"code":400008}')
    await new Promise((resolve) => setTimeout(resolve, 0))
    const renewed = new URL(FakeEventSource.instances.at(-1)!.url)
    assert.equal(renewed.searchParams.get("accessToken"), "new-token")
    assert.equal(renewed.searchParams.get("clientId"), "STACKLOOM_WEB")
    connection.close()
    const legacy = transport.sse("/events", () => {})
    const legacySource = FakeEventSource.instances.at(-1)!
    assert.equal(new URL(legacySource.url).origin, "https://api.example.test")
    assert.equal(new URL(legacySource.url).searchParams.get("clientId"), "STACKLOOM_WEB")
    legacySource.onopen?.()
    await legacy
    legacy.safeClose()
  })
})

test("refreshes and reconnects an expired authenticated stream", async () => {
  await withSseGlobals(async () => {
    let accessToken = "old-access"
    let refreshCalls = 0
    const transport = createSseTransport({
      getAccessToken: () => accessToken,
      refreshAccessToken: async () => {
        refreshCalls += 1
        accessToken = "fresh-access"
        return accessToken
      },
      onAuthenticationLost: () => {},
    })
    const connection = transport.createSSE("/events", () => {})

    await connection.start()
    const expiredSource = FakeEventSource.instances.at(-1)
    assert.ok(expiredSource)
    assert.equal(
      expiredSource.url,
      "https://stackloom.example.test/events?accessToken=old-access"
    )
    expiredSource.emitMessage('{"code":400008}')
    await new Promise((resolve) => setTimeout(resolve, 0))

    assert.equal(refreshCalls, 1)
    assert.equal(FakeEventSource.instances.length, 2)
    assert.equal(
      FakeEventSource.instances[1]?.url,
      "https://stackloom.example.test/events?accessToken=fresh-access"
    )
  })
})

test("invokes the injected auth-lost callback when stream refresh fails", async () => {
  await withSseGlobals(async () => {
    let authLostCalls = 0
    const transport = createSseTransport({
      getAccessToken: () => "expired-access",
      refreshAccessToken: async () => null,
      onAuthenticationLost: () => {
        authLostCalls += 1
      },
    })
    const connection = transport.createSSE("/events", () => {})

    await connection.start()
    FakeEventSource.instances.at(-1)?.emitMessage('{"code":401}')
    await new Promise((resolve) => setTimeout(resolve, 0))

    assert.equal(authLostCalls, 1)
  })
})
