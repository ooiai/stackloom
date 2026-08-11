import { expect, test, type Page } from "@playwright/test"

const account = process.env.STACKLOOM_E2E_ACCOUNT
const password = process.env.STACKLOOM_E2E_PASSWORD

async function completeSliderCaptcha(page: Page) {
  const control = page.locator(".rc-slider-captcha-control")
  const handle = page.locator(".rc-slider-captcha-control-button")

  await expect(control).toBeVisible()
  const controlBox = await control.boundingBox()
  const handleBox = await handle.boundingBox()

  if (!controlBox || !handleBox) {
    throw new Error("Slider captcha geometry is unavailable")
  }

  const startX = handleBox.x + handleBox.width / 2
  const startY = handleBox.y + handleBox.height / 2
  const distance = controlBox.width - handleBox.width - 2

  await page.mouse.move(startX, startY)
  await page.mouse.down()
  await page.mouse.move(startX + distance, startY, { steps: 20 })
  await page.mouse.up()

  await expect(page.getByText(/验证成功|Verification successful/)).toBeVisible()
}

async function signIn(page: Page, returnTo = "/dashboard") {
  if (!account || !password) {
    throw new Error("STACKLOOM_E2E_ACCOUNT and STACKLOOM_E2E_PASSWORD are required")
  }

  await page.goto(`/signin?returnTo=${encodeURIComponent(returnTo)}`)
  await page.getByRole("textbox", { name: /用户名|Username/ }).fill(account)
  await page.getByRole("textbox", { name: /密码|Password/ }).fill(password)
  await page.getByRole("button", { name: /^(登录|Sign in)$/ }).click()
  await completeSliderCaptcha(page)

  const tenantDialog = page.getByRole("dialog", { name: /选择登录组织|Choose an organization/ })
  await expect(tenantDialog).toBeVisible()
  await tenantDialog.getByRole("button").first().click()
  await tenantDialog.getByRole("button", { name: /确认登录|Continue/ }).click()
  await expect(page).toHaveURL((url) => `${url.pathname}${url.search}` === returnTo)
}

test("public shell preserves locale, theme, legal routes, and 404", async ({ page, context }) => {
  await context.addCookies([
    {
      name: "locale",
      value: "en-US",
      domain: new URL(test.info().project.use.baseURL as string).hostname,
      path: "/",
    },
  ])
  await page.goto("/signin")
  await expect(page.getByRole("heading", { name: "Sign in to your account" })).toBeVisible()

  await page.goto("/pricing")
  const originalTheme = await page.locator("html").getAttribute("class")
  await page.keyboard.press("d")
  await expect.poll(() => page.locator("html").getAttribute("class")).not.toBe(originalTheme)

  for (const route of ["/privacy", "/terms"]) {
    await page.goto(route)
    await expect(page.locator("body")).not.toContainText(/这页可能在外星球度假了|Page not found/i)
  }

  await page.goto("/__stackloom_missing_route__")
  await expect(
    page.getByRole("heading", { name: /外星球|vacationing on another planet|not found/i })
  ).toBeVisible()
})

test("authenticated member and admin flows remain reachable", async ({ page }) => {
  test.skip(!account || !password, "Set StackLoom E2E credentials to run authenticated baseline")

  await signIn(page, "/member")
  await expect(page.getByRole("heading", { name: /成员管理|Members/ })).toBeVisible()

  await signIn(page, "/upms/users?keyword=admin")
  await expect(page.getByRole("heading", { name: /用户管理|Users/ })).toBeVisible()

  if (new URL(test.info().project.use.baseURL as string).hostname === "stackloomdev.ooiai.com") {
    await page.goto("/upms/roles")
    await page.goBack()
    await expect(page).toHaveURL(/\/upms\/users\?keyword=admin$/)
  }

  await page.getByRole("button", { name: /添加用户|Add user/ }).click()
  const fileInput = page.locator('input[type="file"]')
  await expect(fileInput).toHaveAttribute("accept", "image/*")
  await expect(page.getByRole("button", { name: /创建|Create/ })).toBeVisible()
})
