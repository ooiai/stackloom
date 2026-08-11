import { createFileRoute } from "@tanstack/react-router"

import { LegalDocument, buildTermsDocument } from "@/widgets/legal-document"
import { DEFAULT_LOCALE, getLocaleMessages } from "@/shared/i18n/messages"

export const Route = createFileRoute("/terms")({
  loader: () => getLocaleMessages(DEFAULT_LOCALE),
  component: TermsRoute,
})

function TermsRoute() {
  return <LegalDocument document={buildTermsDocument(Route.useLoaderData())} />
}
