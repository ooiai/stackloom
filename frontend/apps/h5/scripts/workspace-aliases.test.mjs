import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import path from "node:path"
import { describe, it } from "node:test"
import { fileURLToPath } from "node:url"

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const workspaceRoot = path.resolve(appRoot, "../..")

describe("frontend workspace app aliases", () => {
  it("keeps legacy aliases Web-compatible and exposes explicit Web/H5 commands", async () => {
    const manifest = JSON.parse(
      await readFile(path.join(workspaceRoot, "package.json"), "utf8"),
    )

    assert.match(manifest.scripts.dev, /stackloom-web/)
    assert.match(manifest.scripts.start, /stackloom-web/)
    assert.match(manifest.scripts["test:e2e"], /stackloom-web/)
    assert.match(manifest.scripts["dev:web"], /stackloom-web/)
    assert.match(manifest.scripts["dev:h5"], /stackloom-h5/)
    assert.match(manifest.scripts["start:web"], /stackloom-web/)
    assert.match(manifest.scripts["start:h5"], /stackloom-h5/)
    assert.match(manifest.scripts["test:e2e:web"], /stackloom-web/)
    assert.match(manifest.scripts["test:e2e:h5"], /stackloom-h5/)
  })
})
