"use client"

import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { LinkIcon } from "lucide-react"
import { toast } from "sonner"
import { useAlertDialog } from "@/shared/ui/alert-dialog-provider"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ooiai/stackloom-ui/components/reui/select"
import { Checkbox } from "@ooiai/stackloom-ui/components/reui/checkbox"
import { Button } from "@ooiai/stackloom-ui/components/ui/button"
import { Input } from "@ooiai/stackloom-ui/components/ui/input"
import {
  Dialog,
  DialogDescription,
  DialogOverlay,
  DialogPopup,
  DialogPortal,
  DialogTitle,
} from "@ooiai/stackloom-ui/components/topui/dialog"
import {
  invalidateHeaderSharedQueries,
  usePermissionAccess,
} from "@/entities/account"
import { useI18n } from "@/shared/i18n/provider"
import { menuApi } from "../api/menu.api"
import type {
  MenuAction,
  MenuData,
  MenuLink,
  MenuPermissionCatalog,
} from "../api/menu.contracts"

const key = (id: string) => ["base", "menus", "permissions", id] as const

function linked(actions: MenuAction[]): MenuLink[] {
  return actions.flatMap((a) =>
    a.is_required == null ? [] : [{ perm_id: a.id, is_required: a.is_required }]
  )
}

export function MenuPermissions({ menu }: { menu: MenuData }) {
  const { t } = useI18n()
  const { hasPerm } = usePermissionAccess()
  const canView = hasPerm("BACKEND:MENU:GET_PERMS")
  const query = useQuery({
    queryKey: key(menu.id),
    queryFn: () => menuApi.permissions(menu.id),
    enabled: canView,
  })
  // Snapshot the catalog when opening so background refetches cannot replace the draft.
  const [editing, setEditing] = useState<MenuPermissionCatalog | null>(null)
  if (!canView) return null
  const directory = query.data?.actions.find(
    (a) => a.directory_id === query.data?.directory_id
  )
  const selected =
    query.data?.actions.filter((a) => a.is_required != null) ?? []
  return (
    <section className="rounded-lg border bg-background p-4 text-sm">
      <div className="flex items-center justify-between gap-3">
        <h4 className="font-semibold">
          {t("menus.links.title")}{" "}
          <span className="text-muted-foreground">
            {query.data && selected.length}
          </span>
        </h4>
        {hasPerm("BACKEND:MENU:SAVE_PERMS") && (
          <Button
            size="sm"
            variant="outline"
            disabled={!query.data || query.isFetching || query.isError}
            onClick={() => setEditing(query.data ?? null)}
          >
            <LinkIcon />
            {t("menus.links.edit")}
          </Button>
        )}
      </div>
      {query.data && !query.isError && (
        <p className="mt-1 text-xs text-muted-foreground">
          {directory?.group ??
            t(
              query.data.directory_id
                ? "menus.links.unavailable"
                : "menus.links.unbound"
            )}
        </p>
      )}
      {query.isError ? (
        <div role="alert">
          {t("menus.links.error")}{" "}
          <Button variant="ghost" onClick={() => void query.refetch()}>
            {t("common.actions.refresh")}
          </Button>
        </div>
      ) : selected.length ? (
        <ul className="mt-3 divide-y">
          {selected.map((a) => (
            <li
              key={a.id}
              className="grid gap-x-3 gap-y-1 py-2 md:grid-cols-[minmax(10rem,1fr)_1.3fr_1.2fr] md:items-center"
            >
              <div className="flex items-center gap-2">
                <span>{a.name}</span>
                {a.is_required && (
                  <span className="rounded bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                    {t("menus.links.required")}
                  </span>
                )}
              </div>
              <code className="text-xs break-all text-muted-foreground">
                {a.code}
              </code>
              <code className="text-xs break-all text-muted-foreground">
                {a.method} {a.action}
              </code>
            </li>
          ))}
        </ul>
      ) : query.isPending || directory ? (
        <p className="mt-2 text-muted-foreground">
          {t(query.isPending ? "common.loading.default" : "menus.links.empty")}
        </p>
      ) : null}
      {editing && (
        <PermissionEditor
          menu={menu}
          catalog={editing}
          close={() => setEditing(null)}
        />
      )}
    </section>
  )
}

