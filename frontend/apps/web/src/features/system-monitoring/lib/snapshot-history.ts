import type { SystemSnapshot } from "../api/monitor.contracts"

const HISTORY_MAX = 20

/** Never join samples from different processes or fabricate history for old servers. */
export function appendSnapshotHistory(
  previous: SystemSnapshot[],
  snapshot: SystemSnapshot | undefined
): SystemSnapshot[] {
  if (!snapshot?.source_id || !snapshot.sampled_at_ms) return []
  const last = previous.at(-1)
  if (last?.source_id !== snapshot.source_id) return [snapshot]
  if (last.sampled_at_ms === snapshot.sampled_at_ms) return previous
  if ((last.sampled_at_ms ?? 0) > snapshot.sampled_at_ms) return [snapshot]
  return [...previous.slice(-(HISTORY_MAX - 1)), snapshot]
}
