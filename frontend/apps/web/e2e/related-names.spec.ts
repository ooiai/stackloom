import { expect, test, type Page } from "@playwright/test"
import {
  decryptResponseData,
  encryptRequestData,
} from "../../../packages/http/src/request-crypto"

const admin = { id: "admin", username: "tester", tenant_id: "home" }
const owner = { id: "owner-01", username: "alice", nickname: "小林" }
const next = { id: "owner-02", username: "bob", nickname: null }
const tenant = {
  id: "tenant-01",
  name: "示例租户",
  slug: "example",
  status: 1,
  owner_user_id: owner.id,
  parent_id: null,
  has_children: false,
}
const url = `/upms/tenants?node=${tenant.id}`

async function setup(page: Page, directory = true) {
  const saves: Record<string, string>[] = []
  const lookups: string[] = []
  const current = { ...tenant }
  await page.route("**/apiv1/**", async (route) => {
    const req = route.request()
    const path = new URL(req.url()).pathname
    if (path.endsWith("/notifications/stream")) return
    const body = () =>
      decryptResponseData(req.postDataBuffer()!) as Record<string, string>
    let data: unknown = { items: [], total: 0, unread_count: 0, enabled: false }
    if (path.endsWith("/profile/get")) data = admin
    if (path.endsWith("/header_context"))
      data = {
        user: admin,
        menu_codes: [],
        perm_codes: [
          "BACKEND::TENANT::CREATE",
          "BACKEND::TENANT::UPDATE",
          "BACKEND::TENANT::GET",
          ...(directory ? ["BACKEND::USER::GET", "BACKEND::USER::PAGE"] : []),
        ],
      }
    if (path.endsWith("/tenants/get")) data = current
    if (path.endsWith("/tenants/ancestors")) data = { items: [current] }
    if (path.endsWith("/tenants/children") && !body().parent_id)
      data = { items: [current], total: 1 }
    if (path.endsWith("/users/get")) {
      lookups.push(path)
      data = body().id === owner.id ? owner : next
    }
    if (path.endsWith("/users/page")) {
      lookups.push(path)
      const { keyword, offset } = body()
      if (keyword)
        data =
          keyword === "bob"
            ? { items: [next], total: 1 }
            : { items: [], total: 0 }
      else data = { items: [Number(offset) === 20 ? next : owner], total: 21 }
    }
    if (path.endsWith("/tenants/update") || path.endsWith("/tenants/create")) {
      saves.push(body())
      if (path.endsWith("/tenants/update"))
        current.owner_user_id = body().owner_user_id
    }
    if (path.includes("/logs/"))
      data = {
        items: [
          {
            id: "event-01",
            tenant_id: tenant.id,
            operator_id: owner.id,
            created_at: "2026-01-01T00:00:00Z",
            result: path.includes("/operation/") ? 1 : "success",
            path: "/example",
            module: "users",
            method: "GET",
            status_code: 200,
            latency_ms: 15,
          },
        ],
        total: 1,
      }
    if (path.endsWith("/stats/behavior"))
      data = {
        operation_by_module: [],
        daily_trend: [],
        top_operators: [{ operator_id: owner.id, operator_name: "", count: 3 }],
      }
    await route.fulfill({
      contentType: "application/octet-stream",
      body: Buffer.from(encryptRequestData(data, "names-fixture")),
    })
  })
  await page.goto("/signin")
  await expect(page.locator('input[type="password"]')).toBeVisible()
  await page.evaluate(async () => {
    const path = "/src/shared/api/http/session.ts"
    const { webSession } = await import(path)
    webSession.set({
      access_token: "names-fixture",
      refresh_token: "names-refresh",
      expires_at: 900000,
      refresh_expires_at: 7200000,
    })
  })
  return { saves, lookups }
}

test("tenant owner shows name, searches remote users and saves only the selected ID", async ({
  page,
}) => {
  const { saves } = await setup(page)
  await page.goto(url)
  await expect(page.getByText("小林（alice）")).toBeVisible()
  await page.getByRole("button", { name: "编辑", exact: true }).click()
  const trigger = page.locator("#owner_user_id")
  await expect(trigger).toHaveText("小林（alice）")
  await trigger.click()
  const search = page.getByPlaceholder("搜索昵称或账号")
  await search.fill("missing")
  await expect(page.getByText("没有匹配的用户")).toBeVisible()
  await search.fill("bob")
  await page.getByRole("button", { name: "bob", exact: true }).click()
  await expect(trigger).toHaveText("bob")
  await page.getByRole("button", { name: "保存更新" }).click()
  await expect(trigger).toBeHidden()
  await expect(page.getByText("bob", { exact: true })).toBeVisible()
  expect(saves[0]).toMatchObject({ id: tenant.id, owner_user_id: next.id })
  await page.getByText("添加租户", { exact: true }).click()
  await expect(trigger).toHaveText("选择拥有者")
  await expect(page.locator("#name")).toHaveValue("")
  await page.locator("#name").fill("新租户")
  await trigger.click()
  await page.getByRole("button", { name: "下一页", exact: true }).click()
  await page.getByRole("button", { name: "bob", exact: true }).click()
  await trigger.click()
  await page.getByRole("button", { name: "撤销选择" }).click()
  await expect(trigger).toHaveText("选择拥有者")
  await trigger.click()
  await page.getByRole("button", { name: "小林（alice）" }).click()
  await page.getByRole("button", { name: "创建租户" }).click()
  await expect(trigger).toBeHidden()
  expect(saves[1].owner_user_id).toBe(owner.id)
})

test("restricted directory keeps the owner when editing other fields", async ({
  page,
}) => {
  const { saves, lookups } = await setup(page, false)
  await page.goto(url)
  await page.getByRole("button", { name: "编辑", exact: true }).click()
  await expect(page.locator("#owner_user_id")).toBeDisabled()
  await expect(page.locator("#owner_user_id")).toHaveText("用户不可用")
  await expect(page.getByText(owner.id)).toHaveCount(0)
  await page.locator("#description").fill("更新备注")
  await page.getByRole("button", { name: "保存更新" }).click()
  await expect(page.locator("#owner_user_id")).toBeHidden()
  expect(saves[0]).toMatchObject({
    owner_user_id: owner.id,
    description: "更新备注",
  })
  expect(lookups).toEqual([])
})

test("log details retain recorded identifiers next to current names", async ({
  page,
}) => {
  await setup(page)
  for (const kind of ["audit", "operation", "system"]) {
    await page.goto(`/tools/${kind}-logs`)
    await page.locator("tbody button:has(.lucide-ellipsis)").first().click()
    await page.getByRole("menuitem", { name: "查看详情" }).click()
    const details = page.getByRole("dialog")
    for (const label of ["小林（alice）", owner.id, tenant.name, tenant.id])
      await expect(details).toContainText(label)
  }
})

test("behavior ranking never uses an ID for a missing name", async ({
  page,
}) => {
  await setup(page)
  await page.goto("/biz/stats/behavior")
  await expect(page.locator("tbody")).toContainText("用户不可用")
  await expect(page.locator("tbody")).not.toContainText(owner.id)
})
