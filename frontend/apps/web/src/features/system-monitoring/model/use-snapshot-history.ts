import { useState } from "react"
import type { SystemSnapshot } from "../api/monitor.contracts"
import { appendSnapshotHistory } from "../lib/snapshot-history"

export function useSnapshotHistory(snapshot: SystemSnapshot | undefined) {
  const [state, setState] = useState(() => ({
    snapshot,
    history: appendSnapshotHistory([], snapshot),
  }))
  // Adjust on a new query sample before children render an old node's trend.
  if (state.snapshot !== snapshot) {
    const history = appendSnapshotHistory(state.history, snapshot)
    setState({ snapshot, history })
    return history
  }
  return state.history
}
