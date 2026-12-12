import { Skeleton } from "@ooiai/stackloom-ui/components/ui/skeleton"
import { useI18n } from "@/shared/i18n/provider"

export function StatsSkeleton({ view }: {
  view: "overview" | "growth" | "behavior" | "retention" | "funnel"
}) {
  const { t } = useI18n()
  const single = view === "retention" || view === "funnel"
  return (
    <div role="status" aria-label={t("common.loading.default")} className="space-y-6">
      {view === "overview" && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
          {Array.from({ length: 7 }, (_, index) => (
            <div key={index} className="space-y-3 rounded-xl border bg-card p-4">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-8 w-1/2" />
            </div>
          ))}
        </div>
      )}
      <div className={single ? "" : "grid gap-4 lg:grid-cols-2"}>
        {Array.from({ length: single ? 1 : 2 }, (_, index) => (
          <div key={index} className="space-y-4 rounded-xl border bg-card p-5">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-64 w-full" />
          </div>
        ))}
      </div>
    </div>
  )
}
