import { expect, test, type Page } from "@playwright/test"
import {
  decryptResponseData,
  encryptRequestData,
} from "../../../packages/http/src/request-crypto"
import { localMetrics } from "./fixtures/monitor-data"

const encrypted = (data: unknown) => ({
  contentType: "application/octet-stream",
  body: Buffer.from(encryptRequestData(data, "monitor-fixture")),
})
const node = (name: string, scope = "application", run = `run-${name}`) => ({
  id: `${scope === "host" ? "host" : "app"}:${name}:instance:${run}`,
  node_id: name,
  instance_id: "instance",
  run_id: run,
  scope,
  last_seen_ms: Date.now(),
  online: true,
  conflict: false,
})
const nodes = [node("node-a"), node("node-b", "host")]
const response = (
  selectedId: string | null,
  directory = nodes,
  offset = 0,
  limit = 20
) => {
  const selected = directory.find((item) => item.id === selectedId) ?? null
  return {
    configured: true,
    available: true,
    environment: "fixture",
    cluster: "main",
    nodes: directory.slice(offset, offset + limit),
    total: directory.length,
    online_count: directory.filter((item) => item.online).length,
    offline_count: directory.filter((item) => !item.online).length,
    conflict_count: directory.filter((item) => item.conflict).length,
    capacity_reached: false,
    selected,
    snapshot: selected
      ? {
          ...localMetrics.snapshot,
          hostname: `${selected.node_id}-host`,
          source_id: selected.run_id,
          sampled_at_ms: Date.now(),
          cpu_count: 4,
          cpu_usage: 12,
        }
      : null,
    redis_pool:
      selected?.scope === "application" ? { size: 2, idle: 1, max: 10 } : null,
    sample_fresh: Boolean(selected),
    observed_at_ms: Date.now(),
  }
}

async function mount(page: Page, allowed = true) {
  await page.goto("/signin")
  await expect(page.locator('input[type="password"]')).toBeVisible()
  await page.evaluate(async (allowed) => {
    const path = "/e2e/fixtures/monitor-probe.tsx"
    await (await import(path)).mount(allowed)
  }, allowed)
  return page.getByTestId("monitor-probe")
}

