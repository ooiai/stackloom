import assert from "node:assert/strict"
import test from "node:test"

import type { HttpClient, HttpRequestConfig } from "@ooiai/stackloom-http"

import { createH5CaptchaApi, h5RuntimeConfig } from "./h5-runtime.ts"

const doubleBase64 = (value: string) =>
  Buffer.from(Buffer.from(value).toString("base64")).toString("base64")

test("H5 captcha calls preserve the existing auth Basic contract with H5 identity", async () => {
  let recorded:
    | { url: string; config: HttpRequestConfig | undefined }
    | undefined
  const http: HttpClient = {
    get: async <T>(url: string, _params?: unknown, config?: HttpRequestConfig) => {
      recorded = { url, config }
      return { enabled: true, provider: "captcha_slider" } as T
    },
    post: async () => {
      throw new Error("unexpected POST")
    },
    put: async () => {
      throw new Error("unexpected PUT")
    },
    delete: async () => {
      throw new Error("unexpected DELETE")
    },
  }

  await createH5CaptchaApi(http, h5RuntimeConfig.authProfile).getConfig()

  assert.deepEqual(recorded, {
    url: "/apiv1/sys/captcha/slider/config",
    config: {
      headers: {
        Authorization: `Basic ${doubleBase64("stackloom_h5::auth")}`,
        "X-Client-ID": "STACKLOOM_H5",
        Scope: "STACKLOOM_H5",
      },
    },
  })
})
