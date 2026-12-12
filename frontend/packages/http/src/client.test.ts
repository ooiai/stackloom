import assert from "node:assert/strict"
import test from "node:test"

import axios, {
  AxiosError,
  type AxiosAdapter,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios"
import CryptoJS from "crypto-js"
import { deflate, inflate } from "pako"

import {
  createHttpClient,
  type HttpRuntime,
  type NormalizedHttpError,
} from "./index.ts"

const TOKEN_EXPIRED = 400008

test("an old identity response never reaches the new identity", async () => {
  let version = 0
  const entered = Promise.withResolvers<void>()
  const released = Promise.withResolvers<void>()
  const client = createHttpClient(runtime(async (config) => {
    entered.resolve()
    await released.promise
    return response(config, { owner: "old" })
  }, {
    authentication: {
      getSessionVersion: () => version,
      getAccessToken: () => "token",
      clearAuthentication: () => { throw new Error("must not clear new identity") },
      refreshAccessToken: async () => null,
    },
  }))
  const result = client.get("/old").catch((error: unknown) => error)
  await entered.promise
  version += 1
  released.resolve()
  assert.equal(axios.isCancel(await result), true)
})

test("a delayed failed refresh cannot clear or redirect the next identity", async () => {
  let version = 0
  let clears = 0
  let redirects = 0
  const entered = Promise.withResolvers<void>()
  const released = Promise.withResolvers<void>()
  const client = createHttpClient(runtime(async (config) => {
    rejectResponse(config, { code: TOKEN_EXPIRED, message: "expired" })
  }, {
    authentication: {
      getSessionVersion: () => version,
      getAccessToken: () => "token",
      clearAuthentication: () => { clears += 1 },
      refreshAccessToken: async () => {
        entered.resolve()
        await released.promise
        return null
      },
    },
    onAuthenticationLost: () => { redirects += 1 },
  }))
  const result = client.get("/old").catch((error: unknown) => error)
  await entered.promise
  version += 1
  released.resolve()
  await result
  assert.equal(clears, 0)
  assert.equal(redirects, 0)
})

function encryptedResponse(value: unknown): Uint8Array {
  const key = CryptoJS.enc.Hex.parse("00112233445566778899aabbccddeeff")
  const iv = CryptoJS.enc.Hex.parse("ffeeddccbbaa99887766554433221100")
  const encrypted = CryptoJS.AES.encrypt(JSON.stringify(value), key, {
    iv,
    mode: CryptoJS.mode.CBC,
    padding: CryptoJS.pad.Pkcs7,
  })
  return deflate(
    `${key.toString(CryptoJS.enc.Hex)}:${iv.toString(CryptoJS.enc.Hex)}:${encrypted.ciphertext.toString(CryptoJS.enc.Hex)}`
  )
}

function decryptRequest(data: unknown): unknown {
  assert.ok(data instanceof Uint8Array || data instanceof ArrayBuffer)
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data)
  const [keyHex, ivHex, encryptedHex] = inflate(bytes, {
    toText: true,
  }).split(":")
  const decrypted = CryptoJS.AES.decrypt(
    CryptoJS.lib.CipherParams.create({
      ciphertext: CryptoJS.enc.Hex.parse(encryptedHex),
    }),
    CryptoJS.enc.Hex.parse(keyHex),
    {
      iv: CryptoJS.enc.Hex.parse(ivHex),
      mode: CryptoJS.mode.CBC,
      padding: CryptoJS.pad.Pkcs7,
    }
  )
  return JSON.parse(decrypted.toString(CryptoJS.enc.Utf8)) as unknown
}

function response(
  config: InternalAxiosRequestConfig,
  data: unknown,
  status = 200
): AxiosResponse {
  return {
    config,
    data: encryptedResponse(data),
    headers: {},
    status,
    statusText: status === 200 ? "OK" : "Unauthorized",
  }
}

function rawResponse(
  config: InternalAxiosRequestConfig,
  data: unknown,
  status = 200
): AxiosResponse {
  return {
    config,
    data,
    headers: {},
    status,
    statusText: status === 200 ? "OK" : "Error",
  }
}

function rejectResponse(
  config: InternalAxiosRequestConfig,
  data: unknown,
  status = 401
): never {
  const result = response(config, data, status)
  throw new AxiosError(
    "request failed",
    AxiosError.ERR_BAD_REQUEST,
    config,
    undefined,
    result
  )
}

