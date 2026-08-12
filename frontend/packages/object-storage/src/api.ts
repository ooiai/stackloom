import type { HttpClient } from "@ooiai/stackloom-http"

import type {
  ObjectStorageApi,
  ObjectStorageCredentials,
  ObjectStorageCredentialsRequest,
  SignedObjectUrlRequest,
  SignedObjectUrlResponse,
  UploadRemoteImageRequest,
  UploadRemoteImageResponse,
  UploadRemoteObjectRequest,
  UploadRemoteObjectResponse,
} from "./contracts.ts"

const PREFIX = "/apiv1/sys/aws"

export function createObjectStorageApi(http: HttpClient): ObjectStorageApi {
  return {
    getCredentials: (
      params: ObjectStorageCredentialsRequest
    ): Promise<ObjectStorageCredentials> => http.post(`${PREFIX}/sts`, params),
    getSignedUrl: (
      params: SignedObjectUrlRequest
    ): Promise<SignedObjectUrlResponse> =>
      http.post(`${PREFIX}/sign_url`, params),
    uploadRemoteImage: (
      params: UploadRemoteImageRequest
    ): Promise<UploadRemoteImageResponse> =>
      http.post(`${PREFIX}/upload_remote_image`, params),
    uploadRemoteObject: (
      params: UploadRemoteObjectRequest
    ): Promise<UploadRemoteObjectResponse> =>
      http.post(`${PREFIX}/upload_remote_object`, params),
  }
}
