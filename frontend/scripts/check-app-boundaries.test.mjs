import assert from "node:assert/strict"
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { test } from "node:test"

import {
  findAppBoundaryViolations,
  findWorkspaceAppBoundaryViolations,
} from "./check-app-boundaries.mjs"

async function withFixture(files, run) {
  const workspaceRoot = await mkdtemp(path.join(os.tmpdir(), "stackloom-app-boundaries-"))
  try {
    await Promise.all(
      Object.entries(files).map(async ([relativePath, source]) => {
        const file = path.join(workspaceRoot, relativePath)
        await mkdir(path.dirname(file), { recursive: true })
        await writeFile(file, source)
      }),
    )
    return await run(workspaceRoot)
  } finally {
    await rm(workspaceRoot, { recursive: true, force: true })
  }
}

function runFixture({ app, source }) {
  return withFixture(
    {
      [`apps/${app}/src/features/example.ts`]: source,
    },
    (workspaceRoot) =>
      findAppBoundaryViolations({
        appRoot: path.join(workspaceRoot, "apps", app),
        workspaceRoot,
      }),
  )
}

function runPackageFixture(source) {
  return withFixture(
    {
      "packages/example/src/index.ts": source,
    },
    (workspaceRoot) =>
      findAppBoundaryViolations({
        appRoot: path.join(workspaceRoot, "packages", "example"),
        workspaceRoot,
      }),
  )
}

function runWorkspaceFixture(files) {
  return withFixture(files, (workspaceRoot) =>
    findWorkspaceAppBoundaryViolations({ workspaceRoot }),
  )
}

test("rejects imports from another application", async () => {
  const violations = await runFixture({
    app: "h5",
    source: 'import "../../../web/src/shared/api/http/client"',
  })
  assert.deepEqual(violations.map(({ rule }) => rule), ["cross-app-import"])
})

test("rejects application aliases from workspace packages", async () => {
  const violations = await runPackageFixture('import "@/shared/i18n/provider"')
  assert.deepEqual(violations.map(({ rule }) => rule), ["package-app-import"])
})

test("workspace runner scans applications and packages", async () => {
  const violations = await runWorkspaceFixture({
    "apps/h5/src/features/example.ts": 'import "../../../web/src/shared/api/http/client"',
    "packages/example/src/alias.ts": 'import "@/shared/i18n/provider"',
    "packages/example/src/relative.ts": 'import "../../../apps/web/src/routes/index"',
  })

  assert.deepEqual(
    violations.map(({ rule }) => rule).sort(),
    ["cross-app-import", "package-app-import", "package-app-import"],
  )
})
