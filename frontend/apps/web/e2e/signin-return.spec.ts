import { expect, test, type Page } from "@playwright/test"
import { encryptRequestData } from "../../../packages/http/src/request-crypto"

const destination = "/upms/users?keyword=team%2B1&size=10#list"
const user = { id: "1", username: "fixture", tenant_id: "10" }

async function signIn(page: Page, expected = destination) {
  await page.locator("input[name=account]").fill(user.username)
  await page.locator("input[name=password]").fill("fixture-password")
  await page.getByRole("button", { name: "登录", exact: true }).click()
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "确认登录" })
    .click()
  await expect(page).toHaveURL(expected)
  if (expected === destination)
    await expect(page.getByRole("table")).toContainText(user.username)
}

async function mockSession(page: Page) {
  const session = {
    expired: false,
    refreshAttempts: 0,
    exchanges: 0,
    user: { ...user },
  }
  await page.route("**/apiv1/**", async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith("/notifications/stream")) return
    const refresh = path.endsWith("/signin/refresh_token")
    if (refresh) session.refreshAttempts++
    if (path.endsWith("/providers/exchange")) session.exchanges++
    const rejected =
      session.expired && (refresh || path.endsWith("/profile/get"))
    let data: unknown = { enabled: false, items: [], total: 0, unread_count: 0 }
    if (path.endsWith("/signin/tenants"))
      data = [
        {
          ...session.user,
          user_id: session.user.id,
          status: 1,
          membership_id: "2",
          tenant_name: "Fixture",
          role_names: [],
        },
      ]
    if (path.endsWith("/providers/google/login"))
      data = {
        redirect_url: new URL(
          "/oauth/callback?provider=google&state=test&code=fixture",
          page.url()
        ).href,
      }
    if (
      path.endsWith("/signin/account") ||
      path.endsWith("/providers/exchange")
    )
      data = {
        access_token: "fixture",
        refresh_token: "refresh",
        expires_at: 900000,
        refresh_expires_at: 7200000,
      }
    if (path.endsWith("/header_context"))
      data = { user: session.user, menu_codes: [], perm_codes: [] }
    if (path.endsWith("/users/page")) data = { items: [user], total: 1 }
    if (path.endsWith("/profile/get")) data = session.user
    if (rejected) data = { code: refresh ? 400002 : 400008, message: "expired" }
    await route.fulfill({
      status: rejected ? 401 : 200,
      contentType: "application/octet-stream",
      body: Buffer.from(encryptRequestData(data, "signin-return")),
    })
  })

  return session
}

test("protected links, logout and an expired session restore the full URL after signin", async ({
  page,
}) => {
  const session = await mockSession(page)
  const checkReturn = async (anonymous = false) => {
    await expect(page.locator("input[name=account]")).toBeVisible()
    const params = new URL(page.url()).searchParams
    if (anonymous) expect(params.get("returnTo")).toBe(destination)
    else {
      expect(params.has("returnTo")).toBe(false)
      expect(params.get("resume")).toBeTruthy()
    }
  }
  await page.goto(destination)
  await checkReturn(true)
  await signIn(page)
  await logout(page)
  await checkReturn()
  await signIn(page)

  session.expired = true
  await page.reload()
  await checkReturn()
  expect(session.refreshAttempts).toBe(1)
  session.expired = false
  await signIn(page)
})

test("OAuth restores the protected URL after the provider round trip", async ({
  page,
}) => {
  const session = await mockSession(page)
  await page.goto(`/signin?returnTo=${encodeURIComponent(destination)}`)
  await page.getByRole("button", { name: "使用 Google 登录" }).click()
  await expect(page).toHaveURL(destination)
  expect(session.exchanges).toBe(1)
})

test("an external return URL falls back to the dashboard", async ({ page }) => {
  await mockSession(page)
  await page.goto("/signin?returnTo=%2F%2Fexample.invalid")
  await signIn(page, "/dashboard")
})

async function logout(page: Page) {
  await page.getByRole("button", { name: "打开用户菜单" }).click()
  await page.getByRole("menuitem", { name: "退出登录" }).click()
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "退出登录" })
    .click()
  await expect(page.locator("#form-signin-account")).toBeVisible()
}

for (const field of ["id", "tenant_id"] as const) {
  test(`changing ${field} does not restore the last user's page`, async ({
    page,
  }) => {
    const session = await mockSession(page)
    await page.goto(destination)
    await signIn(page)
    await logout(page)
    await page.reload()
    session.user[field] = "other"
    await signIn(page, "/dashboard")
  })
}

for (const same of [true, false]) {
  test(`OAuth after logout with ${same ? "the same" : "another"} user`, async ({
    page,
  }) => {
    const session = await mockSession(page)
    await page.goto(destination)
    await signIn(page)
    await logout(page)
    if (!same) session.user.id = "other"
    await page.getByRole("button", { name: "使用 Google 登录" }).click()
    await expect(page).toHaveURL(same ? destination : "/dashboard")
    expect(session.exchanges).toBe(1)
  })
}
