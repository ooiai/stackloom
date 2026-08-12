import { HeadObjectCommand, NotFound, S3Client } from "@aws-sdk/client-s3"
import { Upload } from "@aws-sdk/lib-storage"

import type {
  AwsS3Token,
  AwsS3Uploader,
  UploadFileOptions,
} from "./contracts.ts"
import { fileChecksum } from "./file-checksum.ts"

interface S3ClientPort {
  send(command: unknown): Promise<unknown>
}

interface UploadProgress {
  loaded?: number
  total?: number
}

interface ManagedUploadPort {
  on(
    event: "httpUploadProgress",
    listener: (progress: UploadProgress) => void
  ): void
  done(): Promise<{ ETag?: string }>
}

interface HeadObjectInput {
  Bucket: string
  Key: string
}

interface ManagedUploadInput {
  client: S3ClientPort
  partSize: number | undefined
  params: {
    Bucket: string
    Key: string
    Body: File
    ContentType: string
  }
}

interface UploadErrorContext {
  endpoint: string
  bucket: string
  key: string
  contentType: string
  fileSize: number
  partSizeBytes: number | undefined
  forcePathStyle: boolean
  name: string | undefined
  message: string | undefined
  httpStatusCode: number | undefined
  code: string | undefined
}

export interface AwsS3UploaderDependencies {
  createClient(token: AwsS3Token): S3ClientPort
  createUpload(input: ManagedUploadInput): ManagedUploadPort
  createHeadObjectCommand(input: HeadObjectInput): unknown
  isNotFound(error: unknown): boolean
  checksum(file: Blob): Promise<string>
  now(): number
  randomUUID(): string | undefined
  random(): number
  logUploadError(context: UploadErrorContext): void
}

function createDefaultDependencies(): AwsS3UploaderDependencies {
  return {
    createClient: (token) =>
      new S3Client({
        region: token.region,
        endpoint: token.endpoint,
        credentials: {
          accessKeyId: token.accessKeyId,
          secretAccessKey: token.accessKeySecret,
          sessionToken: token.sessionToken,
          credentialScope: token.credentialScope,
          accountId: token.accountId,
        },
        forcePathStyle: token.forcePathStyle || false,
      }) as S3ClientPort,
    createUpload: (input) =>
      new Upload({
        client: input.client as S3Client,
        partSize: input.partSize,
        params: input.params,
      }) as ManagedUploadPort,
    createHeadObjectCommand: (input) => new HeadObjectCommand(input),
    isNotFound: (error) => error instanceof NotFound,
    checksum: fileChecksum,
    now: Date.now,
    randomUUID: () => {
      if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
        return crypto.randomUUID()
      }
      return undefined
    },
    random: Math.random,
    logUploadError: (context) => console.error("[aws upload failed]", context),
  }
}

function getUploadErrorSummary(error: unknown) {
  if (typeof error !== "object" || error === null) {
    return {
      name: undefined,
      message: String(error),
      httpStatusCode: undefined,
      code: undefined,
    }
  }

  const record = error as Record<string, unknown>
  const metadata =
    typeof record.$metadata === "object" && record.$metadata !== null
      ? (record.$metadata as Record<string, unknown>)
      : null

  return {
    name: typeof record.name === "string" ? record.name : undefined,
    message: typeof record.message === "string" ? record.message : undefined,
    httpStatusCode:
      typeof metadata?.httpStatusCode === "number"
        ? metadata.httpStatusCode
        : undefined,
    code:
      typeof record.Code === "string"
        ? record.Code
        : typeof record.code === "string"
          ? record.code
          : undefined,
  }
}

function normalizeFolder(folder: string) {
  return folder.trim().replace(/^\/+/, "").replace(/\/+$/, "")
}

function getFileExtension(file: File) {
  const name = file.name || "upload"
  const lastDot = name.lastIndexOf(".")
  if (lastDot < 0 || lastDot === name.length - 1) return "bin"
  return name.slice(lastDot + 1).toLowerCase()
}

export function createAwsS3Uploader(
  overrides: Partial<AwsS3UploaderDependencies> = {}
): AwsS3Uploader {
  const dependencies = { ...createDefaultDependencies(), ...overrides }

  const makeUniqueUploadKey = (folder: string, file: File) => {
    const id =
      dependencies.randomUUID() ??
      `${dependencies.now()}-${dependencies.random().toString(16).slice(2)}`
    return `${normalizeFolder(folder)}/${dependencies.now()}-${id}.${getFileExtension(file)}`
  }

  const makeChecksumUploadKey = async (folder: string, file: File) => {
    const checksum = await dependencies.checksum(file)
    return {
      checksum,
      uploadKey: `${normalizeFolder(folder)}/${checksum}.${getFileExtension(file)}`,
    }
  }

  const uploadFile = async (
    file: File,
    folder: string,
    token: AwsS3Token,
    options: UploadFileOptions = {}
  ) => {
    const client = dependencies.createClient(token)
    const bucketName = token.bucket
    if (!bucketName) throw new Error("Bucket name is required")

    const names = file.name.split(".")
    const checksumKey =
      (options.keyStrategy ?? "checksum") === "checksum"
        ? await makeChecksumUploadKey(folder, file)
        : null
    const checksum = checksumKey?.checksum ?? ""
    const uploadKey =
      checksumKey?.uploadKey ?? makeUniqueUploadKey(folder, file)
    const contentType = file.type || "application/octet-stream"
    const uploader = dependencies.createUpload({
      client,
      partSize: options.partSizeBytes,
      params: {
        Bucket: bucketName,
        Key: uploadKey,
        Body: file,
        ContentType: contentType,
      },
    })

    uploader.on("httpUploadProgress", (progress) => {
      if (!options.onProgress) return
      const loaded = progress.loaded ?? 0
      const total = progress.total ?? file.size
      if (!total || total <= 0) return
      options.onProgress(
        Math.max(0, Math.min(100, Math.round((loaded / total) * 100)))
      )
    })

    let result: { ETag?: string }
    try {
      result = await uploader.done()
    } catch (error) {
      dependencies.logUploadError({
        endpoint: token.endpoint,
        bucket: bucketName,
        key: uploadKey,
        contentType,
        fileSize: file.size,
        partSizeBytes: options.partSizeBytes,
        forcePathStyle: token.forcePathStyle,
        ...getUploadErrorSummary(error),
      })
      throw error
    }

    return {
      path: uploadKey,
      checksum,
      name: names,
      etag: result.ETag,
      size: file.size.toString(),
    }
  }

  const upload = async (files: File[], folder: string, token: AwsS3Token) =>
    Promise.all(files.map((file) => uploadFile(file, folder, token)))

  const exists = async (key: string, token: AwsS3Token) => {
    const client = dependencies.createClient(token)
    const bucketName = token.bucket
    if (!bucketName) throw new Error("Bucket name is required")

    try {
      await client.send(
        dependencies.createHeadObjectCommand({ Bucket: bucketName, Key: key })
      )
      return true
    } catch (error) {
      if (dependencies.isNotFound(error)) return false
      throw error
    }
  }

  return { upload, exists, uploadFile }
}
