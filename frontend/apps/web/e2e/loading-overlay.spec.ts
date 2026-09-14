import { expect, test } from "@playwright/test"

test("first-load spinner works before JavaScript and disappears after hydration", async ({ page }) => {
  let releaseScripts!: () => void
  const scriptsReady = new Promise<void>((resolve) => {
    releaseScripts = resolve
  })
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  await page.route("**/*", async (route) => {
    if (route.request().resourceType() === "script") await scriptsReady
    await route.continue()
  })

  try {
    await page.goto("/signin", { waitUntil: "commit" })
    const overlay = page.locator("div").filter({
      has: page.locator(":scope > svg.lucide-loader-circle"),
    })
    await expect(overlay).toBeAttached()
    await expect(overlay).toHaveCSS("position", "fixed")
    await expect(overlay).toHaveCSS("animation-delay", "0.3s")

    // Inspect both sides of the delay without timing-sensitive wall-clock assertions.
    await overlay.evaluate((element) => {
      const animation = element.getAnimations()[0]
      animation.pause()
      animation.currentTime = 100
    })
    await expect(overlay).toHaveCSS("visibility", "hidden")
    await overlay.evaluate((element) => {
      element.getAnimations()[0].currentTime = 650
    })
    await expect(overlay).toBeVisible()
    await expect(overlay).toHaveCSS("opacity", "1")

    releaseScripts()
    await expect(page.locator('input[type="password"]')).toBeVisible()
    await expect(overlay).toHaveCount(0)
    expect(errors).toEqual([])
  } finally {
    releaseScripts()
    await page.unrouteAll({ behavior: "wait" })
  }
})

test("unauthenticated protected page reaches signin without a leftover overlay", async ({ page }) => {
  await page.goto("/upms/users")
  await expect(page).toHaveURL(/\/signin/)
  await expect(page.locator('input[type="password"]')).toBeVisible()
  await expect(page.locator("svg.lucide-loader-circle")).toHaveCount(0)
})
