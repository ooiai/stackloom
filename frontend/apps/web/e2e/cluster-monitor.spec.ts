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
const node = (name: string, scope = "application") => ({
  id: `${scope === "host" ? "host" : "app"}:${name}:instance:run-${name}`,
  node_id: name,
  instance_id: "instance",
  run_id: `run-${name}`,
  scope,
  last_seen_ms: Date.now(),
  online: true,
  conflict: false,
})
const nodes = [node("node-a"), node("node-b", "host")]
const response = (selectedId: string | null) => {
  const selected = nodes.find((item) => item.id === selectedId) ?? null
  return {
    configured: true,
    available: true,
    environment: "fixture",
    cluster: "main",
    nodes,
    total: nodes.length,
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
  await page.getByRole("button", { name: "Cluster nodes", exact: true }).click()
  await page.getByRole("button", { name: /View node-b/ }).click()
  const detail = page.getByRole("region", { name: "Selected node details" })
  await expect(detail).toContainText("node-b-host")
  await expect(detail).toContainText("Native host collection")
  expect(selections).toEqual([null, nodes[1]!.id])
  denied = true
  await page.getByRole("button", { name: "Refresh", exact: true }).click()
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Unable to read monitoring data" })
  ).toBeVisible()
  await expect(detail).toHaveCount(0)
  expect(errors).toEqual([])
})

test("node switch isolates late responses, stops local polling and clears revoked data", async ({
  page,
}) => {
  let localCalls = 0
  let clusterCalls = 0
  let delayA = false
  let releaseA: (() => void) | undefined
  let lateComplete = false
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
  await probe
    .getByRole("button", { name: "Cluster nodes", exact: true })
    .click()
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
  await page.clock.install()
  await page.clock.fastForward(31_000)
  await expect(detail).toContainText("node-b-host")
  expect(localCalls).toBe(beforeLocal)
  await page.evaluate(async () => {
    const path = "/e2e/fixtures/monitor-probe.tsx"
    ;(await import(path)).permissions(false)
  })
  await expect(probe).toContainText("Cluster monitoring permission required")
  await expect(detail).toHaveCount(0)
  const beforeRevoke = clusterCalls
  await page.clock.fastForward(31_000)
  expect(clusterCalls).toBe(beforeRevoke)
  await probe
    .getByRole("button", { name: "Current request instance", exact: true })
    .click()
  await expect(probe).toContainText("local-fixture")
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
      const data = response(body.selected_id)
      if (scenario === "unconfigured") data.configured = false
      if (scenario === "unavailable") data.available = false
      if (scenario === "empty") {
        data.nodes = []
        data.total = 0
      }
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
    await probe
      .getByRole("button", { name: "Cluster nodes", exact: true })
      .click()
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
  })
}
