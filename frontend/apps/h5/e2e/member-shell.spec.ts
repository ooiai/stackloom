import { expect, test, type Page, type Route } from "@playwright/test"

import {
  aesEncode,
  md5Encode,
} from "../../../packages/toolkit/src/persisted-state/storage-cipher"
import {
  decryptResponseData,
  encryptRequestData,
} from "../../../packages/http/src/request-crypto"

import { h5Profile, webProfile } from "./auth-profile"

test.use({ viewport: { width: 390, height: 844 } })

const PROFILE = {
  id: "user-1",
  username: "mobile.member",
  nickname: "Mobile Member",
  email: "member@example.com",
  phone: null,
  avatar_url: null,
  display_name: "Ada Mobile",
  employee_no: "H5-001",
  job_title: "Member",
  tenant_id: "tenant-1",
  tenant_name: "StackLoom Mobile",
}

const NOTIFICATION = {
  id: "notification-1",
  dispatch_id: "dispatch-1",
  title: "Maintenance",
  body: "The service restarts at 20:00.",
  action_url: "/account",
  read_at: null,
  archived_at: null,
  created_at: "2026-08-11T20:00:00Z",
}

function encryptedBody(value: unknown) {
  return Buffer.from(encryptRequestData(value, "member-shell-fixture"))
}

async function fulfillEncrypted(route: Route, value: unknown, status = 200) {
  await route.fulfill({
    status,
    contentType: "application/octet-stream",
    body: encryptedBody(value),
  })
}

async function expectH5RequestIdentity(route: Route) {
  const headers = await route.request().allHeaders()
  expect(headers.authorization).toBe("Bearer h5-e2e-access")
  expect(headers["x-client-id"]).toBe(h5Profile.clientId)
  expect(headers.scope).toBe(h5Profile.scope)
}

async function fulfillMemberEncrypted(
  route: Route,
  value: unknown,
  status = 200,
) {
  await expectH5RequestIdentity(route)
  await fulfillEncrypted(route, value, status)
}

async function captureUnhandledRejections(page: Page) {
  await page.addInitScript(() => {
    if (window.sessionStorage.getItem("h5-e2e-unhandled") === null) {
      window.sessionStorage.setItem("h5-e2e-unhandled", "0")
    }
    window.addEventListener("unhandledrejection", (event) => {
      const current = Number(
        window.sessionStorage.getItem("h5-e2e-unhandled") ?? "0",
      )
      window.sessionStorage.setItem("h5-e2e-unhandled", String(current + 1))
      event.preventDefault()
    })
  })
}

async function expectNoUnhandledRejections(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(() =>
        Number(window.sessionStorage.getItem("h5-e2e-unhandled") ?? "0"),
      ),
    )
    .toBe(0)
}

async function seedH5Session(page: Page) {
  await page.goto("/signin")
  const refreshExpiresAt = 9_999_999_999_999
  const token = JSON.stringify({
    access_token: "h5-e2e-access",
    expires_at: refreshExpiresAt,
    refresh_token: "h5-e2e-refresh",
    refresh_expires_at: refreshExpiresAt,
  })
  const encrypted = aesEncode(
    "PGweQYObtK4+uK8H",
    JSON.stringify({
      time: Date.now(),
      data: token,
      expire: refreshExpiresAt,
    }),
  )

  await page.evaluate(
    ({ key, value }) => window.localStorage.setItem(key, value),
    { key: md5Encode(`${h5Profile.storageNamespace}:token`), value: encrypted },
  )
}

async function mockMemberApis(page: Page) {
  await page.route("**/apiv1/shared/profile/get", (route) =>
    fulfillMemberEncrypted(route, PROFILE),
  )
  await page.route("**/apiv1/shared/notifications/unread_count", (route) =>
    fulfillMemberEncrypted(route, { count: 1 }),
  )
  await page.route("**/apiv1/shared/notifications/page", (route) =>
    fulfillMemberEncrypted(route, { items: [NOTIFICATION], total: 1 }),
  )
  await page.route("**/apiv1/shared/notifications/mark_read", (route) =>
    fulfillMemberEncrypted(route, null),
  )
  await page.route("**/apiv1/shared/notifications/mark_all_read", (route) =>
    fulfillMemberEncrypted(route, null),
  )
}

