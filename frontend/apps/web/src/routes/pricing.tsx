import { createFileRoute } from "@tanstack/react-router"

import { buildPricingDocument, PricingPageView } from "@/features/pricing"
import { DEFAULT_LOCALE, getLocaleMessages } from "@/shared/i18n/messages"

export const Route = createFileRoute("/pricing")({
  loader: () => getLocaleMessages(DEFAULT_LOCALE),
  component: PricingRoute,
})

function PricingRoute() {
  const document = buildPricingDocument(Route.useLoaderData())
  return <PricingPageView document={document} />
}
