import type { ComponentPropsWithRef } from "react"
import { Link as RouterLink, useRouter } from "@tanstack/react-router"
import { navigationOptions } from "./search"

export default function Link({
  href,
  children,
  ...props
}: ComponentPropsWithRef<"a"> & {
  href: string
}) {
  const router = useRouter()
  const scheme = href.trim().match(/^([a-z][a-z\d+.-]*):/i)?.[1]?.toLowerCase()
  const safe = !/[\u0000-\u001f\u007f]/.test(href) && (!scheme || ["http", "https", "mailto", "tel"].includes(scheme) || (scheme === "blob" && props.download !== undefined))
  let destination = href
  if (safe && router.origin && /^(?:https?:|\/\/)/i.test(href)) {
    try {
      const url = new URL(href, router.origin)
      if (url.origin === router.origin) destination = `${url.pathname}${url.search}${url.hash}`
    } catch {
      return <a {...props}>{children}</a>
    }
  }
  const native = !safe || /^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(destination) || props.download !== undefined
  if (!native) {
    return <RouterLink {...navigationOptions(destination)} {...props}>{children}</RouterLink>
  }
  return (
    <a href={safe ? href : undefined} {...props}>
      {children}
    </a>
  )
}
