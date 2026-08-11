import { getDictStatusMeta } from "@/features/dictionary-management/lib/dictionary.helpers"
import { Badge } from "@ooiai/stackloom-ui/components/reui/badge"
import { useI18n } from "@/shared/i18n/provider"
import type { DictStatus } from "@/features/dictionary-management/api/dictionary.contracts"

export function DictStatusBadge({ status }: { status: DictStatus }) {
  const { t } = useI18n()
  const meta = getDictStatusMeta(status, t)

  return <Badge variant={meta.badgeVariant}>{meta.label}</Badge>
}
