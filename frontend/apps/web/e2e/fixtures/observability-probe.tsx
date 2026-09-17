import { createRoot } from "react-dom/client"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { ObservabilityPage } from "../../src/features/observability"
import { HEADER_CONTEXT_QUERY_KEY } from "../../src/entities/account"
import { I18nProvider } from "../../src/shared/i18n/provider"
import { getLocaleMessages } from "../../src/shared/i18n/messages"
import { setStorageItem } from "../../src/shared/lib/persisted-state/persisted-state"
import { STORAGE_ENUM } from "../../src/shared/config/enums"

export async function mount(tool: "grafana" | "prometheus", permCodes: string[]) {
  setStorageItem(STORAGE_ENUM.FP, "observability-fixture-fingerprint")
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  client.setQueryData(HEADER_CONTEXT_QUERY_KEY, {
    user: { id: "fixture-operator", tenant_id: "fixture-tenant" },
    menu_codes: [],
    perm_codes: permCodes,
  })
  const host = document.createElement("div")
  host.dataset.testid = "observability-probe"
  host.style.cssText =
    "position:fixed;inset:0;background:var(--background);overflow:auto;z-index:50;padding:24px"
  document.body.append(host)
  const messages = await getLocaleMessages("en-US")
  createRoot(host).render(
    <QueryClientProvider client={client}>
      <I18nProvider locale="en-US" messages={messages}>
        <ObservabilityPage tool={tool} />
      </I18nProvider>
    </QueryClientProvider>,
  )
}
