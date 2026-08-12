import assert from "node:assert/strict"
import test from "node:test"

import type { HttpClient } from "@ooiai/stackloom-http"

import {
  buildAwsObjectUrl,
  createObjectStorageApi,
  isAwsObjectPathOrUrl,
  mapStsToAwsS3Token,
  normalizeAwsObjectRef,
  resolveAwsObjectRequestValue,
  resolveAwsObjectUrl,
  uploadAwsObject,
} from "./index.ts"

const BASE_URL = "https://assets.example.com/root"

test("normalizes and resolves object references without changing external URLs", () => {
  assert.equal(normalizeAwsObjectRef(null, BASE_URL), null)
  assert.equal(normalizeAwsObjectRef(undefined, BASE_URL), undefined)
  assert.equal(normalizeAwsObjectRef("  ", BASE_URL), "")
  assert.equal(
    normalizeAwsObjectRef(
      " https://assets.example.com/root/avatar/user.png ",
      BASE_URL
    ),
    "avatar/user.png"
  )
  assert.equal(
    normalizeAwsObjectRef("https://other.example/user.png", BASE_URL),
    "https://other.example/user.png"
  )

  assert.equal(
    resolveAwsObjectUrl(" /avatar/user.png ", `${BASE_URL}/`),
    "https://assets.example.com/root/avatar/user.png"
  )
  assert.equal(
    resolveAwsObjectUrl("https://other.example/user.png", BASE_URL),
    "https://other.example/user.png"
  )
  assert.equal(resolveAwsObjectUrl("avatar/user.png", ""), "avatar/user.png")
  assert.equal(resolveAwsObjectUrl(null, BASE_URL), undefined)
  assert.equal(
    resolveAwsObjectRequestValue("avatar/user.png", BASE_URL),
    "https://assets.example.com/root/avatar/user.png"
  )
})

test("validates object paths, absolute URLs, schemes, and maximum length", () => {
  assert.equal(isAwsObjectPathOrUrl("avatar/user.png"), true)
  assert.equal(isAwsObjectPathOrUrl("https://assets.example.com/user.png"), true)
  assert.equal(isAwsObjectPathOrUrl("http://assets.example.com/user.png"), true)
  assert.equal(isAwsObjectPathOrUrl("//assets.example.com/user.png"), false)
  assert.equal(isAwsObjectPathOrUrl("ftp://assets.example.com/user.png"), false)
  assert.equal(isAwsObjectPathOrUrl(" "), false)
  assert.equal(isAwsObjectPathOrUrl("x".repeat(512)), true)
  assert.equal(isAwsObjectPathOrUrl("x".repeat(513)), false)
})

test("maps snake-case and camel-case credential DTOs to normalized S3 tokens", () => {
  assert.deepEqual(
    mapStsToAwsS3Token({
      access_key_id: "access",
      access_key_secret: "secret",
      security_token: "session",
      expiration: "2030-01-01T00:00:00Z",
      endpoint: " minio.example.com/storage/ ",
      region: "us-east-1",
      bucket: "media",
      credential_scope: "scope",
      account_id: "account",
    }),
    {
      region: "us-east-1",
      endpoint: "https://minio.example.com/storage",
      accessKeyId: "access",
      accessKeySecret: "secret",
      bucket: "media",
      sessionToken: "session",
      credentialScope: "scope",
      accountId: "account",
      forcePathStyle: true,
    }
  )

  const virtualHosted = mapStsToAwsS3Token({
    accessKeyId: "access",
    accessKeySecret: "secret",
    securityToken: "session",
    expiration: "2030-01-01T00:00:00Z",
    endpoint: "https://oss-cn.example.aliyuncs.com/",
    region: "cn-test",
    bucket: "media",
    credentialScope: "scope",
    accountId: "account",
  })
  assert.equal(virtualHosted.forcePathStyle, false)
  assert.equal(
    buildAwsObjectUrl(virtualHosted, "/avatars/a.png"),
    "https://media.oss-cn.example.aliyuncs.com/avatars/a.png"
  )

  const explicitlyPathStyle = mapStsToAwsS3Token({
    access_key_id: "access",
    access_key_secret: "secret",
    security_token: "session",
    expiration: "2030-01-01T00:00:00Z",
    endpoint: "https://s3.example.com",
    region: "us-east-1",
    bucket: "media",
    force_path_style: true,
  })
  assert.equal(
    buildAwsObjectUrl(explicitlyPathStyle, "avatars/a.png"),
    "https://s3.example.com/media/avatars/a.png"
  )
})