async function withBrowserGlobals<T>(callback: () => Promise<T>): Promise<T> {
  const windowDescriptor = Object.getOwnPropertyDescriptor(globalThis, "window")
  const navigatorDescriptor = Object.getOwnPropertyDescriptor(
    globalThis,
    "navigator"
  )
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      location: { origin: "https://stackloom.example.test" },
      screen: {
        width: 1440,
        height: 900,
        availWidth: 1400,
        availHeight: 860,
        colorDepth: 24,
        pixelDepth: 24,
      },
    },
  })
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: {
      userAgent: "StackLoom Test Agent",
      platform: "TestOS",
      deviceMemory: 8,
      hardwareConcurrency: 4,
      language: "en-US",
      appName: "Netscape",
      appVersion: "1",
      appCodeName: "Mozilla",
      product: "Gecko",
      productSub: "20030107",
    },
  })

  try {
    return await callback()
  } finally {
    if (windowDescriptor) {
      Object.defineProperty(globalThis, "window", windowDescriptor)
    } else {
      delete (globalThis as { window?: Window }).window
    }
    if (navigatorDescriptor) {
      Object.defineProperty(globalThis, "navigator", navigatorDescriptor)
    } else {
      delete (globalThis as { navigator?: Navigator }).navigator
    }
  }
}

async function withoutBrowserGlobals<T>(
  callback: () => Promise<T>
): Promise<T> {
  const windowDescriptor = Object.getOwnPropertyDescriptor(globalThis, "window")
  const navigatorDescriptor = Object.getOwnPropertyDescriptor(
    globalThis,
    "navigator"
  )
  delete (globalThis as { window?: Window }).window
  delete (globalThis as { navigator?: Navigator }).navigator

  try {
    return await callback()
  } finally {
    if (windowDescriptor) {
      Object.defineProperty(globalThis, "window", windowDescriptor)
    }
    if (navigatorDescriptor) {
      Object.defineProperty(globalThis, "navigator", navigatorDescriptor)
    }
  }
}

function runtime(
  adapter: AxiosAdapter,
  overrides: Partial<HttpRuntime> = {}
): HttpRuntime {
  return {
    baseURL: "https://api.stackloom.example.test",
    signatureKey: "signature-secret",
    profile: { clientId: "STACKLOOM_H5", scope: "STACKLOOM_H5" },
    authentication: {
      clearAuthentication: () => {},
      getAccessToken: () => "old-access",
      refreshAccessToken: async () => "fresh-access",
    },
    getRequestId: () => "fingerprint-123",
    axiosConfig: { adapter },
    now: () => 1_700_000_000_000,
    ...overrides,
  }
}

test("applies the injected client profile, device/signature headers, and request encryption", async () => {
  await withBrowserGlobals(async () => {
    let recorded: InternalAxiosRequestConfig | undefined
    const client = createHttpClient(
      runtime(async (config) => {
        recorded = config
        return response(config, { code: 0, data: { ok: true }, message: "" })
      })
    )

    const result = await client.post<{ code: number; data: { ok: boolean } }>(
      "/protected",
      { answer: 42 }
    )

    assert.deepEqual(result, { code: 0, data: { ok: true }, message: "" })
    assert.ok(recorded)
    assert.equal(recorded.headers.Authorization, "Bearer old-access")
    assert.equal(recorded.headers.Scope, "STACKLOOM_H5")
    assert.equal(recorded.headers["X-Client-ID"], "STACKLOOM_H5")
    assert.equal(recorded.headers["X-REQ-ID"], "fingerprint-123")
    assert.equal(recorded.headers["X-Timestamp"], "1700000000")
    assert.match(String(recorded.headers["X-Signature"]), /^[a-f0-9]{64}$/)
    assert.ok(String(recorded.headers["X-Device-ID"]).length > 0)
    assert.deepEqual(JSON.parse(String(recorded.headers["X-Device-Info"])), {
      appCodeName: "Mozilla",
      appName: "Netscape",
      appVersion: "1",
      availHeight: 860,
      availWidth: 1400,
      colorDepth: 24,
      deviceMemory: "8 GB",
      hardwareConcurrency: 4,
      language: "en-US",
      pixelDepth: 24,
      platform: "TestOS",
      product: "Gecko",
      productSub: "20030107",
      screenHeight: 900,
      screenWidth: 1440,
      userAgent: "StackLoom Test Agent",
    })
    assert.deepEqual(decryptRequest(recorded.data), { answer: 42 })
  })
})

