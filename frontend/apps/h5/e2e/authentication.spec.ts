import { expect, test } from "@playwright/test"

import { h5Profile } from "./auth-profile"

test.use({ viewport: { width: 390, height: 844 } })

test("unauthenticated notifications navigation redirects to signin with a safe return path", async ({
  page,
}) => {
  await page.addInitScript(() => window.localStorage.clear())

  await page.goto("/notifications?filter=unread#latest")

  await expect(page).toHaveURL(/\/signin\?/)
  const currentUrl = new URL(page.url())
  expect(currentUrl.pathname).toBe("/signin")
  expect(currentUrl.searchParams.get("returnTo")).toBe(
    "/notifications?filter=unread#latest",
  )
  expect(page.viewportSize()).toEqual({ width: 390, height: 844 })
})

test("completing the keyboard-accessible slider sends the H5 captcha request", async ({
  page,
}) => {
  await page.route("**/apiv1/sys/captcha/slider", (route) => route.abort())
  await page.goto("/signin")
  await page.locator("#h5-signin-account").fill("captcha-probe")
  await page.locator("#h5-signin-password").fill("password123")
  await page.locator('button[type="submit"]').click()

  const slider = page.locator('[data-testid="h5-captcha-slider"]')
  await expect(slider).toBeVisible()
  await expect(slider).toHaveAttribute("type", "range")
  await expect(slider).toHaveAttribute("max", "100")
  const requestPromise = page.waitForRequest(
    (request) =>
      new URL(request.url()).pathname === "/apiv1/sys/captcha/slider",
  )
  await slider.focus()
  await slider.press("End")
  const request = await requestPromise

  expect(request.headers()["x-client-id"]).toBe(h5Profile.clientId)
  expect(request.headers().scope).toBe(h5Profile.scope)
  expect(request.headers().authorization).toBe(
    `Basic ${btoa(btoa(h5Profile.basicAuth))}`,
  )
})