function PermissionEditor({
  menu,
  catalog,
  close,
}: {
  menu: MenuData
  catalog: MenuPermissionCatalog
  close: () => void
}) {
  const { t } = useI18n()
  const client = useQueryClient()
  const dialog = useAlertDialog()
  const { actions, directory_id: original } = catalog
  const directories = new Map(actions.map((a) => [a.directory_id, a.group]))
  const [directory, setDirectory] = useState(original)
  const [search, setSearch] = useState("")
  const [draft, setDraft] = useState(
    () => new Map(linked(actions).map((a) => [a.perm_id, a.is_required]))
  )
  const changed =
    directory !== original ||
    actions.some((a) => (draft.get(a.id) ?? null) !== a.is_required)
  const expected = { directory_id: original, items: linked(actions) }
  const selection = {
    directory_id: directory,
    items: Array.from(draft, ([perm_id, is_required]) => ({
      perm_id,
      is_required,
    })),
  }
  const save = useMutation({
    mutationFn: (confirmation: string) =>
      menuApi.savePermissions(menu.id, expected, selection, confirmation),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["base", "roles"] })
      void invalidateHeaderSharedQueries(client)
      toast.success(t("menus.links.saved"))
      close()
    },
    onSettled: () => client.invalidateQueries({ queryKey: key(menu.id) }),
  })
  const preview = useMutation({
    mutationFn: () => menuApi.previewPermissions(menu.id, expected, selection),
    onSuccess: ({ roles, added, removed, confirmation }) => {
      dialog.show({
        title: t("menus.links.syncTitle", { name: menu.name }),
        description: t("menus.links.syncDescription", {
          roles,
          added,
          removed,
        }),
        confirmText: t("menus.links.syncConfirm"),
        cancelText: t("common.actions.cancel"),
        autoCloseOnConfirm: true,
        onConfirm: () => save.mutate(confirmation),
      })
    },
    onError: () => client.invalidateQueries({ queryKey: key(menu.id) }),
  })
  const pending = preview.isPending || save.isPending
  const term = search.trim().toLowerCase()
  const rows = actions.filter(
    (a) =>
      a.directory_id === directory &&
      [a.name, a.code, a.action].some((s) => s.toLowerCase().includes(term))
  )
  const count = rows.filter((a) => draft.has(a.id)).length
  const partial = count > 0 && count < rows.length

  function changeDirectory(value: string | null) {
    if (value == null) return
    const target = value === "none" ? null : value
    if (target === directory) return
    function change() {
      setDirectory(target)
      setSearch("")
      setDraft(
        target === original
          ? new Map(linked(actions).map((a) => [a.perm_id, a.is_required]))
          : new Map()
      )
    }
    if (!directory) return change()
    const from = directories.get(directory) ?? t("menus.links.unavailable")
    dialog.show({
      title: t(target ? "menus.links.switchTitle" : "menus.links.unbind"),
      description: target
        ? t("menus.links.switchDescription", {
            from,
            to: directories.get(target) ?? "",
          })
        : t("menus.links.unbindDescription", { from }),
      confirmText: t("common.actions.confirm"),
      cancelText: t("common.actions.cancel"),
      autoCloseOnConfirm: true,
      onConfirm: change,
    })
  }

  function select(rows: MenuAction[], checked: boolean) {
    const next = new Map(draft)
    for (const a of rows) {
      if (checked) next.set(a.id, draft.get(a.id) ?? a.is_required ?? false)
      else next.delete(a.id)
    }
    setDraft(next)
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) close()
      }}
    >
      <DialogPortal>
        <DialogOverlay />
        <DialogPopup className="flex max-h-[88dvh] max-w-2xl flex-col gap-4 rounded-xl p-5">
          <div className="space-y-1">
            <DialogTitle>
              {t("menus.links.title")} · {menu.name}
            </DialogTitle>
            <DialogDescription>
              {t("menus.links.description", { name: menu.name })}
            </DialogDescription>
          </div>
          <div className="space-y-2">
            <label
              htmlFor="permission-directory"
              className="text-sm font-medium"
            >
              {t("menus.links.directory")}
            </label>
            <Select
              value={directory ?? "none"}
              onValueChange={changeDirectory}
              disabled={pending}
            >
              <SelectTrigger id="permission-directory" className="w-full">
                <SelectValue>
                  {directory
                    ? (directories.get(directory) ??
                      t("menus.links.unavailable"))
                    : t("menus.links.choose")}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {Array.from(directories, ([id, path]) => (
                  <SelectItem key={id} value={id}>
                    {path}
                  </SelectItem>
                ))}
                {directory && (
                  <SelectItem value="none">
                    {t("menus.links.unbind")}
                  </SelectItem>
                )}
              </SelectContent>
            </Select>
          </div>
          {directory && directories.has(directory) && (
            <>
              <Input
                type="search"
                placeholder={t("menus.links.search")}
                aria-label={t("menus.links.search")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <div className="min-h-0 flex-1 space-y-2 overflow-y-auto text-sm">
                {!rows.length ? (
                  <p className="py-6 text-center text-muted-foreground">
                    {t("menus.links.noResults")}
                  </p>
                ) : (
                  <div className="rounded-lg border">
                    <div className="flex items-center justify-between gap-3 bg-muted/40 px-4 py-3 font-medium">
                      <label className="flex cursor-pointer items-center gap-3">
                        <Checkbox
                          checked={count === rows.length}
                          indeterminate={partial}
                          className={
                            partial
                              ? "border-primary bg-primary text-primary-foreground before:h-0.5 before:w-2.5 before:rounded-full before:bg-current dark:bg-primary [&_svg]:hidden"
                              : undefined
                          }
                          disabled={pending}
                          onCheckedChange={(value) => select(rows, value)}
                        />
                        {t(term ? "menus.links.filtered" : "menus.links.all")}
                        <span className="text-xs text-muted-foreground">
                          {count}/{rows.length}
                        </span>
                      </label>
                      <span className="text-xs">
                        {t("menus.links.required")}
                      </span>
                    </div>
                    {rows.map((a) => (
                      <div
                        key={a.id}
                        className="flex items-center justify-between gap-3 border-t px-4 py-2"
                      >
                        <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                          <Checkbox
                            checked={draft.has(a.id)}
                            disabled={pending}
                            onCheckedChange={(value) => select([a], value)}
                          />
                          <span className="min-w-0">
                            {a.name}
                            <code className="block text-xs break-all text-muted-foreground">
                              {a.code} · {a.method} {a.action}
                            </code>
                          </span>
                        </label>
                        <Checkbox
                          aria-label={a.name + " " + t("menus.links.required")}
                          checked={draft.get(a.id) ?? false}
                          disabled={!draft.has(a.id) || pending}
                          onCheckedChange={(v) =>
                            setDraft(new Map(draft).set(a.id, v))
                          }
                          className="mr-1"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
          <div className="flex items-center gap-2 border-t pt-4">
            <span className="mr-auto text-sm text-muted-foreground">
              {t("menus.links.count", { count: draft.size })}
            </span>
            <Button variant="outline" disabled={pending} onClick={close}>
              {t("common.actions.cancel")}
            </Button>
            <Button
              disabled={pending || !changed}
              onClick={() => preview.mutate()}
            >
              {t("common.actions.save")}
            </Button>
          </div>
        </DialogPopup>
      </DialogPortal>
    </Dialog>
  )
}
