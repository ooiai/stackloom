import { expect, test } from "@playwright/test"
import { createAuthClientProfile } from "@ooiai/stackloom-auth/client-profile"
import { loadEnv } from "vite"

const { VITE_AUTH_PREFIX } = loadEnv("production", process.cwd(), "VITE_AUTH_PREFIX")
const h5Profile = createAuthClientProfile(VITE_AUTH_PREFIX, "h5")

const account = process.env.STACKLOOM_E2E_ACCOUNT
const password = process.env.STACKLOOM_E2E_PASSWORD
const approvedApi = process.env.STACKLOOM_E2E_API_ORIGIN
const proxyTarget = process.env.STACKLOOM_E2E_PRODUCTION_PROXY_ORIGIN
const backendOrigin = process.env.STACKLOOM_E2E_BACKEND_ORIGIN

test.use({ trace: "off", screenshot: "off", video: "off" })

for (const scenario of [
  "navigation",
  "notification stream",
  "backend notification stream",
] as const) {
  test(`production ${scenario} acceptance`, async ({ browser, baseURL }) => {
    test.skip(
      process.env.STACKLOOM_E2E_LIVE_AUTH !== "1" ||
        !account ||
        !password ||
        !baseURL ||
        !approvedApi ||
        proxyTarget !== approvedApi,
      "Requires approved live credentials and a verified production API proxy",
    )
    test.skip(
      scenario === "backend notification stream" && !backendOrigin,
      "Direct backend checks require an explicitly approved backend origin",
    )
    test.setTimeout(180_000)
    const samples: Record<string, number[]> = {
      menu: [],
      filter: [],
      stats: [],
    }
    for (
      let round = 0;
      round < (scenario === "navigation" ? 3 : 1);
      round += 1
    ) {
      const context = await browser.newContext({
        baseURL,
        viewport: { width: 1280, height: 720 },
      })
      const page = await context.newPage()
      page.setDefaultTimeout(20_000)
      let refreshes = 0
      page.on("request", (request) => {
        const url = new URL(request.url())
        if (url.pathname !== "/apiv1/shared/notifications/stream") return
        console.info(
          JSON.stringify({
            streamRequested: true,
            sameOrigin: url.origin === new URL(baseURL!).origin,
            hasToken: url.searchParams.has("accessToken"),
            hasClient: url.searchParams.has("clientId"),
          }),
        )
      })
      page.on("response", (response) => {
        const path = new URL(response.url()).pathname
        if (path === "/apiv1/auth/signin/refresh_token") refreshes += 1
        if (
          path.startsWith("/apiv1/auth/") ||
          path === "/apiv1/shared/notifications/stream"
        )
          console.info(`auth status=${response.status()} path=${path}`)
      })
      try {
        // The separately started production server forwards this origin only to proxyTarget.
        await page.route("**/apiv1/**", (route) =>
          new URL(route.request().url()).origin === new URL(baseURL!).origin
            ? route.continue()
            : route.abort("blockedbyclient"),
        )
        const config = page.waitForResponse((r) =>
          r.url().endsWith("/apiv1/sys/captcha/slider/config"),
        )
        await page.goto("/signin")
        expect((await config).status()).toBe(200)
        await page.locator("#form-signin-account").fill(account!)
        await page.locator("#form-signin-password").fill(password!)
        await page.getByRole("button", { name: "登录", exact: true }).click()
        const streamReady =
          scenario === "notification stream"
            ? page.waitForResponse(
                (r) =>
                  new URL(r.url()).pathname ===
                  "/apiv1/shared/notifications/stream",
              )
            : undefined
        const backendStreamRequest =
          scenario === "backend notification stream"
            ? page.waitForRequest(
                (request) =>
                  new URL(request.url()).pathname ===
                  "/apiv1/shared/notifications/stream",
              )
            : undefined
        await page
          .getByRole("button", { name: "确认登录", exact: true })
          .click()
        if (backendStreamRequest) {
          const browserUrl = new URL((await backendStreamRequest).url())
          const directUrl = new URL(
            browserUrl.pathname.replace(/^\/apiv1/, "") + browserUrl.search,
            backendOrigin!,
          )
          const options = {
            headers: { "x-real-ip": "127.0.0.1" },
            signal: AbortSignal.timeout(5000),
          }
          const response = await fetch(directUrl, options)
          try {
            expect(response.status).toBe(200)
            expect(response.headers.get("content-type")).toContain(
              "text/event-stream",
            )
            expect(response.headers.get("x-accel-buffering")).toBe("no")
            expect(response.headers.get("cache-control")).toContain(
              "no-transform",
            )
          } finally {
            await response.body?.cancel()
          }
          directUrl.searchParams.set(
            "clientId",
            h5Profile.clientId,
          )
          const denied = await fetch(directUrl, options)
          try {
            expect(denied.status).toBe(401)
          } finally {
            await denied.body?.cancel()
          }
          console.info(
            "Direct backend SSE: Web token 200; H5 namespace 401; streaming headers preserved",
          )
          return
        }
        if (streamReady) {
          const streamResponse = await streamReady
          expect(streamResponse.status()).toBe(200)
          expect(streamResponse.headers()["content-type"]).toContain(
            "text/event-stream",
          )
          const firstChunk = await page.evaluate(async (streamUrl) => {
            const controller = new AbortController()
            const timeout = setTimeout(() => controller.abort(), 20_000)
            try {
              const response = await fetch(streamUrl, {
                signal: controller.signal,
              })
              const reader = response.body!.getReader()
              try {
                const chunk = await reader.read()
                return new TextDecoder().decode(chunk.value)
              } finally {
                await reader.cancel()
              }
            } finally {
              clearTimeout(timeout)
              controller.abort()
            }
          }, streamResponse.url())
          expect(firstChunk).toMatch(/^(?:data:|:)/)
          if (round === 0) {
            const wrongClientStatus = await page.evaluate(
              async ({ streamUrl, clientId }) => {
                const url = new URL(streamUrl)
                url.searchParams.set("clientId", clientId)
                const response = await fetch(url)
                await response.arrayBuffer()
                return response.status
              },
              {
                streamUrl: streamResponse.url(),
                clientId: h5Profile.clientId,
              },
            )
            expect(wrongClientStatus).toBe(401)
          }
          console.info(
            "Gateway SSE: 200; first event/heartbeat within 20 seconds; wrong client 401",
          )
          return
        }
        await page.waitForURL((url) => !url.pathname.includes("signin"))
        const initialUsers = page.waitForResponse(
          (response) =>
            new URL(response.url()).pathname === "/apiv1/base/users/page",
        )
        await page.goto(`/upms/users?keyword=${encodeURIComponent(account!)}`)
        expect((await initialUsers).status()).toBe(200)
        await expect(page.getByRole("table")).toContainText(account!)

        let documents = 0
        const requests: string[] = []
        page.on("request", (request) => {
          if (
            request.isNavigationRequest() &&
            request.frame() === page.mainFrame()
          )
            documents += 1
          const pathname = new URL(request.url()).pathname
          if (pathname.startsWith("/apiv1/")) requests.push(pathname)
        })
        const markLayout = async () => {
          documents = 0
          requests.length = 0
          await page.evaluate(() => {
            Reflect.set(
              window,
              "__acceptanceHeader",
              document.querySelector("header"),
            )
          })
        }
        const assertLayout = async () => {
          expect(documents).toBe(0)
          expect(
            await page.evaluate(() => {
              const header = Reflect.get(
                window,
                "__acceptanceHeader",
              ) as Element | null
              return Boolean(
                header &&
                header === document.querySelector("header") &&
                header.isConnected,
              )
            }),
          ).toBe(true)
        }
        const assertOneRead = (path: string) =>
          expect(requests.filter((p) => p === path)).toHaveLength(1)
        const successfulRead = (path: string) =>
          page.waitForResponse((r) => new URL(r.url()).pathname === path)

        await page
          .getByRole("button", { name: "用权管理", exact: true })
          .click()
        await markLayout()
        const roleRead = successfulRead("/apiv1/base/roles/tree")
        let started = performance.now()
        await page.locator('a[href="/upms/roles"]:visible').click()
        const roleResponse = await roleRead
        expect(roleResponse.status()).toBe(200)
        await expect(
          page.getByRole("heading", { name: "角色管理", exact: true }),
        ).toBeVisible()
        samples.menu.push(Math.round(performance.now() - started))
        assertOneRead("/apiv1/base/roles/tree")
        await page.goBack()
        await expect(page.getByRole("table")).toContainText(account!)
        await expect(
          page.getByPlaceholder("搜索用户名、昵称、邮箱或手机号"),
        ).toHaveValue(account!)
        await page.goForward()
        await expect(
          page.getByRole("heading", { name: "角色管理", exact: true }),
        ).toBeVisible()
        await page.goBack()
        await expect(page.getByRole("table")).toContainText(account!)
        await assertLayout()

        await markLayout()
        const keyword = account!.slice(0, -1)
        expect(keyword.length).toBeGreaterThan(0)
        const filtered = successfulRead("/apiv1/base/users/page")
        started = performance.now()
        await page
          .getByPlaceholder("搜索用户名、昵称、邮箱或手机号")
          .fill(keyword)
        expect((await filtered).status()).toBe(200)
        await expect(page).toHaveURL(
          new RegExp(`keyword=${encodeURIComponent(keyword)}`),
        )
        await expect(page.getByRole("table")).toContainText(account!)
        samples.filter.push(Math.round(performance.now() - started))
        assertOneRead("/apiv1/base/users/page")
        await assertLayout()

        const initialStats = successfulRead("/apiv1/base/stats/overview")
        await page.goto("/biz/stats/overview?days=30")
        expect((await initialStats).status()).toBe(200)
        await expect(page.getByText("总用户数", { exact: true })).toBeVisible()
        await markLayout()
        const changedStats = successfulRead("/apiv1/base/stats/overview")
        started = performance.now()
        // This screen has no range control. Verify external URL/history synchronization,
        // not an invented UI action or an imported Router test fixture.
        await page.evaluate(() => window.history.pushState(null, "", "?days=7"))
        expect((await changedStats).status()).toBe(200)
        await expect(page).toHaveURL(/days=7$/)
        await expect(page.getByText("总用户数", { exact: true })).toBeVisible()
        samples.stats.push(Math.round(performance.now() - started))
        assertOneRead("/apiv1/base/stats/overview")
        await assertLayout()
        expect(refreshes).toBe(0)
        console.info(
          `production round=${round + 1} document=0 layout=preserved reads=one-per-action`,
        )
      } catch (error) {
        console.info(`failed round=${round + 1} scenario=${scenario}`)
        console.info(
          JSON.stringify({
            failedPath: new URL(page.url()).pathname,
            notices: await page
              .locator("[data-sonner-toast]")
              .allTextContents(),
            signinText:
              new URL(page.url()).pathname === "/signin"
                ? (await page.locator("body").innerText()).slice(0, 1000)
                : undefined,
          }),
        )
        throw error
      } finally {
        await context.close()
      }
    }
    const medians = Object.fromEntries(
      Object.entries(samples).map(([key, values]) => [
        key,
        [...values].sort((a, b) => a - b)[1],
      ]),
    )
    console.info(
      JSON.stringify({ samplesMs: samples, mediansMs: medians, rounds: 3 }),
    )
  })
}