test("monitor route renders nodes and clears a previously visible snapshot after API denial", async ({
  page,
  baseURL,
}) => {
  const errors: string[] = []
  const selections: Array<string | null> = []
  let denied = false
  const user = {
    id: "monitor-operator",
    username: "monitor-fixture",
    tenant_id: "monitor-tenant",
    tenant_name: "Monitor fixture",
    nickname: null,
    email: null,
    phone: null,
    avatar_url: null,
    display_name: null,
    employee_no: null,
    job_title: null,
  }
  page.on("pageerror", (error) => errors.push(error.message))
  // Every API call is isolated, including authentication/profile and shell data.
  await page.route("**/apiv1/**", async (route) => {
    const path = new URL(route.request().url()).pathname
    // Keep the unrelated notification stream pending; never forward it remotely.
    if (path.endsWith("/shared/notifications/stream")) return
    if (path.endsWith("/shared/profile/get"))
      return route.fulfill(encrypted(user))
    if (path.endsWith("/shared/common/header_context"))
      return route.fulfill(
        encrypted({
          user,
          menu_codes: ["admin.tools.monitor"],
          perm_codes: ["SYSTEM:MONITOR:CLUSTER_METRICS"],
        })
      )
    if (path.endsWith("/sys/monitor/metrics"))
      return route.fulfill(encrypted(localMetrics))
    if (path.endsWith("/sys/monitor/cluster_metrics")) {
      const body = decryptResponseData(route.request().postDataBuffer()!) as {
        selected_id: string | null
      }
      selections.push(body.selected_id)
      if (denied)
        return route.fulfill({
          status: 403,
          ...encrypted({ code: 403, message: "Forbidden" }),
        })
      return route.fulfill(encrypted(response(body.selected_id)))
    }
    return route.fulfill(
      encrypted({ enabled: false, items: [], unread_count: 0 })
    )
  })
  await page
    .context()
    .addCookies([
    { name: "locale", value: "en-US", url: baseURL! },
    ])
  await page.goto("/signin")
  await expect(page.locator('input[type="password"]')).toBeVisible()
  await page.evaluate(async () => {
    const sessionPath = "/src/shared/api/http/session.ts"
    const { webSession } = await import(sessionPath)
    webSession.set({
      access_token: "isolated-monitor-route-fixture",
      refresh_token: "isolated-monitor-route-refresh",
      expires_at: 900_000,
      refresh_expires_at: 7_200_000,
    })
  })
  await page.goto("/tools/monitor")
  await expect(page).toHaveURL(/\/tools\/monitor$/)
  await expect(page.getByTestId("monitor-probe")).toHaveCount(0)
  await expect(page.getByText("local-fixture", { exact: true })).toBeVisible()
  await expect(page.getByRole("button", { name: "Refresh", exact: true })).toHaveCount(1)
  const currentRow = page.getByRole("row").filter({ hasText: "Last diagnosed instance" })
  await expect(currentRow).toHaveCount(1)
  await expect(currentRow).toContainText("node-a")
  await page.getByRole("button", { name: /View node-b/ }).click()
  const detail = page.getByRole("region", { name: "Selected node details" })
  await expect(detail).toContainText("node-b-host")
  await expect(detail).toContainText("Native host collection")
  await expect(page.getByText("local-fixture", { exact: true })).toHaveCount(0)
  expect(selections).toEqual([null, nodes[1]!.id])
  await page.getByRole("button", { name: "Back to current instance" }).click()
  await expect(page.getByText("local-fixture", { exact: true })).toBeVisible()
  await expect(detail).toHaveCount(0)
  await page.getByRole("button", { name: /View node-b/ }).click()
  await expect(detail).toContainText("node-b-host")
  denied = true
  await page.getByRole("button", { name: "Refresh", exact: true }).click()
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Unable to read monitoring data" })
  ).toBeVisible()
  await expect(detail).toHaveCount(0)
  await expect(page.getByRole("region", { name: "Cluster nodes" })).toHaveCount(0)
  await expect(page.getByRole("button", { name: /^View node-/ })).toHaveCount(0)
  denied = false
  await page.getByRole("button", { name: "Refresh", exact: true }).click()
  await expect(page.getByRole("button", { name: /View node-a/ })).toBeVisible()
  expect(errors).toEqual([])
})

test("pending first node request keeps the directory available for a second selection", async ({ page }) => {
  let releaseA: (() => Promise<void>) | undefined
  const selections: Array<string | null> = []
  await page.route("**/apiv1/**", async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith("/sys/monitor/metrics"))
      return route.fulfill(encrypted(localMetrics))
    if (!path.endsWith("/sys/monitor/cluster_metrics"))
      return route.fulfill(encrypted({ enabled: false }))
    const { selected_id } = decryptResponseData(route.request().postDataBuffer()!) as {
      selected_id: string | null
    }
    selections.push(selected_id)
    const fulfill = () => route.fulfill(encrypted(response(selected_id)))
    if (selected_id === nodes[0]!.id) {
      releaseA = fulfill
      return
    }
    await fulfill()
  })

  const probe = await mount(page)
  await expect(probe).toContainText("local-fixture")
  await probe.getByRole("button", { name: /View node-a/ }).click()
  await expect.poll(() => Boolean(releaseA)).toBe(true)
  const detail = probe.getByRole("region", { name: "Selected node details" })
  await expect(detail).toHaveCount(0)
  await expect(probe).not.toContainText("local-fixture")
  await probe.getByRole("button", { name: /View node-b/ }).click()
  await expect(detail).toContainText("node-b-host")
  await releaseA!()
  await expect(detail).toContainText("node-b-host")
  await expect(probe).not.toContainText("node-a-host")
  await expect(probe).not.toContainText("local-fixture")
  expect(selections).toEqual([null, nodes[0]!.id, nodes[1]!.id])
})

