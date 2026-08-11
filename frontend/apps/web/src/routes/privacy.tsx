import { createFileRoute } from "@tanstack/react-router"

import { LegalDocument, buildPrivacyDocument } from "@/widgets/legal-document"
import { DEFAULT_LOCALE, getLocaleMessages } from "@/shared/i18n/messages"

export const Route = createFileRoute("/privacy")({
  loader: () => getLocaleMessages(DEFAULT_LOCALE),
  component: PrivacyRoute,
})

function PrivacyRoute() {
  return <LegalDocument document={buildPrivacyDocument(Route.useLoaderData())} />
}
