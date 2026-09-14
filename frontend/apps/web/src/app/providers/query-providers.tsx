"use client"

import {
  QueryClient,
  QueryClientProvider,
  environmentManager,
} from "@tanstack/react-query"
// import { ReactQueryStreamedHydration } from "@tanstack/react-query-next-experimental"
import * as React from "react"
import { useRouter } from "@tanstack/react-router"
import { webSession } from "@/shared/api/http/session"

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // staleTime: 60 * 1000,
        retry: 1,
        // retry: false,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        refetchOnMount: false,
      },
    },
  })
}

let browserQueryClient: QueryClient | undefined = undefined
let browserSessionVersion = 0

function getQueryClient() {
  if (environmentManager.isServer()) {
    return makeQueryClient()
  } else {
    if (browserSessionVersion !== webSession.getVersion()) {
      browserQueryClient?.clear()
      browserQueryClient = undefined
      browserSessionVersion = webSession.getVersion()
    }
    if (!browserQueryClient) browserQueryClient = makeQueryClient()
    return browserQueryClient
  }
}

export function QueryProviders(props: { children: React.ReactNode }) {
  const version = React.useSyncExternalStore(webSession.subscribe, webSession.getVersion, () => 0)
  const router = useRouter()
  React.useEffect(() => webSession.subscribe(() => { router.clearCache() }), [router])
  const queryClient = getQueryClient()

  return (
    <QueryClientProvider key={version} client={queryClient}>
      {/*<ReactQueryStreamedHydration>*/}
      {props.children}
      {/*</ReactQueryStreamedHydration>*/}
      {/*<ReactQueryDevtools initialIsOpen={false} />*/}
    </QueryClientProvider>
  )
}
