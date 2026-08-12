import {
  normalizeAwsObjectRef as normalizeObjectRef,
  resolveAwsObjectRequestValue as resolveObjectRequestValue,
  resolveAwsObjectUrl as resolveObjectUrl,
} from "@ooiai/stackloom-object-storage"

import { PUBLIC_OSS_URL } from "@/shared/config/constants"

export {
  buildAwsObjectUrl,
  isAwsObjectPathOrUrl,
  mapStsToAwsS3Token,
  OBJECT_REF_MAX_LENGTH,
  SINGLE_REQUEST_UPLOAD_PART_SIZE_BYTES,
  uploadAwsObject,
} from "@ooiai/stackloom-object-storage"

export function resolveAwsObjectUrl(
  value?: string | null,
  baseUrl: string = PUBLIC_OSS_URL
) {
  return resolveObjectUrl(value, baseUrl)
}

export function normalizeAwsObjectRef(
  value?: string | null,
  baseUrl: string = PUBLIC_OSS_URL
) {
  return normalizeObjectRef(value, baseUrl)
}

export function resolveAwsObjectRequestValue(
  value?: string | null,
  baseUrl: string = PUBLIC_OSS_URL
) {
  return resolveObjectRequestValue(value, baseUrl)
}