test("node switch isolates late responses, stops local polling and clears revoked data", async ({
  page,
}) => {
  let localCalls = 0
  let clusterCalls = 0
  let delayA = false
  let releaseA: (() => void) | undefined
  let lateComplete = false
  await page.clock.install()
  await page.route("**/apiv1/**", async (route) => {
    const url = route.request().url()
    if (url.endsWith("/sys/monitor/metrics")) {
      localCalls++
      return route.fulfill(encrypted(localMetrics))
    }
    if (!url.endsWith("/sys/monitor/cluster_metrics"))
      return route.fulfill(encrypted({ enabled: false }))
    clusterCalls++
    const body = decryptResponseData(route.request().postDataBuffer()!) as {
      selected_id: string | null
    }
    const data = response(body.selected_id)
    if (delayA && body.selected_id === nodes[0]!.id) {
      await new Promise<void>((resolve) => {
        releaseA = resolve
      })
      await route.fulfill(encrypted(data))
      lateComplete = true
    } else await route.fulfill(encrypted(data))
  })
  const probe = await mount(page)
  await expect(probe).toContainText("local-fixture")
  await probe.getByRole("button", { name: /View node-a/ }).click()
  const detail = probe.getByRole("region", { name: "Selected node details" })
  await expect(detail).toContainText("node-a-host")
  await expect(detail).toContainText("Docker-visible data")
  delayA = true
  await probe.getByRole("button", { name: "Refresh", exact: true }).click()
  await expect.poll(() => Boolean(releaseA)).toBe(true)
  await probe.getByRole("button", { name: /View node-b/ }).click()
  await expect(detail).toContainText("node-b-host")
  await expect(detail).toContainText("Native host collection")
  releaseA!()
  await expect.poll(() => lateComplete).toBe(true)
  await expect(detail).not.toContainText("node-a-host")
  const beforeLocal = localCalls
  const beforeCluster = clusterCalls
  await page.clock.fastForward(31_000)
  await expect.poll(() => clusterCalls).toBe(beforeCluster + 1)
  await expect(detail).toContainText("node-b-host")
  expect(localCalls).toBe(beforeLocal)
  await page.evaluate(async () => {
    const path = "/e2e/fixtures/monitor-probe.tsx"
    ;(await import(path)).permissions(false)
  })
  await expect(probe).toContainText("Cluster monitoring permission required")
  await expect(detail).toHaveCount(0)
  await expect(probe).toContainText("local-fixture")
  const beforeRevoke = clusterCalls
  await page.clock.fastForward(31_000)
  expect(clusterCalls).toBe(beforeRevoke)
})

for (const scenario of [
  "unconfigured",
  "unavailable",
  "empty",
  "offline",
  "stale",
  "conflict",
  "forbidden",
  "api-denied",
] as const) {
  test(`cluster monitor ${scenario}`, async ({ page }) => {
    let calls = 0
    if (scenario === "unconfigured") await page.clock.install()
    await page.route("**/apiv1/**", async (route) => {
      if (route.request().url().endsWith("/sys/monitor/metrics"))
        return route.fulfill(encrypted(localMetrics))
      if (!route.request().url().endsWith("/sys/monitor/cluster_metrics"))
        return route.fulfill(encrypted({ enabled: false }))
      calls++
      if (scenario === "api-denied")
        return route.fulfill({
          status: 403,
          ...encrypted({ code: 403, message: "Forbidden" }),
        })
      const body = decryptResponseData(route.request().postDataBuffer()!) as {
        selected_id: string | null
      }
      const data = response(body.selected_id, scenario === "empty" ? [] : nodes)
      if (scenario === "unconfigured") data.configured = false
      if (scenario === "unavailable") data.available = false
      if (["offline", "stale", "conflict"].includes(scenario)) {
        data.sample_fresh = false
        if (data.selected)
          data.selected = {
            ...data.selected,
            online: scenario !== "offline",
            conflict: scenario === "conflict",
          }
      }
      return route.fulfill(encrypted(data))
    })
    const probe = await mount(page, scenario !== "forbidden")
    if (["offline", "stale", "conflict"].includes(scenario))
      await probe.getByRole("button", { name: /View node-a/ }).click()
    const text = {
      unconfigured: "Cluster monitoring is not configured",
      unavailable: "Monitoring storage is unavailable",
      empty: "No node reports received",
      offline: "Reports interrupted",
      stale: "The sample is not ready",
      conflict: "Multiple active reporters",
      forbidden: "Cluster monitoring permission required",
      "api-denied": "Unable to read monitoring data",
    }
    await expect(probe).toContainText(text[scenario])
    await expect(probe).not.toContainText("node-a-host")
    if (scenario === "forbidden") expect(calls).toBe(0)
    if (["unconfigured", "empty", "unavailable", "forbidden", "api-denied"].includes(scenario))
      await expect(probe).toContainText("local-fixture")
    if (scenario === "unconfigured") {
      const before = calls
      await page.clock.fastForward(61_000)
      await expect(probe).toContainText("local-fixture")
      expect(calls).toBe(before)
      await probe.getByRole("button", { name: "Refresh", exact: true }).click()
      await expect.poll(() => calls).toBe(before + 1)
    }
  })
}

