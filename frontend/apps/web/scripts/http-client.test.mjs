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
      envDir: false,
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
    assert.equal(eventSource.url, "https://stackloom.example.test/events?clientId=STACKLOOM_WEB")

    eventSource.onopen?.()
    eventSource.emitMessage('{"kind":"ready"}')

    assert.deepEqual(statuses, ["connecting", "open"])
    assert.deepEqual(messages, [{ kind: "ready" }])

    connection.close()
    assert.deepEqual(statuses, ["connecting", "open", "closed"])
  })

  it("sends the Web client identity headers during automatic token refresh", async () => {
    const requests = []
    const storageValues = new Map()
    const originalLocalStorage = globalThis.window.localStorage
    globalThis.window.localStorage = {
      getItem: (key) => storageValues.get(key) ?? null,
      removeItem: (key) => storageValues.delete(key),
      setItem: (key, value) => storageValues.set(key, value),
    }
    globalThis.__stackloomRefreshRequests = requests
    const refreshVite = await createServer({
      appType: "custom",
      configFile: false,
      envDir: false,
      root: process.cwd(),
      optimizeDeps: { noDiscovery: true },
      plugins: [
        {
          name: "record-refresh-request",
          enforce: "pre",
          resolveId(id) {
            return id === "axios" ? "\0recording-axios" : null
          },
          load(id) {
            if (id !== "\0recording-axios") return null
            return `
              const requestInterceptors = []
              const responseInterceptors = []
              const instance = Object.assign(
                async () => ({}),
                {
                  interceptors: {
                    request: { use: (...args) => requestInterceptors.push(args) },
                    response: { use: (...args) => responseInterceptors.push(args) },
                  },
                  get: async () => ({}),
                  post: async (url, data, config) => {
                    globalThis.__stackloomRefreshRequests.push({ url, data, config })
                    return {
                      access_token: "new-access",
                      expires_at: 900,
                      refresh_token: "new-refresh",
                      refresh_expires_at: 1296000,
                    }
                  },
                  put: async () => ({}),
                  delete: async () => ({}),
                },
              )
              const axios = {
                create: () => instance,
                isCancel: () => false,
                CancelToken: class CancelToken {
                  constructor(executor) { executor(() => {}) }
                },
              }
              export default axios
            `
          },
        },
      ],
      resolve: { alias: { "@": path.join(process.cwd(), "src") } },
      server: { hmr: false, middlewareMode: true, ws: false },
      ssr: { noExternal: ["axios"] },
    })

    try {
      const persistedState = await refreshVite.ssrLoadModule(
        "/src/shared/lib/persisted-state/persisted-state.ts"
      )
      persistedState.setStorageItem(
        "token",
        JSON.stringify({
          access_token: "old-access",
          expires_at: 900,
          refresh_token: "old-refresh",
          refresh_expires_at: 1296000,
        }),
        1296000
      )
      const refreshClient = await refreshVite.ssrLoadModule(
        "/src/shared/api/http/client.ts"
      )

      for (const facadeExport of [
        "get",
        "post",
        "put",
        "del",
        "upload",
        "download",
        "path",
        "createSSE",
        "sse",
        "getStoreToken",
        "refreshToken",
      ]) {
        assert.equal(typeof refreshClient[facadeExport], "function", facadeExport)
      }
      assert.deepEqual(refreshClient.getStoreToken(), {
        access_token: "old-access",
        expires_at: 900,
        refresh_token: "old-refresh",
        refresh_expires_at: 1296000,
      })
      assert.equal(persistedState.getStorageItem("token"), null)
      assert.equal(
        persistedState.getStorageItem("stackloom:web:token"),
        JSON.stringify({
          access_token: "old-access",
          expires_at: 900,
          refresh_token: "old-refresh",
          refresh_expires_at: 1296000,
        })
      )
      assert.equal(await refreshClient.refreshToken(), "new-access")
      assert.deepEqual(requests, [
        {
          url: "/apiv1/auth/signin/refresh_token",
          data: {
            access_token: "old-access",
            refresh_token: "old-refresh",
          },
          config: {
            headers: {
              Authorization:
                "Basic YzNSaFkydHNiMjl0WDNkbFlqbzZjbVZtY21WemFGOTBiMnRsYmc9PQ==",
              "X-Client-ID": "STACKLOOM_WEB",
              Scope: "STACKLOOM_WEB",
            },
            skipErrorHandler: true,
          },
        },
      ])
    } finally {
      await refreshVite.close()
      globalThis.window.localStorage = originalLocalStorage
      delete globalThis.__stackloomRefreshRequests
    }
  })
})
