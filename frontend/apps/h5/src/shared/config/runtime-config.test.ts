import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { createAuthClientProfile } from "@ooiai/stackloom-auth/client-profile"

import { resolvePublicRuntimeConfig } from "./runtime-config.ts"

describe("resolvePublicRuntimeConfig", () => {
  it("maps H5 public environment values", () => {
    assert.deepEqual(
      resolvePublicRuntimeConfig({
        VITE_AUTH_PREFIX: "DEMO",
        VITE_STACKLOOM_BASE_URL: "/apiv1",
        VITE_STACKLOOM_OSS_URL: "https://assets.example.test",
        VITE_STACKLOOM_SIGNATURE_KEY: "public-signature-key",
      }),
      {
        authProfile: createAuthClientProfile("DEMO", "h5"),
        baseUrl: "/apiv1",
        ossUrl: "https://assets.example.test",
        signatureKey: "public-signature-key",
      },
    )
  })

  it("uses empty strings when public values are absent", () => {
    assert.deepEqual(resolvePublicRuntimeConfig({}), {
      authProfile: createAuthClientProfile("STACKLOOM", "h5"),
      baseUrl: "",
      ossUrl: "",
      signatureKey: "",
    })
  })
})
