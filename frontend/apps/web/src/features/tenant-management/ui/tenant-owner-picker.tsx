import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { CheckIcon, ChevronDownIcon } from "lucide-react"
import { Button } from "@ooiai/stackloom-ui/components/ui/button"
import { Input } from "@ooiai/stackloom-ui/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@ooiai/stackloom-ui/components/reui/popover"
import {
  accountApi,
  formatDirectoryUser,
  useDirectoryUser,
} from "@/entities/account"
import { useI18n } from "@/shared/i18n/provider"
import { useDebouncedValue } from "@/shared/lib/debounce/use-debounced-value"

const PAGE_SIZE = 20

export function TenantOwnerPicker({
  id,
  value,
  onChange,
  onBlur,
  onReset,
}: {
  id: string
  value: string
  onChange: (id: string) => void
  onBlur: () => void
  onReset?: () => void
}) {
  const { t, locale } = useI18n()
  const owner = useDirectoryUser(value)
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const [offset, setOffset] = useState(0)
  const keyword = useDebouncedValue(search.trim(), 300)
  const waiting = keyword !== search.trim()
  const users = useQuery({
    queryKey: ["base", "users", "owners", ...owner.scope, keyword, offset],
    queryFn: ({ signal }) =>
      accountApi.listDirectoryUsers(
        {
          keyword: keyword || undefined,
          limit: PAGE_SIZE,
          offset,
        },
        { signal, skipErrorHandler: true }
      ),
    enabled: open && owner.canSearch && !waiting,
    retry: false,
  })

  return (
    <Popover
      open={open && owner.canSearch}
      onOpenChange={(next) => {
        setOpen(next)
        setSearch("")
        setOffset(0)
      }}
    >
      <PopoverTrigger
        disabled={!owner.canSearch}
        render={
          <Button
            id={id}
            type="button"
            variant="outline"
            onBlur={onBlur}
            className="h-8 w-full justify-between font-normal"
          />
        }
      >
        <span className="truncate">
          {owner.label || t("tenants.form.owner_user_id.placeholder")}
        </span>
        <ChevronDownIcon className="text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--anchor-width)">
        <Input
          maxLength={100}
          placeholder={t("tenants.form.owner_user_id.search")}
          aria-label={t("tenants.form.owner_user_id.search")}
          value={search}
          onChange={(event) => {
            setSearch(event.target.value)
            setOffset(0)
          }}
        />
        {onReset && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              onReset()
              setOpen(false)
            }}
          >
            {t("tenants.form.owner_user_id.reset")}
          </Button>
        )}
        <div className="max-h-52 overflow-y-auto" key={keyword + ":" + offset}>
          {waiting || users.isPending ? (
            <p role="status">{t("common.loading.default")}</p>
          ) : users.isError ? (
            <p role="alert">{t("tenants.form.owner_user_id.failed")}</p>
          ) : !users.data.items.length ? (
            <p role="status">{t("tenants.form.owner_user_id.empty")}</p>
          ) : (
            users.data.items.map((user) => (
              <Button
                key={user.id}
                type="button"
                variant="ghost"
                className="w-full justify-between font-normal"
                aria-pressed={user.id === value}
                onClick={() => {
                  owner.remember(user)
                  onChange(user.id)
                  setOpen(false)
                }}
              >
                <span className="truncate">
                  {formatDirectoryUser(user, locale)}
                </span>
                {user.id === value && <CheckIcon />}
              </Button>
            ))
          )}
        </div>
        {!waiting && users.data && users.data.total > PAGE_SIZE && (
          <div className="flex justify-between">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={!offset}
              onClick={() => setOffset(offset - PAGE_SIZE)}
            >
              {t("common.pagination.previous")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={offset + PAGE_SIZE >= users.data.total}
              onClick={() => setOffset(offset + PAGE_SIZE)}
            >
              {t("common.pagination.next")}
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
