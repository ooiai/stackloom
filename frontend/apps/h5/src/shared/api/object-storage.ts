import { resolveAwsObjectUrl } from "@ooiai/stackloom-object-storage/object-ref"

import { resolvePublicRuntimeConfig } from "../config/runtime-config"

const { ossUrl } = resolvePublicRuntimeConfig(import.meta.env)

export function resolveH5ObjectUrl(value?: string | null) {
  return resolveAwsObjectUrl(value, ossUrl)
}
