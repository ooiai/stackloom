import assert from "node:assert/strict"
import { readdir, readFile } from "node:fs/promises"
import path from "node:path"
import { describe, it } from "node:test"
import { fileURLToPath } from "node:url"

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const expectedModules = [
  "account.json",
  "auth.json",
  "common.json",
  "errors.json",
  "navigation.json",
  "notifications.json",
]

describe("H5 application-local messages", () => {
  it("contains exactly the approved six modules in both locales", async () => {
    for (const locale of ["zh-CN", "en-US"]) {
      const entries = await readdir(
        path.join(appRoot, "src/shared/i18n/messages", locale),
        { withFileTypes: true },
      )
      const files = entries
        .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
        .map((entry) => entry.name)
        .sort()

      assert.deepEqual(files, expectedModules)
    }
  })

  it("declares only the approved module loader names", async () => {
    const source = await readFile(
      path.join(appRoot, "src/shared/i18n/messages.ts"),
      "utf8",
    )
    const declared = [...source.matchAll(/^\s{2}"?([a-z-]+)"?,?$/gm)]
      .map((match) => match[1])
      .filter((name) => expectedModules.includes(`${name}.json`))

    assert.deepEqual([...new Set(declared)].sort(), expectedModules.map((file) => file.slice(0, -5)))
    assert.match(source, /@ooiai\/stackloom-i18n/)
  })
})
