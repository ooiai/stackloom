import assert from "node:assert/strict"
import path from "node:path"
import { describe, it } from "node:test"

import { loadConfigFromFile } from "vite"

const packageRoot = process.cwd()
const workspaceRoot = path.resolve(packageRoot, "../..")

describe("Vite workspace configuration", () => {
  it("loads environment files from the workspace root without legacy defines", async () => {
    const loaded = await loadConfigFromFile(
      { command: "serve", mode: "development" },
      path.join(packageRoot, "vite.config.ts"),
      packageRoot
    )

    assert.ok(loaded)
    assert.equal(path.resolve(loaded.config.envDir), workspaceRoot)
    assert.equal(loaded.config.define, undefined)
  })

  it("owns the development server and TypeScript path contracts", async () => {
    const loaded = await loadConfigFromFile(
      { command: "serve", mode: "development" },
      path.join(packageRoot, "vite.config.ts"),
      packageRoot
    )

    assert.ok(loaded)
    assert.equal(loaded.config.server?.port, 8606)
    assert.equal(loaded.config.server?.host, "0.0.0.0")
    assert.deepEqual(loaded.config.server?.allowedHosts, ["stackloomdev.ooiai.com"])
    assert.equal(loaded.config.resolve?.tsconfigPaths, true)
  })
})
