import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import path from "node:path"
import { describe, it } from "node:test"
import { fileURLToPath } from "node:url"

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

describe("H5 runtime entry configuration", () => {
  it("loads Vite environment values from the frontend workspace and binds 8607", async () => {
    const source = await readFile(path.join(appRoot, "vite.config.ts"), "utf8")

    assert.match(source, /new URL\("\.\.\/\.\."/)
    assert.match(source, /envDir:\s*workspaceRoot/)
    assert.match(source, /port:\s*8607/)
    assert.match(source, /host:\s*"0\.0\.0\.0"/)
    assert.doesNotMatch(source, /port:\s*8606/)
  })

  it("defaults production Start to 8607 while allowing PORT override", async () => {
    const source = await readFile(path.join(appRoot, "scripts/start-server.mjs"), "utf8")

    assert.match(source, /process\.env\.PORT\s*\|\|\s*8607/)
    assert.match(source, /dist\/server\/server\.js/)
  })
})
