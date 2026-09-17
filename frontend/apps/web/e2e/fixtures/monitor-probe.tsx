import { createRoot } from "react-dom/client"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { MonitorPage } from "../../src/features/system-monitoring"
import { HEADER_CONTEXT_QUERY_KEY } from "../../src/entities/account"
import { I18nProvider } from "../../src/shared/i18n/provider"
import { getLocaleMessages } from "../../src/shared/i18n/messages"
import { setStorageItem } from "../../src/shared/lib/persisted-state/persisted-state"
import { STORAGE_ENUM } from "../../src/shared/config/enums"

let client: QueryClient
export function permissions(allowed: boolean) {
  client.setQueryData(HEADER_CONTEXT_QUERY_KEY, {
    user: { id: "monitor-operator", tenant_id: "monitor-tenant" },
    menu_codes: [],
    perm_codes: allowed
      ? ["SYSTEM:MONITOR:CLUSTER_METRICS"]
      : ["SYSTEM:MONITOR"],
  })
}

export async function mount(allowed: boolean) {
  setStorageItem(STORAGE_ENUM.FP, "monitor-fixture-fingerprint")
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  permissions(allowed)
  const host = document.createElement("div")
  host.dataset.testid = "monitor-probe"
  host.style.cssText =
    "position:fixed;inset:0;background:var(--background);overflow:auto;z-index:50"
  document.body.append(host)
  createRoot(host).render(
    <QueryClientProvider client={client}>
      <I18nProvider locale="en-US" messages={await getLocaleMessages("en-US")}>
        <MonitorPage />
      </I18nProvider>
    </QueryClientProvider>
  )
}