test("maps object-storage backend methods through the injected HttpClient", async () => {
  const calls: Array<{ url: string; data: unknown }> = []
  const responses = new Map<string, unknown>([
    ["/apiv1/sys/aws/sts", { bucket: "media" }],
    ["/apiv1/sys/aws/sign_url", { signed_url: "https://signed.example" }],
    ["/apiv1/sys/aws/upload_remote_image", { path: "images/a.png" }],
    ["/apiv1/sys/aws/upload_remote_object", { path: "files/a.pdf" }],
  ])
  const http: HttpClient = {
    get: async () => {
      throw new Error("unexpected get")
    },
    put: async () => {
      throw new Error("unexpected put")
    },
    delete: async () => {
      throw new Error("unexpected delete")
    },
    post: async <T>(url: string, data?: unknown) => {
      calls.push({ url, data })
      return responses.get(url) as T
    },
  }
  const api = createObjectStorageApi(http)

  assert.deepEqual(await api.getCredentials({}), { bucket: "media" })
  assert.deepEqual(await api.getSignedUrl({ path: "a.png", expires_in: 60 }), {
    signed_url: "https://signed.example",
  })
  assert.deepEqual(
    await api.uploadRemoteImage({ url: "https://source/image.png", folder: "i" }),
    { path: "images/a.png" }
  )
  assert.deepEqual(
    await api.uploadRemoteObject({
      url: "https://source/file.pdf",
      folder: "f",
      resource_type: "document",
    }),
    { path: "files/a.pdf" }
  )
  assert.deepEqual(calls, [
    { url: "/apiv1/sys/aws/sts", data: {} },
    {
      url: "/apiv1/sys/aws/sign_url",
      data: { path: "a.png", expires_in: 60 },
    },
    {
      url: "/apiv1/sys/aws/upload_remote_image",
      data: { url: "https://source/image.png", folder: "i" },
    },
    {
      url: "/apiv1/sys/aws/upload_remote_object",
      data: {
        url: "https://source/file.pdf",
        folder: "f",
        resource_type: "document",
      },
    },
  ])
})

test("orchestrates STS mapping and upload while preserving path/url return modes", async () => {
  const file = new File(["avatar"], "avatar.PNG", { type: "image/png" })
  const calls: unknown[] = []
  const getSts = async () => ({
    access_key_id: "access",
    access_key_secret: "secret",
    security_token: "session",
    expiration: "2030-01-01T00:00:00Z",
    endpoint: "https://s3.example.com",
    region: "us-east-1",
    bucket: "media",
    force_path_style: true,
  })
  const uploadFile = async (...args: unknown[]) => {
    calls.push(args)
    return { path: "avatars/hash.png" }
  }

  assert.equal(
    await uploadAwsObject({ file, folder: "avatars", uploadFile, getSts }),
    "avatars/hash.png"
  )
  assert.equal(
    await uploadAwsObject({
      file,
      folder: "avatars",
      uploadFile,
      getSts,
      appendUrl: true,
      uploadOptions: { partSizeBytes: 104857600 },
    }),
    "https://s3.example.com/media/avatars/hash.png"
  )
  assert.equal(calls.length, 2)
  assert.deepEqual((calls[1] as unknown[])[3], { partSizeBytes: 104857600 })
})