test("renders signin and the three protected mobile surfaces with a non-overlapping active navigation", async ({
  page,
}) => {
  await mockMemberApis(page)
  await page.goto("/signin")
  await expect(page.getByRole("heading", { name: "登录" })).toBeVisible()

  await seedH5Session(page)
  for (const surface of [
    { path: "/", heading: "首页", active: "首页" },
    { path: "/notifications", heading: "通知", active: "通知" },
    { path: "/account", heading: "账号", active: "账号" },
  ]) {
    await page.goto(surface.path)
    await expect(page.getByRole("heading", { name: surface.heading })).toBeVisible()
    await expect(
      page.getByRole("navigation", { name: "主要导航" }).getByRole("link", {
        name: surface.active,
      }),
    ).toHaveAttribute("aria-current", "page")
  }

  const header = await page.getByTestId("mobile-header").boundingBox()
  const content = await page.getByTestId("mobile-content").boundingBox()
  const navigation = await page.getByTestId("mobile-bottom-navigation").boundingBox()
  expect(header).not.toBeNull()
  expect(content).not.toBeNull()
  expect(navigation).not.toBeNull()
  expect(header!.y + header!.height).toBeLessThanOrEqual(content!.y + 1)
  expect(content!.y + content!.height).toBeLessThanOrEqual(navigation!.y + 1)
  expect(navigation!.y + navigation!.height).toBeLessThanOrEqual(844)
})

test("keeps the unauthenticated member-shell guard", async ({ page }) => {
  await page.addInitScript(() => window.localStorage.clear())
  await page.goto("/account")
  await expect(page).toHaveURL(/\/signin\?returnTo=%2Faccount/)
})

test("shows notification loading, empty, populated, and read paging behavior", async ({
  page,
}) => {
  let releaseFirstPage!: () => void
  const firstPagePending = new Promise<void>((resolve) => {
    releaseFirstPage = resolve
  })
  let pageRequestCount = 0
  let markedIds: string[] = []
  let markRequestCount = 0
  const pageOffsets: number[] = []
  let markedLastUnread = false
  let emptyOldPageResponseCount = 0

  const firstPageItems = Array.from({ length: 10 }, (_, index) => ({
    ...NOTIFICATION,
    id: `notification-${index + 1}`,
    dispatch_id: `dispatch-${index + 1}`,
    title: `Maintenance ${index + 1}`,
  }))
  const lastUnread = {
    ...NOTIFICATION,
    id: "notification-11",
    dispatch_id: "dispatch-11",
    title: "Maintenance 11",
  }

  await page.route("**/apiv1/shared/notifications/unread_count", (route) =>
    fulfillMemberEncrypted(route, { count: markedLastUnread ? 10 : 11 }),
  )
  await page.route("**/apiv1/shared/notifications/page", async (route) => {
    await expectH5RequestIdentity(route)
    pageRequestCount += 1
    const body = route.request().postDataBuffer()
    const payload = body
      ? (decryptResponseData(body) as {
          unread_only?: boolean
          limit?: number
          offset?: number
        })
      : {}
    pageOffsets.push(payload.offset ?? 0)
    if (pageRequestCount === 1) {
      await firstPagePending
      await fulfillEncrypted(route, { items: [], total: 0 })
      return
    }
    if (payload.offset === 10) {
      if (markedLastUnread) emptyOldPageResponseCount += 1
      await fulfillEncrypted(route, {
        items: markedLastUnread ? [] : [lastUnread],
        total: markedLastUnread ? 10 : 11,
      })
      return
    }
    await fulfillEncrypted(route, {
      items: firstPageItems,
      total: markedLastUnread ? 10 : 11,
    })
  })
  await page.route("**/apiv1/shared/notifications/mark_read", async (route) => {
    await expectH5RequestIdentity(route)
    markRequestCount += 1
    const body = route.request().postDataBuffer()
    const payload = body
      ? (decryptResponseData(body) as { ids: string[] })
      : { ids: [] }
    markedIds = payload.ids
    markedLastUnread = true
    await fulfillEncrypted(route, null)
  })

  await seedH5Session(page)
  await page.goto("/notifications")
  await expect(page.getByTestId("notifications-loading")).toBeVisible()
  releaseFirstPage()
  await expect(page.getByText("暂无通知")).toBeVisible()

  await page.getByRole("button", { name: "仅看未读" }).click()
  await expect(page.getByText("Maintenance 1", { exact: true })).toBeVisible()
  await page.getByRole("button", { name: "下一页" }).click()
  await expect(page.getByText("Maintenance 11", { exact: true })).toBeVisible()
  await page.getByRole("button", { name: "标为已读" }).click()
  await expect(page.getByText("第 1 / 1 页")).toBeVisible()
  await expect(page.getByText("Maintenance 1", { exact: true })).toBeVisible()
  expect(markedIds).toEqual(["notification-11"])
  expect(markRequestCount).toBe(1)
  expect(emptyOldPageResponseCount).toBe(1)
  expect(pageOffsets).toEqual([0, 0, 10, 10, 0])
})

