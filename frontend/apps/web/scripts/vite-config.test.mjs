import assert from "node:assert/strict"
import path from "node:path"
import { describe, it } from "node:test"

import { loadConfigFromFile } from "vite"

const packageRoot = process.cwd()

describe("Vite application configuration", () => {
  it("loads environment files from the Web application root without legacy defines", async () => {
    const loaded = await loadConfigFromFile(
      { command: "serve", mode: "development" },
      path.join(packageRoot, "vite.config.ts"),
      packageRoot
    )

    assert.ok(loaded)
    assert.equal(path.resolve(loaded.config.envDir), packageRoot)
    assert.equal(loaded.config.define, undefined)
  })

  it("reads the development server contract from app-local environment values", async () => {
    const previous = {
      STACKLOOM_DEV_PORT: process.env.STACKLOOM_DEV_PORT,
      STACKLOOM_DEV_HOST: process.env.STACKLOOM_DEV_HOST,
      STACKLOOM_DEV_ALLOWED_HOST: process.env.STACKLOOM_DEV_ALLOWED_HOST,
    }
    process.env.STACKLOOM_DEV_PORT = "18606"
    process.env.STACKLOOM_DEV_HOST = "127.0.0.1"
    process.env.STACKLOOM_DEV_ALLOWED_HOST = "web-env.example.test"

    try {
      const loaded = await loadConfigFromFile(
        { command: "serve", mode: "development" },
        path.join(packageRoot, "vite.config.ts"),
        packageRoot
      )

      assert.ok(loaded)
      assert.equal(loaded.config.server?.port, 18606)
      assert.equal(loaded.config.server?.host, "127.0.0.1")
      assert.deepEqual(loaded.config.server?.allowedHosts, ["web-env.example.test"])
      assert.equal(loaded.config.resolve?.tsconfigPaths, true)
    } finally {
      for (const [key, value] of Object.entries(previous)) {
        if (value === undefined) delete process.env[key]
        else process.env[key] = value
      }
    }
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
          path.join(packageRoot, "vite.config.ts"),
          packageRoot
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
