import {
  compressImageFile as compress,
  cropImageToFile as crop,
} from "@ooiai/stackloom-toolkit/image"
import type {
  ImageCompressionOptions,
  ImageCropRect,
} from "@ooiai/stackloom-toolkit/image"

export type {
  ImageCompressionOptions,
  ImageCropRect,
} from "@ooiai/stackloom-toolkit/image"

export const AVATAR_IMAGE_COMPRESSION_OPTIONS: ImageCompressionOptions = {
  maxDimension: 512,
  preferredType: "image/webp",
  preferredQuality: 0.72,
  fallbackType: "image/png",
}

function resolveOptions(options: ImageCompressionOptions) {
  return {
    ...AVATAR_IMAGE_COMPRESSION_OPTIONS,
    ...options,
    maxDimension:
      options.maxDimension ??
      AVATAR_IMAGE_COMPRESSION_OPTIONS.maxDimension ??
      512,
  }
}

export function cropImageToFile(
  image: HTMLImageElement,
  rect: ImageCropRect,
  options: ImageCompressionOptions = AVATAR_IMAGE_COMPRESSION_OPTIONS
) {
  return crop(image, rect, resolveOptions(options))
}

export function compressImageFile(
  file: File,
  options: ImageCompressionOptions = AVATAR_IMAGE_COMPRESSION_OPTIONS
) {
  return compress(file, resolveOptions(options))
}
