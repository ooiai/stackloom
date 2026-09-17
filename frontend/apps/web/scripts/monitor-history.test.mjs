import assert from "node:assert/strict"
import test from "node:test"
import { appendSnapshotHistory } from "../src/features/system-monitoring/lib/snapshot-history.ts"

const sample = (source_id, sampled_at_ms) => ({ source_id, sampled_at_ms })

test("monitor trends isolate nodes, restarts and rolling upgrades", () => {
  const first = [sample("run-a", 10), sample("run-a", 20)]
  assert.deepEqual(appendSnapshotHistory(first, sample("run-b", 30)), [
    sample("run-b", 30),
  ])
  assert.deepEqual(appendSnapshotHistory(first, sample("run-a", 1)), [
    sample("run-a", 1),
  ])
  assert.deepEqual(appendSnapshotHistory(first, {}), [])
  assert.deepEqual(appendSnapshotHistory(first, undefined), [])
  assert.equal(appendSnapshotHistory(first, sample("run-a", 20)), first)
})

test("monitor trends remain bounded to 20 distinct samples", () => {
  let history = []
  for (let time = 1; time <= 30; time++)
    history = appendSnapshotHistory(history, sample("run-a", time))
  assert.equal(history.length, 20)
  assert.equal(history[0].sampled_at_ms, 11)
  assert.equal(history.at(-1).sampled_at_ms, 30)
})
