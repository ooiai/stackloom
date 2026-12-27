import { expect, test } from "@playwright/test"
import {
  decryptResponseData,
  encryptRequestData,
} from "../../../packages/http/src/request-crypto"

const user = { id: "1", username: "fixture", tenant_id: "10" }
const node = (id: string, name: string, parent_id: string | null = null) => ({
  id,
  name,
  code: id,
  parent_id,
  tenant_id: null,
  is_builtin: true,
  sort: Number(id),
  children: [],
  status: 1,
  description: null,
})
const root = node("2", "Root")
const branch = node("3", "Branch", root.id)
const first = node("4", "First", branch.id)
const second = node("5", "Second", branch.id)
const last = node("6", "Last", root.id)
const other = node("7", "Other")
const tree = [
  { ...root, children: [{ ...branch, children: [first, second] }, last] },
  other,
]
const roles = [
  root,
  branch,
  first,
  second,
  last,
  other,
  { ...node("8", "Hidden"), code: "TENANT" },
  { ...node("9", "Tenant"), tenant_id: "10" },
  { ...node("10", "Member", "9"), tenant_id: "10" },
]

for (const [kind, action, key] of [
  ["roles", "分配角色", "role_ids"],
  ["menus", "分配菜单", "menu_ids"],
  ["perms", "分配权限", "perm_ids"],
] as const) {
  test(`${kind} cascades through collapsed branches and saves only selected IDs`, async ({
    page,
  }) => {
    const users = kind === "roles"
    const extra = users ? ["8", "9", "10"] : []
    let assigned = ["7", ...extra]
    const saves: string[][] = []
    const pageErrors: string[] = []
    page.on("pageerror", (error) => pageErrors.push(error.message))
    let rejectNextSave = true
    await page.route("**/apiv1/**", async (route) => {
      const request = route.request()
      const path = new URL(request.url()).pathname
      if (path.endsWith("/notifications/stream")) return
      let data: unknown = {
        items: [],
        total: 0,
        unread_count: 0,
        enabled: false,
      }
      if (path.endsWith("/profile/get")) data = user
      if (path.endsWith("/header_context"))
        data = {
          user,
          menu_codes: [],
          perm_codes: [
            "BACKEND::USER::ASSIGN_ROLES",
            "BACKEND::ROLE::ASSIGN_MENUS",
            "BACKEND::ROLE::ASSIGN_PERMS",
          ],
        }
      if (path.endsWith("/users/page")) data = { items: [user], total: 1 }
      if (path.endsWith("/roles/tree"))
        data = { items: [node("11", "FixtureRole")] }
      if (path.endsWith("/users/get_roles")) {
        data = {
          items: roles.map((role) => ({
            ...role,
            is_assigned: assigned.includes(role.id),
          })),
        }
      }
      if (path.endsWith("/menus/tree") || path.endsWith("/perms/tree"))
        data = { items: tree }
      if (path.endsWith(`/roles/get_${kind}`)) data = { items: assigned }
      if (path.endsWith(`/assign_${kind}`)) {
        const body = decryptResponseData(request.postDataBuffer()!) as Record<
          string,
          string[]
        >
        if (rejectNextSave) {
          rejectNextSave = false
          const error = users
            ? { code: 400007, error_key: "errors.biz.users.tenantJoinRequired" }
            : { code: 400005 }
          return route.fulfill({
            status: 409,
            contentType: "application/octet-stream",
            body: Buffer.from(encryptRequestData(error, "assignment-fixture")),
          })
        }
        assigned = body[key]
        saves.push([...assigned].sort())
        data = {}
      }
      await route.fulfill({
        contentType: "application/octet-stream",
        body: Buffer.from(encryptRequestData(data, "assignment-fixture")),
      })
    })
    await page.goto("/signin")
    await expect(page.locator('input[type="password"]')).toBeVisible()
    await page.evaluate(async () => {
      const path = "/src/shared/api/http/session.ts"
      const { webSession } = await import(path)
      webSession.set({
        access_token: "assignment-fixture",
        refresh_token: "assignment-refresh",
        expires_at: 900000,
        refresh_expires_at: 7200000,
      })
    })
    await page.goto(users ? "/upms/users" : "/upms/roles")
    const dialog = page.getByRole("dialog")
    const label = (name: string) =>
      dialog
        .locator("label")
        .filter({ has: page.getByText(name, { exact: true }) })
    const box = (name: string) => label(name).getByRole("checkbox")
    const state = (name: string, value: string) =>
      expect(box(name)).toHaveAttribute("aria-checked", value)
    const expand = (name: string) =>
      label(name).locator("..").getByRole("button").click()
    const open = async () => {
      const section = page
        .locator(users ? "tbody" : "aside")
        .filter({ hasText: users ? "fixture" : "FixtureRole" })
      await section.locator("button:has(.lucide-ellipsis)").first().click()
      await page.getByRole("menuitem", { name: action }).click()
      await expect(box("Root")).toBeVisible()
    }
    const save = async (ids: string[]) => {
      const count = saves.length
      await dialog.getByRole("button", { name: "保存" }).click()
      await expect(dialog).toBeHidden()
      expect(saves.slice(count)).toEqual([[...ids, "7", ...extra].sort()])
    }

    await open()
    await state("Root", "false")
    await state("Other", "true")
    await box("Root").click()
    await expand("Root")
    await state("Branch", "true")
    await expand("Branch")
    for (const name of ["First", "Second", "Last"]) await state(name, "true")
    if (users) {
      await expect(label("Hidden")).toHaveCount(0)
      await state("Tenant", "true")
      await expand("Tenant")
      await box("Member").click()
      await state("Tenant", "false")
      await label("Tenant").click()
      await state("Member", "true")
    }
    await label("First").click()
    await state("Root", "mixed")
    await state("Branch", "mixed")
    await expect(box("Root").locator("svg")).toBeHidden()
    const dash = await box("Root").evaluate((el) => {
      const style = getComputedStyle(el, "::before")
      return {
        width: parseFloat(style.width),
        height: parseFloat(style.height),
      }
    })
    expect(dash.height).toBeGreaterThan(0)
    expect(dash.width).toBeGreaterThan(dash.height)
    await box("Branch").press("Space")
    await state("Root", "true")
    await box("Root").click()
    for (const name of ["Branch", "First", "Second", "Last"])
      await state(name, "false")
    await box("First").click()
    await state("Branch", "mixed")
    await state("Root", "mixed")
    await dialog.getByRole("button", { name: "保存" }).click()
    await expect(
      page.getByText(
        users
          ? "请先让该用户通过加入流程成为当前租户的成员，再分配角色。"
          : "请求冲突，请检查当前资源状态后重试"
      )
    ).toBeVisible()
    await state("First", "true")
    await save(["4"])
    expect(pageErrors).toEqual([])

    await open()
    await state("Root", "mixed")
    await box("Root").click()
    await state("Root", "true")
    await save(["2", "3", "4", "5", "6"])
    await open()
    await state("Root", "true")
    await expand("Root")
    await box("Last").click()
    await state("Root", "mixed")
    await box("Last").click()
    await state("Root", "true")
    await box("Root").click()
    await dialog.getByRole("button", { name: "取消" }).click()
    await expect(dialog).toBeHidden()
    expect(saves).toHaveLength(2)
    await open()
    await state("Root", "true")
    await box("Root").click()
    await save([])

    // A previously assigned parent must never grant a newly added sibling.
    assigned = ["2", "3", "4", "5", "7", ...extra]
    await page.reload()
    await open()
    await state("Root", "mixed")
    await expand("Root")
    await state("Branch", "true")
    await state("Last", "false")
    await save(users ? ["2", "3", "4", "5"] : ["3", "4", "5"])

    if (users) {
      assigned = ["2", "7", ...extra]
      await page.reload()
      await open()
      await state("Root", "mixed")
      await expand("Root")
      await state("Branch", "false")
      await state("Last", "false")
      await save(["2"])
    }
  })
}
