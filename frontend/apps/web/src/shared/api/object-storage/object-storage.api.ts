import { post } from "@/shared/api/http/client"

import type {
  ObjectStorageCredentials,
  ObjectStorageCredentialsRequest,
  SignedObjectUrlRequest,
  SignedObjectUrlResponse,
  UploadRemoteImageRequest,
  UploadRemoteImageResponse,
  UploadRemoteObjectRequest,
  UploadRemoteObjectResponse,
} from "./object-storage.contracts"

const prefix = "/apiv1/sys/aws"

export const objectStorageApi = {
  getCredentials: (
    params: ObjectStorageCredentialsRequest
  ): Promise<ObjectStorageCredentials> => post(`${prefix}/sts`, params),
  getSignedUrl: (
    params: SignedObjectUrlRequest
  ): Promise<SignedObjectUrlResponse> => post(`${prefix}/sign_url`, params),
  uploadRemoteImage: (
    params: UploadRemoteImageRequest
  ): Promise<UploadRemoteImageResponse> =>
    post(`${prefix}/upload_remote_image`, params),
  uploadRemoteObject: (
    params: UploadRemoteObjectRequest
  ): Promise<UploadRemoteObjectResponse> =>
    post(`${prefix}/upload_remote_object`, params),
}
