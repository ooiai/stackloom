import { Button } from "@ooiai/stackloom-ui/components/ui/button"
import { useI18n } from "@/shared/i18n/provider"

export function StatsQueryError({ onRetry }: { onRetry: () => void }) {
  const { t } = useI18n()
  return (
    <div role="alert" className="space-y-3 rounded-xl border p-6 text-center">
      <p>{t("errors.http.unknown")}</p>
      <Button variant="outline" onClick={onRetry}>
        {t("common.actions.refresh")}
      </Button>
    </div>
  )
}