test("uses dependency-neutral device fallbacks when browser globals are absent", async () => {
  await withoutBrowserGlobals(async () => {
    let recorded: InternalAxiosRequestConfig | undefined
    const client = createHttpClient(
      runtime(async (config) => {
        recorded = config
        return response(config, { ok: true })
      })
    )

    assert.deepEqual(await client.get("/server-side"), { ok: true })
    assert.ok(recorded)
    assert.deepEqual(JSON.parse(String(recorded.headers["X-Device-Info"])), {
      appCodeName: "Unknown",
      appName: "Unknown",
      appVersion: "Unknown",
      availHeight: 0,
      availWidth: 0,
      colorDepth: 0,
      deviceMemory: "Unknown",
      hardwareConcurrency: "Unknown",
      language: "Unknown",
      pixelDepth: 0,
      platform: "Unknown",
      product: "Unknown",
      productSub: "Unknown",
      screenHeight: 0,
      screenWidth: 0,
      userAgent: "Unknown",
    })
  })
})

test("refreshes once for simultaneous expired responses and retries each request once", async () => {
  await withBrowserGlobals(async () => {
    let accessToken = "expired-access"
    let refreshCalls = 0
    const attempts = new Map<string, number>()
    const adapter: AxiosAdapter = async (config) => {
      const url = config.url ?? ""
      const attempt = (attempts.get(url) ?? 0) + 1
      attempts.set(url, attempt)
      if (attempt === 1) {
        rejectResponse(config, { code: TOKEN_EXPIRED, message: "expired" })
      }
      assert.equal(config.headers.Authorization, "Bearer fresh-access")
      return response(config, { code: 0, data: url, message: "" })
    }
    const client = createHttpClient(
      runtime(adapter, {
        authentication: {
          clearAuthentication: () => {},
          getAccessToken: () => accessToken,
          refreshAccessToken: async () => {
            refreshCalls += 1
            await Promise.resolve()
            accessToken = "fresh-access"
            return accessToken
          },
        },
      })
    )

    const values = await Promise.all([
      client.get("/protected/one"),
      client.get("/protected/two"),
    ])

    assert.equal(refreshCalls, 1)
    assert.deepEqual(attempts, new Map([
      ["/protected/one", 2],
      ["/protected/two", 2],
    ]))
    assert.deepEqual(values, [
      { code: 0, data: "/protected/one", message: "" },
      { code: 0, data: "/protected/two", message: "" },
    ])
  })
})

test("never retries the same request more than once", async () => {
  await withBrowserGlobals(async () => {
    let attempts = 0
    const client = createHttpClient(
      runtime(async (config) => {
        attempts += 1
        rejectResponse(config, { code: TOKEN_EXPIRED, message: "expired" })
      })
    )

    await assert.rejects(() => client.get("/always-expired"))
    assert.equal(attempts, 2)
  })
})

test("a failed shared refresh clears only the injected authentication and reports auth loss once", async () => {
  await withBrowserGlobals(async () => {
    let clearCalls = 0
    let navigationCalls = 0
    let refreshCalls = 0
    const client = createHttpClient(
      runtime(async (config) => {
        rejectResponse(config, { code: TOKEN_EXPIRED, message: "expired" })
      }, {
        authentication: {
          clearAuthentication: () => {
            clearCalls += 1
          },
          getAccessToken: () => "expired-access",
          refreshAccessToken: async () => {
            refreshCalls += 1
            await Promise.resolve()
            return null
          },
        },
        onAuthenticationLost: () => {
          navigationCalls += 1
        },
      })
    )

    await Promise.allSettled([
      client.get("/protected/one"),
      client.get("/protected/two"),
    ])

    assert.equal(refreshCalls, 1)
    assert.equal(clearCalls, 1)
    assert.equal(navigationCalls, 1)
  })
})

