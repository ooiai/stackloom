import { expect, test } from "@playwright/test"

test("keeps the Web d shortcut while ignoring form fields", async ({ page }) => {
  await page.goto("/signin")
  await page.evaluate(() => {
    window.localStorage.setItem("theme", "light")
  })
  await page.reload()
  await expect(page.locator("html")).toHaveClass(/light/)

  await page.keyboard.press("d")
  await expect(page.locator("html")).toHaveClass(/dark/)
  expect(await page.evaluate(() => window.localStorage.getItem("theme"))).toBe(
    "dark",
  )

  const account = page.locator("input").first()
  await account.focus()
  await account.press("d")
  await expect(page.locator("html")).toHaveClass(/dark/)
})
