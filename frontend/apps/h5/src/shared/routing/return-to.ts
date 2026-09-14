import { resolveLocalReturnTo } from "@ooiai/stackloom-toolkit/return-to"

export function resolveReturnTo(value: unknown, fallback = "/") {
  return resolveLocalReturnTo(value, fallback, ["/signin"])
}
