import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import path from "node:path"
import { describe, it } from "node:test"
import { fileURLToPath } from "node:url"

import { loadConfigFromFile } from "vite"

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

describe("H5 runtime entry configuration", () => {
  it("loads Vite environment values from the H5 application root", async () => {
    const loaded = await loadConfigFromFile(
      { command: "serve", mode: "development" },
      path.join(appRoot, "vite.config.ts"),
      appRoot,
    )

    assert.ok(loaded)
    assert.equal(path.resolve(loaded.config.envDir), appRoot)
    assert.equal(loaded.config.define, undefined)
  })

  it("reads the development server contract from app-local environment values", async () => {
    const previous = {
      STACKLOOM_DEV_PORT: process.env.STACKLOOM_DEV_PORT,
      STACKLOOM_DEV_HOST: process.env.STACKLOOM_DEV_HOST,
      STACKLOOM_DEV_ALLOWED_HOST: process.env.STACKLOOM_DEV_ALLOWED_HOST,
    }
    process.env.STACKLOOM_DEV_PORT = "18607"
    process.env.STACKLOOM_DEV_HOST = "127.0.0.1"
    process.env.STACKLOOM_DEV_ALLOWED_HOST = "h5-env.example.test"

    try {
      const loaded = await loadConfigFromFile(
        { command: "serve", mode: "development" },
        path.join(appRoot, "vite.config.ts"),
        appRoot,
      )

      assert.ok(loaded)
      assert.equal(loaded.config.server?.port, 18607)
      assert.equal(loaded.config.server?.host, "127.0.0.1")
      assert.deepEqual(loaded.config.server?.allowedHosts, ["h5-env.example.test"])
      assert.equal(loaded.config.resolve?.tsconfigPaths, true)
    } finally {
      for (const [key, value] of Object.entries(previous)) {
        if (value === undefined) delete process.env[key]
        else process.env[key] = value
      }
    }
  })

  it("defaults production Start to 8607 while allowing PORT override", async () => {
    const source = await readFile(path.join(appRoot, "scripts/start-server.mjs"), "utf8")

    assert.match(source, /process\.env\.PORT\s*\|\|\s*8607/)
    assert.match(source, /dist\/server\/server\.js/)
  })
})

describe("Vite allowed host list", () => {
  for (const [value, expected] of [
    ["primary.example.test,secondary.example.test", ["primary.example.test", "secondary.example.test"]],
    [" primary.example.test, , secondary.example.test, ", ["primary.example.test", "secondary.example.test"]],
    ["", []],
    [" , , ", []],
  ]) {
    it(`parses allowed hosts from ${JSON.stringify(value)}`, async () => {
      const previous = process.env.STACKLOOM_DEV_ALLOWED_HOST
      process.env.STACKLOOM_DEV_ALLOWED_HOST = value
      try {
        const loaded = await loadConfigFromFile(
          { command: "serve", mode: "development" },
          path.join(appRoot, "vite.config.ts"),
          appRoot
        )
        assert.ok(loaded)
        assert.deepEqual(loaded.config.server?.allowedHosts, expected)
      } finally {
        if (previous === undefined) delete process.env.STACKLOOM_DEV_ALLOWED_HOST
        else process.env.STACKLOOM_DEV_ALLOWED_HOST = previous
      }
    })
  }
})

it("routes local API and SSE to Axum without rewriting the remote gateway", async () => {
  const old = process.env
  try {
    process.env = { ...old, STACKLOOM_LOCAL_API: "1", STACKLOOM_LOCAL_PORT: "6620", VITE_STACKLOOM_BASE_URL: "" }
    const load = () => loadConfigFromFile(
      { command: "serve", mode: "development" },
      path.join(process.cwd(), "vite.config.ts"), process.cwd()
    )
    const proxy = (await load()).config.server.proxy["/apiv1"]
    assert.equal(proxy.target, "http://127.0.0.1:6620")
    assert.equal(proxy.headers["x-real-ip"], "127.0.0.1")
    assert.equal(proxy.rewrite("/apiv1/sys/stream?clientId=web"), "/sys/stream?clientId=web")
    process.env.STACKLOOM_LOCAL_PORT = "36620"
    assert.equal((await load()).config.server.proxy["/apiv1"].target, "http://127.0.0.1:36620")
    process.env.STACKLOOM_LOCAL_PORT = "0"
    await assert.rejects(load, /Invalid STACKLOOM_LOCAL_PORT/)
    process.env.STACKLOOM_LOCAL_API = "0"
    assert.equal((await load()).config.server.proxy["/apiv1"].rewrite, undefined)
  } finally {
    process.env = old
  }
})