test("a Basic refresh HTTP 401 delegates auth loss only to the refresh coordinator", async () => {
  await withBrowserGlobals(async () => {
    let clearCalls = 0
    let navigationCalls = 0
    let refreshCalls = 0
    const requests: InternalAxiosRequestConfig[] = []
    const clearAuthentication = () => {
      clearCalls += 1
    }
    const onAuthenticationLost = () => {
      navigationCalls += 1
    }
    const adapter: AxiosAdapter = async (config) => {
      requests.push(config)
      if (config.url === "/protected") {
        rejectResponse(config, { code: TOKEN_EXPIRED, message: "expired" })
      }
      rejectResponse(
        config,
        { code: 400002, message: "refresh unauthorized" },
        401
      )
    }
    const client = createHttpClient(
      runtime(adapter, {
        profile: { clientId: "STACKLOOM_WEB", scope: "STACKLOOM_WEB" },
        authentication: {
          clearAuthentication,
          getAccessToken: () => "expired-access",
          refreshAccessToken: async () => {
            refreshCalls += 1
            await client.post(
              "/refresh",
              { refresh_token: "expired-refresh" },
              {
                skipErrorHandler: true,
                headers: {
                  Authorization: "Basic refresh-credential",
                  "X-Client-ID": "STACKLOOM_WEB",
                  Scope: "STACKLOOM_WEB",
                },
              }
            )
            return "unexpected-access"
          },
        },
        onAuthenticationLost,
        onError: (error) => {
          if (error.status === 401) {
            clearAuthentication()
            onAuthenticationLost()
          }
        },
      })
    )

    await assert.rejects(() => client.get("/protected"))

    assert.equal(refreshCalls, 1)
    assert.equal(requests.length, 2)
    assert.equal(requests[1]?.url, "/refresh")
    assert.equal(
      requests[1]?.headers.Authorization,
      "Basic refresh-credential"
    )
    assert.equal(requests[1]?.headers["X-Client-ID"], "STACKLOOM_WEB")
    assert.equal(requests[1]?.headers.Scope, "STACKLOOM_WEB")
    assert.equal(clearCalls, 1)
    assert.equal(navigationCalls, 1)
  })
})

test("normalizes transport errors before passing them to application policy", async () => {
  await withBrowserGlobals(async () => {
    const observed: NormalizedHttpError[] = []
    const client = createHttpClient(
      runtime(async (config) => {
        rejectResponse(config, {
          code: 400003,
          data: { permission: "ADMIN" },
          error_key: "errors.biz.auth.forbidden",
          message: "forbidden",
        }, 403)
      }, {
        onError: (error) => {
          observed.push(error)
        },
      })
    )

    await assert.rejects(() => client.get("/forbidden"))
    assert.deepEqual(observed, [{
      code: 400003,
      data: { permission: "ADMIN" },
      errorKey: "errors.biz.auth.forbidden",
      kind: "response",
      message: "forbidden",
      method: "get",
      status: 403,
      url: "/forbidden",
    }])
  })
})

test("reports corrupt and empty 2xx encrypted responses as one decode error", async () => {
  await withBrowserGlobals(async () => {
    for (const data of [new Uint8Array([1, 2, 3]), new ArrayBuffer(0)]) {
      const observed: NormalizedHttpError[] = []
      const client = createHttpClient(
        runtime(async (config) => rawResponse(config, data), {
          onError: (error) => {
            observed.push(error)
          },
        })
      )

      await assert.rejects(() => client.get("/broken-success"))
      assert.equal(observed.length, 1)
      assert.equal(observed[0]?.kind, "decode")
    }
  })
})

test("creates an isolated Axios instance for every factory call", async () => {
  await withBrowserGlobals(async () => {
    const originalAdapter = axios.defaults.adapter
    let firstCalls = 0
    let secondCalls = 0
    try {
      axios.defaults.adapter = async (config) => {
        firstCalls += 1
        return response(config, { source: "first" })
      }
      const first = createHttpClient(runtime(axios.defaults.adapter))
      axios.defaults.adapter = async (config) => {
        secondCalls += 1
        return response(config, { source: "second" })
      }
      const second = createHttpClient(runtime(axios.defaults.adapter))

      assert.deepEqual(await first.get("/source"), { source: "first" })
      assert.deepEqual(await second.get("/source"), { source: "second" })
      assert.equal(firstCalls, 1)
      assert.equal(secondCalls, 1)
    } finally {
      axios.defaults.adapter = originalAdapter
    }
  })
})

test("uploads the file as unencrypted multipart form data", async () => {
  await withBrowserGlobals(async () => {
    let uploaded: FormData | undefined
    const client = createHttpClient(
      runtime(async (config) => {
        assert.equal(config.url, "/upload")
        assert.ok(config.data instanceof FormData)
        uploaded = config.data
        return response(config, { uploaded: true })
      })
    )
    const file = new Blob(["hello stackloom"], { type: "text/plain" })

    assert.deepEqual(await client.upload("/upload", file), { uploaded: true })
    const uploadedFile = uploaded?.get("file")
    assert.ok(uploadedFile instanceof Blob)
    assert.equal(uploadedFile.type, "text/plain")
    assert.equal(await uploadedFile.text(), "hello stackloom")
  })
})

