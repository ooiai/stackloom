import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import path from "node:path"
import { after, before, describe, it } from "node:test"

import { createAuthBasicConfig } from "@ooiai/stackloom-auth/auth-headers"
import { createAuthClientProfile } from "@ooiai/stackloom-auth/client-profile"
import { hashAuthPassword } from "@ooiai/stackloom-auth/password"
import { createServer } from "vite"

const AUTH_SOURCE = new URL(
  "../src/features/authentication/api/auth.api.ts",
  import.meta.url,
)
const CAPTCHA_SOURCE = new URL(
  "../src/features/authentication/api/captcha.api.ts",
  import.meta.url,
)
const SIGNIN_HELPERS_SOURCE = new URL(
  "../src/features/authentication/lib/signin.helpers.ts",
  import.meta.url,
)

describe("Web authentication shared contracts", () => {
  let vite
  let authApi
  let captchaApi
  let signinHelpers

  before(async () => {
    globalThis.__stackloomWebAuthRequests = []
    vite = await createServer({
      appType: "custom",
      configFile: false,
      root: process.cwd(),
      optimizeDeps: { noDiscovery: true },
      plugins: [
        {
          name: "record-web-auth-requests",
          enforce: "pre",
          resolveId(id) {
            return id === "virtual:web-auth-http"
              ? "\0record-web-auth-http"
              : null
          },
          load(id) {
            if (id !== "\0record-web-auth-http") return null
            return `
              const record = (method, url, data, config) => {
                globalThis.__stackloomWebAuthRequests.push({ method, url, data, config })
                return Promise.resolve({})
              }
              export const get = (url, data, config) => record("get", url, data, config)
              export const post = (url, data, config) => record("post", url, data, config)
              export const put = (url, data, config) => record("put", url, data, config)
              export const del = (url, data, config) => record("delete", url, data, config)
            `
          },
        },
      ],
      resolve: {
        alias: [
          {
            find: "@/shared/api/http/client",
            replacement: "virtual:web-auth-http",
          },
          { find: "@", replacement: path.join(process.cwd(), "src") },
        ],
      },
      server: { hmr: false, middlewareMode: true, ws: false },
    })
    authApi = await vite.ssrLoadModule(
      "/src/features/authentication/api/auth.api.ts",
    )
    captchaApi = await vite.ssrLoadModule(
      "/src/features/authentication/api/captcha.api.ts",
    )
    signinHelpers = await vite.ssrLoadModule(
      "/src/features/authentication/lib/signin.helpers.ts",
    )
  })

  after(async () => {
    await vite?.close()
    delete globalThis.__stackloomWebAuthRequests
  })

  it("uses shared auth header and password sources in Web production modules", async () => {
    const [authSource, captchaSource, signinHelpersSource] = await Promise.all([
      readFile(AUTH_SOURCE, "utf8"),
      readFile(CAPTCHA_SOURCE, "utf8"),
      readFile(SIGNIN_HELPERS_SOURCE, "utf8"),
    ])

    assert.match(authSource, /createAuthBasicConfig/)
    assert.match(captchaSource, /createAuthBasicConfig/)
    assert.doesNotMatch(authSource, /CryptUtil|encodeBase64Double/)
    assert.doesNotMatch(captchaSource, /CryptUtil|encodeBase64Double/)
    assert.match(signinHelpersSource, /hashAuthPassword/)
    assert.doesNotMatch(signinHelpersSource, /CryptUtil|md5Double/)
  })

  it("matches shared password hashing and Basic header configuration", async () => {
    const password = "shared-contract-password"
    assert.equal(
      signinHelpers.buildSigninCaptchaPayload(
        { account: "shared-user", password },
        { x: 100, y: 0 },
      ).password,
      hashAuthPassword(password),
    )

    globalThis.__stackloomWebAuthRequests.length = 0
    await authApi.signinApi.sendPasswordResetCode({})
    await authApi.signinApi.resetPassword({})
    await authApi.signupApi.sendSignupCode({})
    await authApi.signupApi.accountSignup({})
    await authApi.signupApi.inviteSignup({})
    await captchaApi.captchaApi.getSlider({})
    await captchaApi.captchaApi.getSliderConfig()

    const expected = createAuthBasicConfig(
      createAuthClientProfile(vite.config.env.VITE_AUTH_PREFIX, "web"),
      "auth",
    )
    assert.equal(globalThis.__stackloomWebAuthRequests.length, 7)
    for (const request of globalThis.__stackloomWebAuthRequests) {
      assert.deepEqual(request.config, expected, request.url)
    }
  })
})
