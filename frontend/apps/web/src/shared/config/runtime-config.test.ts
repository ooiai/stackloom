import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { resolvePublicRuntimeConfig } from "./runtime-config.ts"

describe("public runtime configuration", () => {
  it("maps only the namespaced Vite values exposed to the browser", () => {
    assert.deepEqual(
      resolvePublicRuntimeConfig({
        VITE_STACKLOOM_BASE_URL: "https://api.example.test",
        VITE_STACKLOOM_OSS_URL: "https://objects.example.test",
        VITE_STACKLOOM_SIGNATURE_KEY: "test-signature-key",
      }),
      {
        baseUrl: "https://api.example.test",
        ossUrl: "https://objects.example.test",
        signatureKey: "test-signature-key",
      }
    )
  })

  it("uses same-origin and empty optional values by default", () => {
    assert.deepEqual(resolvePublicRuntimeConfig({}), {
      baseUrl: "",
      ossUrl: "",
      signatureKey: "",
    })
  })
})
