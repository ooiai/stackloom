import { Skeleton } from "@ooiai/stackloom-ui/components/ui/skeleton"
import { useI18n } from "@/shared/i18n/provider"

export const gridColumnDefaults = {
  meta: { skeleton: <Skeleton className="my-2 h-4 w-3/4 max-w-36" /> },
}

export function ListSkeleton() {
  const { t } = useI18n()
  return (
    <div
      role="status"
      aria-label={t("common.loading.default")}
      className="space-y-4 p-3"
    >
      {["w-1/2", "w-2/3", "w-2/5", "w-3/5", "w-1/3"].map((width) => (
        <div key={width} className="flex items-center gap-3">
          <Skeleton className="size-5 shrink-0" />
          <Skeleton className={`h-4 ${width}`} />
        </div>
      ))}
    </div>
  )
}
