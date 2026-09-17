import { expect, test } from "@playwright/test"
import { encryptRequestData } from "../../../packages/http/src/request-crypto"

const encrypted = (data: unknown) => ({
  contentType: "application/octet-stream",
  body: Buffer.from(encryptRequestData(data, "observability-fixture")),
})

for (const scenario of [
  "healthy",
  "unconfigured",
  "upstream-down",
  "forbidden",
  "module-only",
  "legacy-code",
  "api-denied",
] as const) {
  test(`observability ${scenario}`, async ({ page }) => {
    let calls = 0
    await page.route("**/apiv1/**", async (route) => {
      if (!route.request().url().endsWith("/sys/observability/status")) {
        return route.fulfill(encrypted({ enabled: false }))
      }
      calls += 1
      if (scenario === "api-denied")
        return route.fulfill({
          status: 403,
          ...encrypted({ code: 403, message: "Forbidden" }),
        })
      const service = {
        configured: scenario !== "unconfigured",
        healthy: scenario === "healthy",
        public_url:
          scenario === "unconfigured" ? null : "https://monitor.example.test/",
      }
      return route.fulfill(
        encrypted({
          grafana: service,
          prometheus: service,
          targets_available: scenario === "healthy",
          targets: [
            {
              job: "stackloom",
              instance: "fixture:9464",
              health: "up",
              last_scrape: "2026-09-16T00:00:00Z",
            },
          ],
        }),
      )
    })
    await page.goto("/signin")
    await expect(page.locator('input[type="password"]')).toBeVisible()
    const permissionCodes = {
      forbidden: [],
      "module-only": ["SYSTEM:OBSERVABILITY"],
      "legacy-code": ["SYSTEM::OBSERVABILITY::READ"],
    }
    const denied = scenario in permissionCodes
    await page.evaluate(
      async (permCodes) => {
        const modulePath = "/e2e/fixtures/observability-probe.tsx"
        await (await import(modulePath)).mount("prometheus", permCodes)
      },
      denied
        ? permissionCodes[scenario as keyof typeof permissionCodes]
        : ["SYSTEM:OBSERVABILITY:READ"],
    )
    const probe = page.getByTestId("observability-probe")
    if (denied) {
      await expect(probe).toContainText("Monitoring permission required")
      expect(calls).toBe(0)
    } else if (scenario === "api-denied") {
      await expect(probe).toContainText("Unable to read monitoring status")
      await expect(probe.getByRole("link")).toHaveCount(0)
    } else if (scenario === "unconfigured") {
      await expect(probe).toContainText("Not configured")
      await expect(probe.getByRole("link")).toHaveCount(0)
    } else if (scenario === "upstream-down") {
      await expect(probe).toContainText("Service unavailable")
      await expect(probe).toContainText("Target status unavailable")
    } else {
      await expect(probe).toContainText("Healthy")
      await expect(probe.getByRole("table")).toContainText("fixture:9464")
      await expect(
        probe.getByRole("link", { name: "PromQL query" }),
      ).toHaveAttribute("href", "https://monitor.example.test/query")
      await expect(
        probe.getByRole("link", { name: "PromQL query" }),
      ).toHaveAttribute("rel", "noopener noreferrer")
      const before = calls
      await probe.getByRole("button", { name: "Refresh" }).click()
      await expect.poll(() => calls).toBeGreaterThan(before)
    }
  })
}
