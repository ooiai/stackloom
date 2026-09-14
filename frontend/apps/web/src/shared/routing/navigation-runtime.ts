type Navigate = (href: string, replace: boolean) => Promise<void>
let navigate: Navigate | undefined

/** Installed by the browser router factory; never stores an SSR router. */
export function setNavigationHandler(handler: Navigate) {
  navigate = handler
}

export function navigateTo(href: string, replace = false) {
  if (typeof window === "undefined") return
  if (/[\u0000-\u001f\u007f]/.test(href)) return
  let target: URL
  try {
    target = new URL(href, window.location.href)
  } catch {
    return
  }
  if (!["http:", "https:"].includes(target.protocol)) return
  if (target.origin !== window.location.origin || !navigate) {
    if (replace) window.location.replace(target.href)
    else window.location.assign(target.href)
    return
  }
  return navigate(`${target.pathname}${target.search}${target.hash}`, replace)
}
