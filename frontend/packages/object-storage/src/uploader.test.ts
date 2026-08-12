import assert from "node:assert/strict"
import test from "node:test"

import {
  createAwsS3Uploader,
  fileChecksum,
  type AwsS3Token,
} from "./index.ts"

const TOKEN: AwsS3Token = {
  region: "us-east-1",
  endpoint: "https://s3.example.com",
  accessKeyId: "access",
  accessKeySecret: "secret",
  bucket: "media",
  sessionToken: "session",
  forcePathStyle: true,
}

test("computes the real MD5 checksum of file bytes", async () => {
  const file = new File(["hello"], "hello.txt", { type: "text/plain" })
  assert.equal(await fileChecksum(file), "5d41402abc4b2a76b9719d911017c592")
})

test("uploads with checksum key, exact S3 params, progress, and result metadata", async () => {
  const createdClients: AwsS3Token[] = []
  const uploadInputs: Array<Record<string, unknown>> = []
  let progressListener: ((progress: { loaded?: number; total?: number }) => void) | undefined
  const progress: number[] = []
  const uploader = createAwsS3Uploader({
    createClient: (token) => {
      createdClients.push(token)
      return { send: async () => ({}) }
    },
    createUpload: (input) => {
      uploadInputs.push(input as unknown as Record<string, unknown>)
      return {
        on: (_event, listener) => {
          progressListener = listener
        },
        done: async () => {
          progressListener?.({ loaded: 2, total: 4 })
          progressListener?.({ loaded: 10, total: 4 })
          return { ETag: '"etag-value"' }
        },
      }
    },
    createHeadObjectCommand: (input) => input,
    isNotFound: () => false,
    checksum: async () => "fixed-md5",
    now: () => 1000,
    randomUUID: () => "fixed-uuid",
    logUploadError: () => undefined,
  })
  const file = new File(["body"], "Photo.PNG", { type: "image/png" })

  const result = await uploader.uploadFile(file, "/avatars/", TOKEN, {
    partSizeBytes: 104857600,
    onProgress: (percent) => progress.push(percent),
  })

  assert.deepEqual(createdClients, [TOKEN])
  assert.equal(uploadInputs.length, 1)
  assert.equal(uploadInputs[0]?.partSize, 104857600)
  assert.deepEqual(uploadInputs[0]?.params, {
    Bucket: "media",
    Key: "avatars/fixed-md5.png",
    Body: file,
    ContentType: "image/png",
  })
  assert.deepEqual(progress, [50, 100])
  assert.deepEqual(result, {
    path: "avatars/fixed-md5.png",
    checksum: "fixed-md5",
    name: ["Photo", "PNG"],
    etag: '"etag-value"',
    size: "4",
  })
})

test("preserves UUID unique-key order, folder, extension, and MIME semantics", async () => {
  let checksumCalls = 0
  const uploadInputs: Array<Record<string, unknown>> = []
  const events: string[] = []
  const times = [101, 102, 103, 104, 105]
  const uuids = ["a", "b", "c", "d", "e"]
  const uploader = createAwsS3Uploader({
    createClient: () => ({ send: async () => ({}) }),
    createUpload: (input) => {
      uploadInputs.push(input as unknown as Record<string, unknown>)
      return { on: () => undefined, done: async () => ({}) }
    },
    createHeadObjectCommand: (input) => input,
    isNotFound: () => false,
    checksum: async () => {
      checksumCalls += 1
      return "not-used"
    },
    now: () => {
      const value = times.shift()
      events.push(`now:${value}`)
      return value ?? -1
    },
    random: () => {
      throw new Error("fallback random must not run when randomUUID is available")
    },
    randomUUID: () => {
      const value = uuids.shift()
      events.push(`uuid:${value}`)
      return value
    },
    logUploadError: () => undefined,
  })
  const cases = [
    { folder: "", file: new File(["a"], "photo.PNG"), key: "/101-a.png" },
    {
      folder: " files ",
      file: new File(["b"], "archive.tar.GZ"),
      key: "files/102-b.gz",
    },
    {
      folder: "/docs/",
      file: new File(["c"], "notes.txt"),
      key: "docs/103-c.txt",
    },
    {
      folder: "files",
      file: new File(["d"], "README"),
      key: "files/104-d.bin",
    },
    {
      folder: "files",
      file: new File(["e"], "photo."),
      key: "files/105-e.bin",
    },
  ]

  for (const item of cases) {
    const result = await uploader.uploadFile(item.file, item.folder, TOKEN, {
      keyStrategy: "unique",
    })
    assert.equal(result.path, item.key)
    assert.equal(result.checksum, "")
  }

  assert.equal(checksumCalls, 0)
  assert.deepEqual(
    uploadInputs.map((input) =>
      (input.params as { Key: string; ContentType: string }).Key
    ),
    cases.map((item) => item.key)
  )
  assert.deepEqual(
    uploadInputs.map(
      (input) => (input.params as { ContentType: string }).ContentType
    ),
    Array(5).fill("application/octet-stream")
  )
  assert.deepEqual(events, [
    "uuid:a",
    "now:101",
    "uuid:b",
    "now:102",
    "uuid:c",
    "now:103",
    "uuid:d",
    "now:104",
    "uuid:e",
    "now:105",
  ])
})

