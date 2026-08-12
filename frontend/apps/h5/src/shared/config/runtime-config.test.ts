import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { resolvePublicRuntimeConfig } from "./runtime-config.ts"

describe("resolvePublicRuntimeConfig", () => {
  it("maps H5 public environment values", () => {
    assert.deepEqual(
      resolvePublicRuntimeConfig({
        VITE_STACKLOOM_BASE_URL: "/apiv1",
        VITE_STACKLOOM_OSS_URL: "https://assets.example.test",
        VITE_STACKLOOM_SIGNATURE_KEY: "public-signature-key",
      }),
      {
        baseUrl: "/apiv1",
        ossUrl: "https://assets.example.test",
        signatureKey: "public-signature-key",
      },
    )
  })

  it("uses empty strings when public values are absent", () => {
    assert.deepEqual(resolvePublicRuntimeConfig({}), {
      baseUrl: "",
      ossUrl: "",
      signatureKey: "",
    })
  })
})
