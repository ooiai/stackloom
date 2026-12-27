import { expect, test } from "@playwright/test"

test("public links keep the document alive and unknown routes retain providers", async ({
  page,
}) => {
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  await page.goto("/signup")
  const signin = page.locator('a[href="/signin"]').first()
  await expect(signin).toBeVisible()
  await page.evaluate(() => {
    Reflect.set(window, "navigationMarker", "alive")
  })
  const documents: string[] = []
  page.on("request", (request) => {
    if (request.isNavigationRequest() && request.frame() === page.mainFrame())
      documents.push(request.url())
  })
  await signin.click()
  await expect(page).toHaveURL(/\/signin$/)
  await expect(page.locator('#form-signin-password[type="password"]')).toBeVisible()
  expect(
    await page.evaluate(() => Reflect.get(window, "navigationMarker")),
  ).toBe("alive")
  expect(documents).toEqual([])
  await page.goto("/does-not-exist-routing-regression")
  await expect(page.locator('a[href="/"]')).toBeVisible()
  expect(errors).toEqual([])
})

test("search state preserves drafts and restores external history without remounting", async ({
  page,
}) => {
  await page.goto("/signin")
  await expect(page.locator('input[type="password"]')).toBeVisible()
  const result = await page.evaluate(async () => {
    const fixturePath = "/e2e/fixtures/router-probes.tsx"
    const { runSearchProbe } = await import(fixturePath)
    return runSearchProbe()
  })
  expect(result.committed).toEqual({
    keyword: "draft",
    page: "1",
    extra: "keep",
  })
  expect(result.mounts).toBe(1)
  expect(result.seen).toContainEqual(["external", 3])
})

test("users controller debounces URL filters and resets identity cache without document navigation", async ({
  page,
}) => {
  await page.goto("/signin")
  await expect(page.locator('input[type="password"]')).toBeVisible()
  const result = await page.evaluate(async () => {
    const fixturePath = "/e2e/fixtures/router-probes.tsx"
    const { runUsersProbe } = await import(fixturePath)
    return runUsersProbe()
  })
  expect(result.filtered).toMatchObject({
    keyword: "new",
    limit: 10,
    offset: 0,
  })
  expect(result.external).toMatchObject({
    keyword: "external",
    limit: 10,
    offset: 20,
  })
  expect(
    result.requests.some(
      (request: { keyword?: string; offset?: number }) =>
        request.keyword === "old" && request.offset === 0,
    ),
  ).toBe(false)
  expect(result.mountsBeforeNavigation).toBe(1)
  expect(result.mountsAfterNavigation).toBe(1)
  expect(result.mountsAfterIdentityChange).toBe(2)
})
