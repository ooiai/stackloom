import { expect, test, type Page } from "@playwright/test"

async function ready(page: Page) {
  await page.goto("/signin")
  await expect(page.locator('input[type="password"]')).toBeVisible()
}

test("login image sizes and error-page recovery survive image failure", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  const errors: string[] = []
  page.on("pageerror", error => errors.push(error.message))
  await ready(page)
  const logo = page.locator('img[src="/svg/logo.svg"]')
  await expect(logo).toHaveCSS("width", "44px")
  await expect(logo).toHaveCSS("height", "44px")
  const banner = page.getByRole("complementary")
  await expect(banner).toHaveCSS("background-image", /\/images\/signin-dawn\.webp/)
  await expect(banner).toHaveCSS("width", "624px")

  await page.goto("/signup")
  await expect(logo).toHaveCSS("width", "40px")
  await expect(logo).toHaveCSS("height", "40px")
  const hero = page.locator('img[src="/svg/signup.svg"]')
  await expect(hero).toHaveCSS("width", "576px")

  await page.route("**/svg/404.svg", route => route.fulfill({ status: 404, body: "" }))
  await page.goto("/missing-image-recovery-page")
  await expect(page.locator('[data-image-state="error"]')).toBeVisible()
  await expect(page.locator("h2")).toBeVisible()
  await expect(page.locator('a[href="/"]')).toBeVisible()
  expect(errors).toEqual([])
})

test("Image keeps dimensions through loading, error and source recovery", async ({
  page,
}) => {
  await ready(page)
  let release!: () => void
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route("**/slow-probe.png", async (route) => {
    await pending
    await route.fulfill({ status: 404, body: "" })
  })
  try {
    await page.evaluate(async () => {
      const path = "/e2e/fixtures/shared-ui-probes.tsx"
      ;(await import(path)).mountImageProbe("/slow-probe.png")
    })
    const frame = page.getByTestId("image-probe").locator("[data-image-state]")
    await expect(frame).toHaveAttribute("data-image-state", "loading")
    await expect(frame).toHaveCSS("width", "48px")
    await expect(frame).toHaveCSS("height", "48px")
    release()
    await expect(frame).toHaveAttribute("data-image-state", "error")
    await expect(page.getByRole("img", { name: "Probe image" })).toBeVisible()
    await expect(frame).toHaveCSS("width", "48px")
    await page.getByRole("button", { name: "Valid source" }).click()
    await expect(frame).toHaveAttribute("data-image-state", "loaded")
    await expect(frame).toHaveCSS("width", "48px")
    await page.getByRole("button", { name: "Broken source" }).click()
    await expect(frame).toHaveAttribute("data-image-state", "error")
  } finally {
    release()
    await page.unrouteAll({ behavior: "wait" })
  }
})

for (const [name, width] of Object.entries({
  tenant: 512,
  forgot: 448,
  password: 448,
  invite: 512,
  roles: 512,
  menus: 576,
  perms: 512,
  secret: 448,
  send: 768,
  template: 768,
  rule: 896,
})) {
  test(`${name} dialog retains title, dimensions, closing and focus`, async ({
    page,
  }) => {
    await ready(page)
    await page.evaluate(async (name) => {
      const path = "/e2e/fixtures/shared-ui-probes.tsx"
      await (await import(path)).mountDialogProbe(name)
    }, name)
    const trigger = page.getByTestId("open-dialog")
    await trigger.click()
    const dialog = page.getByRole("dialog")
    await expect(dialog).toBeVisible()
    await expect(dialog).toHaveAttribute("aria-labelledby", /.+/)
    await expect(dialog).toHaveCSS("width", `${width}px`)
    if (name === "send" || name === "template") {
      const input = dialog.locator("textarea")
      await input.fill("Draft retained\nSecond line")
      await expect(input).toHaveCSS("field-sizing", "fixed")
      await page.evaluate(async () => {
        const path = "/e2e/fixtures/shared-ui-probes.tsx"
        ;(await import(path)).setProbeBusy(true)
      })
      await expect(input).toBeDisabled()
      await page.keyboard.press("Escape")
      await expect(dialog).toBeVisible()
      await expect(input).toHaveValue("Draft retained\nSecond line")
      await page.evaluate(async () => {
        const path = "/e2e/fixtures/shared-ui-probes.tsx"
        ;(await import(path)).setProbeBusy(false)
      })
    }
    await page.keyboard.press("Escape")
    if (name === "secret") {
      await expect(dialog).toBeVisible()
      await dialog.getByRole("button", { name: /close/i }).click()
    }
    await expect(dialog).toHaveCount(0)
    await expect(trigger).toBeFocused()
  })
}

test("recipient checkbox toggles once by label and keyboard and respects disabled", async ({
  page,
}) => {
  await ready(page)
  await page.evaluate(async () => {
    const path = "/e2e/fixtures/shared-ui-probes.tsx"
    await (await import(path)).mountDialogProbe("picker")
  })
  const picker = page.getByTestId("picker")
  const checkbox = picker.getByRole("checkbox")
  await picker.getByText("Recipient One", { exact: true }).click()
  await expect(checkbox).toBeChecked()
  await expect(picker.locator("output")).toHaveText("1")
  await checkbox.focus()
  await page.keyboard.press("Space")
  await expect(checkbox).not.toBeChecked()
  await expect(picker.locator("output")).toHaveText("2")
  await page.evaluate(async () => {
    const path = "/e2e/fixtures/shared-ui-probes.tsx"
    ;(await import(path)).setProbeBusy(true)
  })
  await expect(checkbox).toBeDisabled()
})

test("Web confirmation adapter shares context and existing default labels", async ({
  page,
}) => {
  await ready(page)
  await page.evaluate(async () => {
    const path = "/e2e/fixtures/shared-ui-probes.tsx"
    ;(await import(path)).mountConfirmationProbe()
  })
  await page.getByTestId("open-confirmation").click()
  const dialog = page.getByRole("alertdialog")
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeVisible()
  await dialog.getByRole("button", { name: "Continue" }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByTestId("confirmed")).toHaveText("1")
})

test("Canvas extraction preserves dimensions, format and filenames", async ({
  page,
}) => {
  await ready(page)
  const outputs = await page.evaluate(async () => {
    const path = "/e2e/fixtures/shared-ui-probes.tsx"
    return (await import(path)).runImageProcessingProbe()
  })
  expect(outputs).toEqual([
    { name: "portrait.webp", type: "image/webp", width: 512, height: 256 },
    { name: "portrait.png", type: "image/png", width: 100, height: 50 },
    { name: "image.webp", type: "image/webp", width: 200, height: 200 },
  ])
})
