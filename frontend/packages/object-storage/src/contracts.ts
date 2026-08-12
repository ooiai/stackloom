export type ObjectStorageCredentialsRequest = Record<string, never>

export interface ObjectStorageCredentials {
  access_key_id?: string
  accessKeyId?: string
  access_key_secret?: string
  accessKeySecret?: string
  security_token?: string
  securityToken?: string
  expiration: string
  endpoint: string
  region: string
  bucket: string
  credential_scope?: string
  credentialScope?: string
  account_id?: string
  accountId?: string
  force_path_style?: boolean
  forcePathStyle?: boolean
}

export interface SignedObjectUrlRequest {
  path: string
  expires_in?: number
}

export interface SignedObjectUrlResponse {
  signed_url: string
}

export interface UploadRemoteImageRequest {
  url: string
  folder?: string
}

export interface UploadRemoteImageResponse {
  path: string
}

export type RemoteResourceType =
  | "image"
  | "document"
  | "audio"
  | "video"
  | "any"

export interface UploadRemoteObjectRequest {
  url: string
  folder?: string
  resource_type?: RemoteResourceType
}

export interface UploadRemoteObjectResponse {
  path: string
}

export interface ObjectStorageApi {
  getCredentials(
    params: ObjectStorageCredentialsRequest
  ): Promise<ObjectStorageCredentials>
  getSignedUrl(params: SignedObjectUrlRequest): Promise<SignedObjectUrlResponse>
  uploadRemoteImage(
    params: UploadRemoteImageRequest
  ): Promise<UploadRemoteImageResponse>
  uploadRemoteObject(
    params: UploadRemoteObjectRequest
  ): Promise<UploadRemoteObjectResponse>
}

export interface AwsS3Token {
  region: string
  endpoint: string
  accessKeyId: string
  accessKeySecret: string
  bucket: string
  sessionToken: string
  credentialScope?: string
  accountId?: string
  forcePathStyle: boolean
}

export type UploadFileOptions = {
  keyStrategy?: "checksum" | "unique"
  onProgress?: (percent: number) => void
  partSizeBytes?: number
}

export interface UploadFileResult {
  path: string
  checksum: string
  name: string[]
  etag: string | undefined
  size: string
}

export interface AwsS3Uploader {
  upload(
    files: File[],
    folder: string,
    token: AwsS3Token
  ): Promise<UploadFileResult[]>
  uploadFile(
    file: File,
    folder: string,
    token: AwsS3Token,
    options?: UploadFileOptions
  ): Promise<UploadFileResult>
  exists(key: string, token: AwsS3Token): Promise<boolean>
}