test("directory pages preserve cluster-wide counts and identify only the diagnosed application run", async ({ page }) => {
  const directory = [
    nodes[0]!,
    node("node-b", "host", "run-node-a"),
    ...Array.from({ length: 18 }, (_, index) => node(`other-${index}`)),
    { ...node("offline"), online: false },
    { ...node("conflicting"), conflict: true },
    { ...node("conflicting", "application", "another-run"), conflict: true },
  ]
  const offsets: number[] = []
  await page.route("**/apiv1/**", async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith("/sys/monitor/metrics"))
      return route.fulfill(encrypted(localMetrics))
    if (!path.endsWith("/sys/monitor/cluster_metrics"))
      return route.fulfill(encrypted({ enabled: false }))
    const { selected_id, offset, limit } = decryptResponseData(
      route.request().postDataBuffer()!
    ) as { selected_id: string | null; offset: number; limit: number }
    offsets.push(offset)
    return route.fulfill(encrypted(response(selected_id, directory, offset, limit)))
  })

  const probe = await mount(page)
  const marker = probe.getByRole("row").filter({ hasText: "Last diagnosed instance" })
  await expect(marker).toHaveCount(1)
  await expect(marker).toContainText("node-a")
  await expect(probe.getByRole("button", { name: /^View offline/ })).toHaveCount(0)
  const expectGlobalCounts = async () => {
    const counts = { Online: 22, Offline: 1, "Conflicting reporters": 2 }
    for (const [label, count] of Object.entries(counts)) {
      const metric = probe.locator("dt").filter({ hasText: new RegExp(`^${label}$`) })
      await expect(metric.locator("..").locator("dd")).toHaveText(String(count))
    }
  }
  await expectGlobalCounts()
  await probe.getByRole("button", { name: "Next", exact: true }).click()
  await expect(probe.getByRole("button", { name: /^View offline/ })).toBeVisible()
  await expect(marker).toHaveCount(0)
  await expectGlobalCounts()
  expect(offsets).toEqual([0, 20])
  await expect(probe).toContainText("local-fixture")
})

test("single instance shows shared diagnostics while waiting for its first sample", async ({ page }) => {
  let samplingReady = false
  await page.route("**/apiv1/**", async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith("/sys/monitor/metrics"))
      return route.fulfill(encrypted({
        ...localMetrics,
        hourly_stats: [
          { hour: "2026-12-12T06:00:00Z", total: 1, errors: 0, avg_latency_ms: 1000 },
          { hour: "2026-12-12T07:00:00Z", total: 99, errors: 0, avg_latency_ms: 100 },
        ],
        snapshot: { ...localMetrics.snapshot, sampled_at_ms: samplingReady ? Date.now() : 0 },
      }))
    if (path.endsWith("/sys/monitor/cluster_metrics"))
      return route.fulfill(encrypted(response(null, [nodes[0]!])))
    return route.fulfill(encrypted({ enabled: false }))
  })
  const probe = await mount(page)
  await expect(probe).toContainText("The sample is not ready")
  await expect(probe.getByRole("button", { name: /^View node-a/ })).toBeVisible()
  await expect(probe).toContainText("Business Overview")
  await expect(probe.getByText("Avg Latency", { exact: true }).locator(".."))
    .toContainText("109 ms")
  await expect(probe).not.toContainText("local-fixture")
  samplingReady = true
  await probe.getByRole("button", { name: "Refresh", exact: true }).click()
  await expect(probe).toContainText("local-fixture")
  await expect(probe).not.toContainText("The sample is not ready")
})
