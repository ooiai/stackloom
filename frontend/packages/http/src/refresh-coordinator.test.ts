import assert from "node:assert/strict"
import test from "node:test"

import { createRefreshCoordinator } from "./refresh-coordinator.ts"

test("shares one in-flight refresh across concurrent callers", async () => {
  let refreshCalls = 0
  let releaseRefresh: ((token: string) => void) | undefined
  const refreshResult = new Promise<string>((resolve) => {
    releaseRefresh = resolve
  })
  const refresh = createRefreshCoordinator(async () => {
    refreshCalls += 1
    return refreshResult
  })

  const first = refresh()
  const second = refresh()
  assert.equal(refreshCalls, 1)

  releaseRefresh?.("fresh-access")
  assert.deepEqual(await Promise.all([first, second]), [
    "fresh-access",
    "fresh-access",
  ])
})

test("starts a new refresh after the prior attempt settles", async () => {
  let refreshCalls = 0
  const refresh = createRefreshCoordinator(async () => {
    refreshCalls += 1
    return `access-${refreshCalls}`
  })

  assert.equal(await refresh(), "access-1")
  assert.equal(await refresh(), "access-2")
})
