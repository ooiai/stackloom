import { useI18n } from "@/shared/i18n/provider"
import type { GpuStats, SystemSnapshot } from "../api/monitor.contracts"
import { MonitorCpuCoresGrid } from "./monitor-cpu-cores-grid"
import { MonitorLoadAvgGrid } from "./monitor-load-avg-grid"
import { MonitorNetworkChart } from "./monitor-network-chart"
import { MonitorNetworkGrid } from "./monitor-network-grid"
import { MonitorSectionGroup } from "./monitor-section-group"
import { MonitorSnapshotGrid } from "./monitor-snapshot-grid"
import { MonitorSystemInfo } from "./monitor-system-info"

interface MonitorNodeResourcesProps {
  snapshot: SystemSnapshot
  snapshotHistory: SystemSnapshot[]
  gpuStats?: GpuStats
}

export function MonitorNodeResources({
  snapshot,
  snapshotHistory,
  gpuStats,
}: MonitorNodeResourcesProps) {
  const { t } = useI18n()
  return (
    <MonitorSectionGroup
      title={t("monitor.group_system")}
      description={t("monitor.group_system_description")}
    >
      <MonitorSystemInfo snapshot={snapshot} />
      <MonitorSnapshotGrid
        snapshot={snapshot}
        snapshotHistory={snapshotHistory}
        gpuStats={gpuStats}
      />
      <MonitorCpuCoresGrid snapshot={snapshot} />
      <MonitorNetworkGrid snapshot={snapshot} snapshotHistory={snapshotHistory} />
      <MonitorNetworkChart snapshot={snapshot} />
      <MonitorLoadAvgGrid snapshot={snapshot} />
    </MonitorSectionGroup>
  )
}