test("ignores a deferred stale unread response after the all filter owns page two", async ({
  page,
}) => {
  let releaseUnreadPageTwo!: () => void
  const unreadPageTwoPending = new Promise<void>((resolve) => {
    releaseUnreadPageTwo = resolve
  })
  let unreadPageTwoStarted!: () => void
  const unreadPageTwoRequest = new Promise<void>((resolve) => {
    unreadPageTwoStarted = resolve
  })
  let staleResponseCompleted!: () => void
  const staleResponseCompletion = new Promise<void>((resolve) => {
    staleResponseCompleted = resolve
  })
  const requests: Array<{ unreadOnly: boolean; offset: number }> = []
  const pageItems = (prefix: string, start: number, count: number) =>
    Array.from({ length: count }, (_, index) => ({
      ...NOTIFICATION,
      id: `${prefix.toLowerCase()}-${start + index}`,
      dispatch_id: `${prefix.toLowerCase()}-dispatch-${start + index}`,
      title: `${prefix} ${start + index}`,
    }))

  await page.route("**/apiv1/shared/notifications/unread_count", (route) =>
    fulfillMemberEncrypted(route, { count: 11 }),
  )
  await page.route("**/apiv1/shared/notifications/page", async (route) => {
    await expectH5RequestIdentity(route)
    const body = route.request().postDataBuffer()
    const payload = body
      ? (decryptResponseData(body) as {
          unread_only?: boolean
          offset?: number
        })
      : {}
    const unreadOnly = payload.unread_only === true
    const offset = payload.offset ?? 0
    requests.push({ unreadOnly, offset })

    if (unreadOnly && offset === 10) {
      unreadPageTwoStarted()
      await unreadPageTwoPending
      await fulfillEncrypted(route, { items: [], total: 10 })
      staleResponseCompleted()
      return
    }
    if (offset === 10) {
      await fulfillEncrypted(route, {
        items: pageItems("All", 11, 1),
        total: 11,
      })
      return
    }
    await fulfillEncrypted(route, {
      items: pageItems(unreadOnly ? "Unread" : "All", 1, 10),
      total: 11,
    })
  })

  await seedH5Session(page)
  await page.goto("/notifications")
  await expect(page.getByText("All 1", { exact: true })).toBeVisible()

  const unreadFilter = page.getByRole("button", { name: "仅看未读" })
  await unreadFilter.click()
  await expect(page.getByText("Unread 1", { exact: true })).toBeVisible()
  await page.getByRole("button", { name: "下一页" }).click()
  await unreadPageTwoRequest

  await unreadFilter.click()
  await expect(unreadFilter).toHaveAttribute("aria-pressed", "false")
  await expect(page.getByText("All 1", { exact: true })).toBeVisible()
  await page.getByRole("button", { name: "下一页" }).click()
  await expect(page.getByText("All 11", { exact: true })).toBeVisible()
  await expect(page.getByText("第 2 / 2 页")).toBeVisible()
  expect(requests).toEqual([
    { unreadOnly: false, offset: 0 },
    { unreadOnly: true, offset: 0 },
    { unreadOnly: true, offset: 10 },
    { unreadOnly: false, offset: 0 },
    { unreadOnly: false, offset: 10 },
  ])

  releaseUnreadPageTwo()
  await staleResponseCompletion
  await page.waitForTimeout(100)

  await expect(unreadFilter).toHaveAttribute("aria-pressed", "false")
  await expect(page.getByText("All 11", { exact: true })).toBeVisible()
  await expect(page.getByText("第 2 / 2 页")).toBeVisible()
  expect(requests).toHaveLength(5)
})

