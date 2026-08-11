import type { ReactNode } from "react"
import { useSyncExternalStore } from "react"

import { SpinnerOverlay } from "@ooiai/stackloom-ui/components/topui/spinner-overlay"

export function ClientMounted({ children }: { children: ReactNode }) {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  )

  return mounted ? <>{children}</> : <SpinnerOverlay visible delay={300} />
}