test("preserves no-randomUUID fallback value and inner-to-outer time order", async () => {
  let uploadInput: Record<string, unknown> | undefined
  const events: string[] = []
  const times = [111, 222]
  const uploader = createAwsS3Uploader({
    createClient: () => ({ send: async () => ({}) }),
    createUpload: (input) => {
      uploadInput = input as unknown as Record<string, unknown>
      return { on: () => undefined, done: async () => ({}) }
    },
    createHeadObjectCommand: (input) => input,
    isNotFound: () => false,
    checksum: async () => {
      throw new Error("checksum must not run for a unique key")
    },
    now: () => {
      const value = times.shift()
      events.push(`now:${value}`)
      return value ?? -1
    },
    randomUUID: () => {
      events.push("uuid:unavailable")
      return undefined
    },
    random: () => {
      events.push("random:0.5")
      return 0.5
    },
    logUploadError: () => undefined,
  })
  const file = new File(["body"], "note.TXT")

  const result = await uploader.uploadFile(file, "files", TOKEN, {
    keyStrategy: "unique",
  })

  assert.equal(result.path, "files/222-111-8.txt")
  assert.equal(
    (uploadInput?.params as { Key: string }).Key,
    "files/222-111-8.txt"
  )
  assert.deepEqual(events, [
    "uuid:unavailable",
    "now:111",
    "random:0.5",
    "now:222",
  ])
})

test("checks existence and distinguishes not-found from other failures", async () => {
  const sent: unknown[] = []
  let sendError: unknown
  const uploader = createAwsS3Uploader({
    createClient: () => ({
      send: async (command) => {
        sent.push(command)
        if (sendError) throw sendError
        return {}
      },
    }),
    createUpload: () => ({ on: () => undefined, done: async () => ({}) }),
    createHeadObjectCommand: (input) => ({ type: "head", ...input }),
    isNotFound: (error) => error === "missing",
    checksum: async () => "checksum",
    now: () => 0,
    randomUUID: () => "uuid",
    logUploadError: () => undefined,
  })

  assert.equal(await uploader.exists("avatars/a.png", TOKEN), true)
  assert.deepEqual(sent[0], {
    type: "head",
    Bucket: "media",
    Key: "avatars/a.png",
  })
  sendError = "missing"
  assert.equal(await uploader.exists("avatars/missing.png", TOKEN), false)
  sendError = new Error("network")
  await assert.rejects(() => uploader.exists("avatars/a.png", TOKEN), /network/)
})

test("rejects missing buckets and logs upload failures before rethrowing", async () => {
  const logged: unknown[] = []
  const failure = Object.assign(new Error("upload failed"), {
    name: "UploadError",
    code: "BadUpload",
    $metadata: { httpStatusCode: 503 },
  })
  const uploader = createAwsS3Uploader({
    createClient: () => ({ send: async () => ({}) }),
    createUpload: () => ({
      on: () => undefined,
      done: async () => {
        throw failure
      },
    }),
    createHeadObjectCommand: (input) => input,
    isNotFound: () => false,
    checksum: async () => "fixed-md5",
    now: () => 0,
    randomUUID: () => "uuid",
    logUploadError: (context) => logged.push(context),
  })
  const file = new File(["body"], "photo.png", { type: "image/png" })

  await assert.rejects(
    () => uploader.uploadFile(file, "avatars", { ...TOKEN, bucket: "" }),
    /Bucket name is required/
  )
  await assert.rejects(
    () => uploader.exists("avatars/a.png", { ...TOKEN, bucket: "" }),
    /Bucket name is required/
  )
  await assert.rejects(
    () => uploader.uploadFile(file, "avatars", TOKEN),
    /upload failed/
  )
  assert.deepEqual(logged, [
    {
      endpoint: "https://s3.example.com",
      bucket: "media",
      key: "avatars/fixed-md5.png",
      contentType: "image/png",
      fileSize: 4,
      partSizeBytes: undefined,
      forcePathStyle: true,
      name: "UploadError",
      message: "upload failed",
      httpStatusCode: 503,
      code: "BadUpload",
    },
  ])
})
