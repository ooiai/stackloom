import { expect, test, type Page, type Request } from "@playwright/test"

const account = process.env.STACKLOOM_E2E_ACCOUNT
const password = process.env.STACKLOOM_E2E_PASSWORD
const h5BaseURL = process.env.STACKLOOM_E2E_H5_BASE_URL
const hostRules = process.env.STACKLOOM_E2E_HOST_RULES
const approvedApiOrigin = process.env.STACKLOOM_E2E_API_ORIGIN

// Opt-in live test. No saved trace, password, or token artifacts.
test.use({
  actionTimeout: 20_000,
  navigationTimeout: 30_000,
  trace: "off",
  screenshot: "off",
  video: "off",
  launchOptions: hostRules
    ? { args: [`--host-resolver-rules=${hostRules}`] }
    : {},
})

test("live Web and H5 sessions survive independent refresh and logout", async ({
  page,
  browser,
}) => {
  test.skip(
    process.env.STACKLOOM_E2E_LIVE_AUTH !== "1" ||
      !account ||
      !password ||
      !h5BaseURL ||
      !approvedApiOrigin,
    "Requires explicit live auth opt-in, credentials, H5 URL, and disabled captcha",
  )
  test.setTimeout(120_000)
  const restrictApiDestination = async (target: Page) => {
    await target.route("**/apiv1/**", (route) => {
      if (new URL(route.request().url()).origin !== approvedApiOrigin) {
        return route.abort("blockedbyclient")
      }
      return route.continue()
    })
  }
  await restrictApiDestination(page)
  const profileResponse = (target: Page) =>
    target.waitForResponse((response) =>
      response.url().endsWith("/apiv1/shared/profile/get"),
    )

  const webCaptchaConfig = page.waitForResponse((response) =>
    response.url().endsWith("/apiv1/sys/captcha/slider/config"),
  )
  await page.goto("/signin")
  expect((await webCaptchaConfig).status()).toBe(200)
  await page.locator("#form-signin-account").fill(account!)
  await page.locator("#form-signin-password").fill(password!)
  await page.getByRole("button", { name: "登录", exact: true }).click()
  await page.getByRole("button", { name: "确认登录", exact: true }).click()
  await page.waitForURL((url) => !url.pathname.includes("signin"))
  console.info("Web login passed")
  const initialProfile = profileResponse(page)
  await page.goto("/upms/users")
  expect((await initialProfile).status()).toBe(200)
  await expect(page.getByRole("table")).toContainText(account!)

  let navigationDocuments = 0
  const trackDocument = (request: Request) => {
    if (request.isNavigationRequest() && request.frame() === page.mainFrame()) {
      navigationDocuments += 1
    }
  }
  page.on("request", trackDocument)
  await page.evaluate(() =>
    Reflect.set(window, "__stackloomNavigationProbe", true),
  )
  const rolesResponse = page.waitForResponse((response) =>
    response.url().endsWith("/apiv1/base/roles/tree"),
  )
  await page.getByRole("button", { name: "用权管理", exact: true }).click()
  await page.locator('a[href="/upms/roles"]:visible').click()
  expect((await rolesResponse).status()).toBe(200)
  await expect(
    page.getByRole("heading", { name: "角色管理", exact: true }),
  ).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(/\/upms\/users$/)
  await expect(page.getByRole("table")).toContainText(account!)
  await page.goForward()
  await expect(page).toHaveURL(/\/upms\/roles$/)
  await expect(
    page.getByRole("heading", { name: "角色管理", exact: true }),
  ).toBeVisible()
  await page.getByRole("button", { name: "用权管理", exact: true }).click()
  await page.locator('a[href="/upms/users"]:visible').click()
  await expect(page.getByRole("table")).toContainText(account!)
  expect(
    await page.evaluate(() =>
      Reflect.get(window, "__stackloomNavigationProbe"),
    ),
  ).toBe(true)
  expect(navigationDocuments).toBe(0)
  page.off("request", trackDocument)
  console.info(
    "Real menu clicks and browser history preserved document and user data",
  )

  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  const h5 = await mobile.newPage()
  await restrictApiDestination(h5)
  try {
    const h5CaptchaConfig = h5.waitForResponse((response) =>
      response.url().endsWith("/apiv1/sys/captcha/slider/config"),
    )
    await h5.goto(new URL("/signin", h5BaseURL!).href)
    expect((await h5CaptchaConfig).status()).toBe(200)
    await h5.locator("#h5-signin-account").fill(account!)
    await h5.locator("#h5-signin-password").fill(password!)
    await h5.getByRole("button", { name: "继续", exact: true }).click()
    await h5.getByRole("button", { name: "登录", exact: true }).click()
    await h5.waitForURL((url) => url.pathname === "/")
    console.info("H5 login passed")
    const h5Profile = profileResponse(h5)
    await h5.getByRole("link", { name: "账号", exact: true }).click()
    const h5Response = await h5Profile
    expect(h5Response.status()).toBe(200)

    const webAfterH5Login = profileResponse(page)
    await page.reload()
    const webResponse = await webAfterH5Login
    expect(webResponse.status()).toBe(200)
    console.info("Web authorized after H5 login")
    await expect(page.getByRole("table")).toContainText(account!)

    // Replay the real authenticated read under another client. No token output.
    const request = webResponse.request()
    const headers = await request.allHeaders()
    const h5Headers = await h5Response.request().allHeaders()
    const mismatched = await page.request.fetch(request.url(), {
      method: request.method(),
      headers: {
        ...headers,
        "x-client-id": h5Headers["x-client-id"],
        scope: h5Headers.scope,
      },
      data: request.postDataBuffer() ?? undefined,
    })
    expect(mismatched.status()).toBe(401)
    console.info("Wrong-client bearer denied")

    // Exercise the application's actual refresh coordinator in this dev-server test.
    const refreshed = await page.evaluate(async (moduleURL) => {
      const http = await import(moduleURL)
      return Boolean(await http.refreshToken())
    }, "/src/shared/api/http/client.ts")
    expect(refreshed).toBe(true)
    console.info("Web refresh passed")

    const h5AfterWebRefresh = profileResponse(h5)
    await h5.reload()
    expect((await h5AfterWebRefresh).status()).toBe(200)
    const h5Logout = h5.waitForResponse((response) =>
      response.url().endsWith("/apiv1/auth/signin/logout"),
    )
    await h5.getByRole("button", { name: "退出登录", exact: true }).click()
    expect((await h5Logout).status()).toBe(200)
    await h5.waitForURL((url) => url.pathname === "/signin")

    const webAfterH5Logout = profileResponse(page)
    await page.reload()
    expect((await webAfterH5Logout).status()).toBe(200)
    console.info("Web authorized after H5 logout")
    await expect(page.getByRole("table")).toContainText(account!)

    await page
      .getByRole("button", { name: "打开用户菜单", exact: true })
      .click()
    await page.getByRole("menuitem", { name: "退出登录", exact: true }).click()
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "退出登录", exact: true })
      .click()
    await page.waitForURL((url) => url.pathname === "/signin")
    const stored = await page.evaluate(async (moduleURL) => {
      const { webSession } = await import(moduleURL)
      return Boolean(webSession.get())
    }, "/src/shared/api/http/session.ts")
    expect(stored).toBe(false)
    await page.goBack()
    await expect(page).toHaveURL(/\/signin(?:\?|$)/)
    await expect(page.getByRole("table")).toHaveCount(0)
    await page.goto("/upms/users")
    await expect(page).toHaveURL(/\/signin(?:\?|$)/)
    await expect(page.getByRole("table")).toHaveCount(0)
    console.info(
      "Logout blocks history restoration and direct protected-page access",
    )
  } finally {
    await mobile.close()
  }
})
