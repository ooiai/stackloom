import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { CheckIcon, ChevronsUpDownIcon } from "lucide-react"
import { Button } from "@ooiai/stackloom-ui/components/ui/button"
import { Input } from "@ooiai/stackloom-ui/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@ooiai/stackloom-ui/components/reui/popover"
import { useHeaderContext } from "@/entities/account"
import { pageDirectoryTenants } from "@/entities/tenant"
import { useI18n } from "@/shared/i18n/provider"
import { useDebouncedValue } from "@/shared/lib/debounce/use-debounced-value"
import type { RoleTenant } from "../model/use-user-assign-roles"

const limit = 10

export function RoleTenantPicker({
  tenant,
  onChange,
  disabled,
}: {
  tenant: RoleTenant
  onChange?: (tenant: RoleTenant) => void
  disabled: boolean
}) {
  const { t } = useI18n()
  const { user } = useHeaderContext()
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(0)
  const keyword = useDebouncedValue(search.trim(), 300)
  const waiting = keyword !== search.trim()
  const tenants = useQuery({
    queryKey: ["base", "tenants", "role-picker", user?.id, user?.tenant_id, keyword, page],
    queryFn: ({ signal }) =>
      pageDirectoryTenants(
        { keyword, status: 1, limit, offset: page * limit },
        { signal }
      ),
    enabled: open && !!onChange && !waiting,
    retry: false,
  })
  const count = Math.ceil((tenants.data?.total ?? 0) / limit)
  if (!onChange)
    return <span className="truncate text-sm font-medium">{tenant.name}</span>
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        setSearch("")
        setPage(0)
      }}
    >
      <PopoverTrigger
        disabled={disabled}
        render={
          <Button
            type="button"
            variant="outline"
            className="min-w-0 flex-1 justify-between"
          />
        }
      >
        <span className="truncate">{tenant.name}</span>
        <ChevronsUpDownIcon className="text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 max-w-[90vw] space-y-2">
        <Input
          aria-label={t("users.assignRoles.searchTenant")}
          placeholder={t("users.assignRoles.searchTenant")}
          maxLength={100}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setPage(0)
          }}
        />
        <div key={keyword + ":" + page} className="max-h-56 overflow-y-auto">
          {waiting || tenants.isPending ? (
            <p role="status">{t("common.loading.default")}</p>
          ) : tenants.isError ? (
            <p role="alert">{t("users.assignRoles.loadFailed")}</p>
          ) : !tenants.data.items.length ? (
            <p role="status">{t("users.assignRoles.noTenant")}</p>
          ) : (
            tenants.data.items.map((item) => (
              <Button
                key={item.id}
                type="button"
                variant="ghost"
                className="w-full justify-start font-normal"
                aria-pressed={item.id === tenant.id}
                disabled={
                  !!item.expired_at &&
                  Date.parse(item.expired_at) <= tenants.dataUpdatedAt
                }
                onClick={() => {
                  onChange(item)
                  setOpen(false)
                }}
              >
                <span className="truncate">{item.name}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {item.slug}
                </span>
                {item.id === tenant.id && <CheckIcon className="ml-auto" />}
              </Button>
            ))
          )}
        </div>
        {!waiting && count > 1 && (
          <div className="flex items-center justify-between text-xs">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={page === 0}
              onClick={() => setPage(page - 1)}
            >
              {t("common.pagination.previous")}
            </Button>
            {page + 1} / {count}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={page + 1 >= count}
              onClick={() => setPage(page + 1)}
            >
              {t("common.pagination.next")}
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
