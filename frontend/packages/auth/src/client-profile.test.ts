import assert from "node:assert/strict"
import test from "node:test"

import type { HttpClient, HttpRequestConfig } from "@ooiai/stackloom-http"

import { createAuthApi } from "./auth-api.ts"
import {
  STACKLOOM_H5_AUTH_PROFILE,
  STACKLOOM_WEB_AUTH_PROFILE,
} from "./client-profile.ts"

const doubleBase64 = (value: string) =>
  Buffer.from(Buffer.from(value).toString("base64")).toString("base64")

test("exposes the approved Web and H5 client profiles", () => {
  assert.deepEqual(STACKLOOM_WEB_AUTH_PROFILE, {
    scope: "STACKLOOM_WEB",
    clientId: "STACKLOOM_WEB",
    basicTag: "stackloom_web::basic",
    basicAuth: "stackloom_web::auth",
    basicRefreshToken: "stackloom_web::refresh_token",
    storageNamespace: "stackloom:web",
  })
  assert.deepEqual(STACKLOOM_H5_AUTH_PROFILE, {
    scope: "STACKLOOM_H5",
    clientId: "STACKLOOM_H5",
    basicTag: "stackloom_h5::basic",
    basicAuth: "stackloom_h5::auth",
    basicRefreshToken: "stackloom_h5::refresh_token",
    storageNamespace: "stackloom:h5",
  })
})

test("auth requests use the profile Basic credential and client identity", async () => {
  let recorded:
    | { url: string; data: unknown; config: HttpRequestConfig | undefined }
    | undefined
  const recordingHttp: HttpClient = {
    get: async () => {
      throw new Error("unexpected GET")
    },
    post: async <T>(
      url: string,
      data?: unknown,
      config?: HttpRequestConfig
    ): Promise<T> => {
      recorded = { url, data, config }
      return [] as T
    },
    put: async () => {
      throw new Error("unexpected PUT")
    },
    delete: async () => {
      throw new Error("unexpected DELETE")
    },
  }
  const input = { account: "alice", password: "secret", code: "proof" }

  await createAuthApi(
    recordingHttp,
    STACKLOOM_H5_AUTH_PROFILE
  ).queryTenants(input)

  assert.deepEqual(recorded, {
    url: "/apiv1/auth/signin/tenants",
    data: input,
    config: {
      headers: {
        Authorization: `Basic ${doubleBase64("stackloom_h5::auth")}`,
        "X-Client-ID": "STACKLOOM_H5",
        Scope: "STACKLOOM_H5",
      },
    },
  })
})

test("refresh requests preserve Basic identity while forwarding transport policy", async () => {
  let recorded:
    | { url: string; data: unknown; config: HttpRequestConfig | undefined }
    | undefined
  const recordingHttp: HttpClient = {
    get: async () => {
      throw new Error("unexpected GET")
    },
    post: async <T>(
      url: string,
      data?: unknown,
      config?: HttpRequestConfig
    ): Promise<T> => {
      recorded = { url, data, config }
      return {} as T
    },
    put: async () => {
      throw new Error("unexpected PUT")
    },
    delete: async () => {
      throw new Error("unexpected DELETE")
    },
  }
  const refresh = { access_token: "old-access", refresh_token: "old-refresh" }

  await createAuthApi(recordingHttp, STACKLOOM_WEB_AUTH_PROFILE).refreshToken(
    refresh,
    { skipErrorHandler: true }
  )

  assert.deepEqual(recorded, {
    url: "/apiv1/auth/signin/refresh_token",
    data: refresh,
    config: {
      headers: {
        Authorization: `Basic ${doubleBase64("stackloom_web::refresh_token")}`,
        "X-Client-ID": "STACKLOOM_WEB",
        Scope: "STACKLOOM_WEB",
      },
      skipErrorHandler: true,
    },
  })
})