test("contains rejected member mutations without unhandled rejections", async ({
  page,
}) => {
  await captureUnhandledRejections(page)
  await page.route("**/apiv1/shared/notifications/unread_count", (route) =>
    fulfillMemberEncrypted(route, { count: 1 }),
  )
  await page.route("**/apiv1/shared/notifications/page", (route) =>
    fulfillMemberEncrypted(route, { items: [NOTIFICATION], total: 1 }),
  )
  await page.route("**/apiv1/shared/notifications/mark_read", (route) =>
    fulfillMemberEncrypted(
      route,
      { code: 500, message: "fixture failure", error_key: "errors.unexpected" },
      500,
    ),
  )

  await seedH5Session(page)
  await page.goto("/notifications")
  await page.getByRole("button", { name: "标为已读" }).click()
  await page.waitForTimeout(100)
  await expectNoUnhandledRejections(page)

  await page.route("**/apiv1/shared/profile/get", (route) =>
    fulfillMemberEncrypted(route, PROFILE),
  )
  await page.route("**/apiv1/auth/signin/logout", (route) =>
    fulfillMemberEncrypted(
      route,
      { code: 500, message: "fixture failure", error_key: "errors.unexpected" },
      500,
    ),
  )
  const webStorageKey = md5Encode(`${webProfile.storageNamespace}:token`)
  await page.evaluate(
    ({ key }) => window.localStorage.setItem(key, "web-session-sentinel"),
    { key: webStorageKey },
  )
  await page.goto("/account")
  await page.getByRole("button", { name: "退出登录" }).click()
  await expect(page).toHaveURL(/\/signin(?:\?|$)/)
  await expectNoUnhandledRejections(page)
  const storage = await page.evaluate(
    ({ h5Key, webKey }) => ({
      h5: window.localStorage.getItem(h5Key),
      web: window.localStorage.getItem(webKey),
    }),
    {
      h5Key: md5Encode(`${h5Profile.storageNamespace}:token`),
      webKey: webStorageKey,
    },
  )
  expect(storage.h5).toBeNull()
  expect(storage.web).toBe("web-session-sentinel")
})

test("shows a recoverable notification error state", async ({ page }) => {
  await page.route("**/apiv1/shared/notifications/unread_count", (route) =>
    fulfillEncrypted(route, { count: 0 }),
  )
  await page.route("**/apiv1/shared/notifications/page", (route) =>
    fulfillEncrypted(
      route,
      { code: 500, message: "fixture failure", error_key: "errors.unexpected" },
      500,
    ),
  )

  await seedH5Session(page)
  await page.goto("/notifications")
  await expect(page.getByRole("alert")).toContainText("通知加载失败")
  await expect(page.getByRole("button", { name: "重试" })).toBeVisible()
})