test("downloads a blob with the requested filename and cleans up the object URL", async () => {
  await withBrowserGlobals(async () => {
    const documentDescriptor = Object.getOwnPropertyDescriptor(
      globalThis,
      "document"
    )
    const appended: unknown[] = []
    const removed: unknown[] = []
    const revoked: string[] = []
    let clicked = 0
    const link = {
      download: "",
      href: "",
      click: () => {
        clicked += 1
      },
    }
    const browserWindow = window as Window & {
      URL: {
        createObjectURL(blob: Blob): string
        revokeObjectURL(url: string): void
      }
    }
    browserWindow.URL = {
      createObjectURL: (blob) => {
        assert.equal(blob.type, "text/csv")
        return "blob:stackloom-report"
      },
      revokeObjectURL: (url) => revoked.push(url),
    }
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: {
        body: {
          appendChild: (value: unknown) => appended.push(value),
          removeChild: (value: unknown) => removed.push(value),
        },
        createElement: (tag: string) => {
          assert.equal(tag, "a")
          return link
        },
      },
    })

    try {
      const client = createHttpClient(
        runtime(async (config) => {
          assert.equal(config.url, "/report")
          assert.equal(config.responseType, "blob")
          return rawResponse(
            config,
            new Blob(["a,b\n1,2"], { type: "text/csv" })
          )
        })
      )

      await client.download("/report", { filename: "report.csv" })
      assert.equal(link.href, "blob:stackloom-report")
      assert.equal(link.download, "report.csv")
      assert.equal(clicked, 1)
      assert.deepEqual(appended, [link])
      assert.deepEqual(removed, [link])
      assert.deepEqual(revoked, ["blob:stackloom-report"])
    } finally {
      if (documentDescriptor) {
        Object.defineProperty(globalThis, "document", documentDescriptor)
      } else {
        delete (globalThis as { document?: Document }).document
      }
    }
  })
})

test("substitutes every path parameter before issuing the request", async () => {
  await withBrowserGlobals(async () => {
    let requestedUrl: string | undefined
    const client = createHttpClient(
      runtime(async (config) => {
        requestedUrl = config.url
        return response(config, { found: true })
      })
    )

    assert.deepEqual(
      await client.path("/users/:userId/files/:fileId", {
        fileId: 7,
        userId: "alice",
      }),
      { found: true }
    )
    assert.equal(requestedUrl, "/users/alice/files/7")
  })
})

test("cancelPrevious cancels only the matching in-flight request", async () => {
  await withBrowserGlobals(async () => {
    const pending: Array<{
      config: InternalAxiosRequestConfig
      resolve: (response: AxiosResponse) => void
    }> = []
    const client = createHttpClient(
      runtime(
        (config) =>
          new Promise((resolve, reject) => {
            void config.cancelToken?.promise.then(reject)
            pending.push({ config, resolve })
          })
      )
    )
    const firstResult = client
      .get("/slow", { page: 1 }, { cancelPrevious: true })
      .catch((error: unknown) => error)
    await new Promise((resolve) => setImmediate(resolve))
    const secondResult = client.get(
      "/slow",
      { page: 1 },
      { cancelPrevious: true }
    )
    await new Promise((resolve) => setImmediate(resolve))

    assert.equal(axios.isCancel(await firstResult), true)
    const latest = pending.at(-1)
    assert.ok(latest)
    latest.resolve(response(latest.config, { latest: true }))
    assert.deepEqual(await secondResult, { latest: true })
  })
})

test("cancelAllRequests cancels every tracked in-flight request", async () => {
  await withBrowserGlobals(async () => {
    const client = createHttpClient(
      runtime(
        (config) =>
          new Promise((_resolve, reject) => {
            void config.cancelToken?.promise.then(reject)
          })
      )
    )
    const first = client
      .get("/slow/one", undefined, { cancelPrevious: true })
      .catch((error: unknown) => error)
    const second = client
      .get("/slow/two", undefined, { cancelPrevious: true })
      .catch((error: unknown) => error)
    await new Promise((resolve) => setImmediate(resolve))

    client.cancelAllRequests()

    assert.equal(axios.isCancel(await first), true)
    assert.equal(axios.isCancel(await second), true)
  })
})
