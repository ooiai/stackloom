import assert from "node:assert/strict"
import path from "node:path"
import { after, before, describe, it } from "node:test"

import { createServer } from "vite"

class FakeEventSource {
  static instances = []

  readyState = 1
  onerror = null
  onmessage = null
  onopen = null

  constructor(url) {
    this.url = url
    FakeEventSource.instances.push(this)
  }

  close() {
    this.readyState = 2
  }

  emitMessage(data) {
    this.onmessage?.({ data })
  }
}

describe("HTTP SSE transport", () => {
  let vite
  let httpClient

  before(async () => {
    globalThis.window = {
      location: { origin: "https://stackloom.example.test" },
      localStorage: {
        getItem: () => null,
        removeItem: () => {},
        setItem: () => {},
      },
    }
    globalThis.EventSource = FakeEventSource
    vite = await createServer({
      appType: "custom",
      configFile: false,
      root: process.cwd(),
      optimizeDeps: { noDiscovery: true },
      resolve: { alias: { "@": path.join(process.cwd(), "src") } },
      server: { hmr: false, middlewareMode: true, ws: false },
    })
    httpClient = await vite.ssrLoadModule("/src/shared/api/http/client.ts")
  })

  after(async () => {
    await vite?.close()
    delete globalThis.EventSource
    delete globalThis.window
  })

  it("reports connection state and forwards parsed messages", async () => {
    const statuses = []
    const messages = []
    const connection = httpClient.createSSE("/events", (message) => {
      messages.push(message)
    }, {
      onStatusChange: (status) => statuses.push(status),
    })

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