async function prepareAccountLogin(
  page: Page,
  change: { user_id?: string; tenant_id?: string } = {},
) {
  await page.route("**/apiv1/sys/captcha/slider/config", (route) =>
    fulfillEncrypted(route, { enabled: false }),
  )
  await page.route("**/apiv1/auth/signin/tenants", (route) =>
    fulfillEncrypted(route, [
      {
        ...PROFILE,
        user_id: PROFILE.id,
        ...change,
        membership_id: "member-1",
        status: 1,
        role_names: [],
      },
    ]),
  )
  await page.route("**/apiv1/auth/signin/account", (route) =>
    fulfillEncrypted(route, {
      access_token: "h5-e2e-access",
      refresh_token: "h5-e2e-refresh",
      expires_at: 900000,
      refresh_expires_at: 7200000,
    }),
  )
  await mockMemberApis(page)
  await page.route("**/apiv1/auth/signin/logout", (route) =>
    fulfillMemberEncrypted(route, null),
  )
  await seedH5Session(page)
}

async function signInAgain(page: Page) {
  await page.locator("#h5-signin-account").fill(PROFILE.username)
  await page.locator("#h5-signin-password").fill("fixture-password")
  await page.locator('button[type="submit"]').click()
  await page.getByRole("dialog").getByRole("button", { name: /^(登录|Sign in)$/ }).click()
}

test("changes theme and locale through the real providers, then logs out without changing Web storage", async ({
  page,
}) => {
  await prepareAccountLogin(page)
  const webStorageKey = md5Encode(`${webProfile.storageNamespace}:token`)
  await page.evaluate(
    ({ key }) => window.localStorage.setItem(key, "web-session-sentinel"),
    { key: webStorageKey },
  )
  await page.goto("/account?tab=settings#theme")

  await page.getByRole("switch", { name: "深色模式" }).click()
  await expect(page.locator("html")).toHaveClass(/dark/)
  expect(await page.evaluate(() => window.localStorage.getItem("theme"))).toBe(
    "dark",
  )

  await page.getByRole("button", { name: "English" }).click()
  await expect(page.locator("html")).toHaveAttribute("lang", "en-US")
  await expect(page.getByRole("heading", { name: "Account" })).toBeVisible()

  await page.getByRole("button", { name: "Sign out" }).click()
  await expect(page).toHaveURL(/\/signin(?:\?|$)/)
  const logoutUrl = new URL(page.url())
  expect(logoutUrl.pathname).toBe("/signin")
  expect(logoutUrl.searchParams.has("returnTo")).toBe(false)
  expect(logoutUrl.searchParams.get("resume")).toBeTruthy()
  const storage = await page.evaluate(
    ({ h5Key, webKey }) => ({
      h5: window.localStorage.getItem(h5Key),
      web: window.localStorage.getItem(webKey),
    }),
    {
      h5Key: md5Encode(`${h5Profile.storageNamespace}:token`),
      webKey: webStorageKey,
    },
  )
  expect(storage.h5).toBeNull()
  expect(storage.web).toBe("web-session-sentinel")

  await signInAgain(page)
  await expect(page).toHaveURL("/account?tab=settings#theme")
  await expect(page.getByRole("heading", { name: "Account" })).toBeVisible()
})

for (const field of ["user_id", "tenant_id"] as const) {
  test(`changing ${field} after logout returns to the H5 home page`, async ({ page }) => {
    await prepareAccountLogin(page, { [field]: "other" })
    await page.goto("/account?tab=settings#theme")
    await expect(page.getByText(PROFILE.tenant_name, { exact: true }).first()).toBeVisible()
    await page.getByRole("button", { name: "退出登录" }).click()
    await expect(page).toHaveURL(/\/signin\?resume=/)
    await page.reload()
    await signInAgain(page)
    await expect(page).toHaveURL("/")
  })
}
