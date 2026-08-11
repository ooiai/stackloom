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
