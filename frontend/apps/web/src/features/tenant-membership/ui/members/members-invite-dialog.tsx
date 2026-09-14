"use client"

import { Dialog, DialogPortal, DialogOverlay, DialogPopup, DialogClose, DialogTitle, DialogDescription } from "@ooiai/stackloom-ui/components/topui/dialog"
import { useQuery } from "@tanstack/react-query"
import {
  CheckIcon,
  ClockIcon,
  CopyIcon,
  Link2Icon,
  UsersIcon,
  XIcon,
} from "lucide-react"

import { Button } from "@ooiai/stackloom-ui/components/ui/button"
import { Input } from "@ooiai/stackloom-ui/components/ui/input"
import { Spinner } from "@ooiai/stackloom-ui/components/ui/spinner"
import { useCopyToClipboard } from "@/shared/lib/clipboard/use-copy-to-clipboard"
import { cn } from "@ooiai/stackloom-ui/lib/cn"
import { useI18n } from "@/shared/i18n/provider"
import { memberApi } from "@/features/tenant-membership/api/tenant-membership.api"

interface MembersInviteDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function MembersInviteDialog({
  open,
  onOpenChange,
}: MembersInviteDialogProps) {
  const { t } = useI18n()
  const { copied, copy } = useCopyToClipboard({ timeout: 5000 })

  const { data, isFetching } = useQuery({
    queryKey: ["members", "invite-code"],
    queryFn: () => memberApi.getInviteCode(),
    enabled: open,
    staleTime: 1000 * 60 * 5,
  })

  const inviteLink =
    data?.invite_code && typeof window !== "undefined"
      ? `${window.location.origin}/join?code=${data.invite_code}`
      : ""

  const handleCopy = () => copy(inviteLink)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPortal>
        <DialogOverlay />
        <DialogPopup className="flex max-w-lg flex-col rounded-2xl">
          {/* Header */}
          <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-full bg-primary/10">
                <UsersIcon className="size-5 text-primary" />
              </div>
              <div>
                <DialogTitle className="text-base font-semibold">
                  {t("members.invite.title")}
                </DialogTitle>
                <DialogDescription className="mt-0.5 text-sm text-muted-foreground">
                  {t("members.invite.description")}
                </DialogDescription>
              </div>
            </div>
            <DialogClose
              render={
                <Button type="button" variant="ghost" size="icon-xs" aria-label={t("common.actions.cancel")} className="mt-0.5 size-7 rounded-md" />
              }
            >
              <XIcon className="size-4" />
            </DialogClose>
          </div>

          {/* Body */}
          <div className="space-y-4 px-6 pb-6">
            <div className="space-y-1.5">
              <label htmlFor="member-invite-link" className="text-sm font-medium">
                {t("members.invite.linkLabel")}
              </label>
              {isFetching ? (
                <div className="flex h-9 items-center gap-2 rounded-md border border-border bg-muted/50 px-3 text-sm text-muted-foreground">
                  <Spinner className="size-3.5" />
                  <span>{t("members.invite.loading")}</span>
                </div>
              ) : (
                <div className="relative mt-1.5">
                  <div className="pointer-events-none absolute inset-y-0 left-3 flex items-center">
                    <Link2Icon className="size-3.5 text-muted-foreground" />
                  </div>
                  <Input
                    id="member-invite-link"
                    readOnly
                    value={inviteLink}
                    className="pr-10 pl-8 font-mono text-xs"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={handleCopy}
                    disabled={!inviteLink}
                    className="absolute inset-y-0 right-0 h-full w-9 rounded-l-none rounded-r-md"
                    aria-label={
                      copied
                        ? t("members.invite.copied")
                        : t("members.invite.copyLink")
                    }
                  >
                    <div className="relative size-4">
                      <CheckIcon
                        className={cn(
                          "absolute inset-0 size-4 text-primary transition-[transform,opacity] duration-200",
                          copied ? "scale-100 opacity-100" : "scale-0 opacity-0"
                        )}
                      />
                      <CopyIcon
                        className={cn(
                          "absolute inset-0 size-4 transition-[transform,opacity] duration-200",
                          copied ? "scale-0 opacity-0" : "scale-100 opacity-100"
                        )}
                      />
                    </div>
                  </Button>
                </div>
              )}
            </div>

            <Button
              className="w-full gap-2"
              onClick={handleCopy}
              disabled={isFetching || !inviteLink}
            >
              <div className="relative size-4">
                <CheckIcon
                  className={cn(
                    "absolute inset-0 size-4 transition-[transform,opacity] duration-200",
                    copied ? "scale-100 opacity-100" : "scale-0 opacity-0"
                  )}
                />
                <CopyIcon
                  className={cn(
                    "absolute inset-0 size-4 transition-[transform,opacity] duration-200",
                    copied ? "scale-0 opacity-0" : "scale-100 opacity-100"
                  )}
                />
              </div>
              {copied
                ? t("members.invite.copied")
                : t("members.invite.copyLink")}
            </Button>

            {/* Expiry hint */}
            <div className="flex items-center gap-1.5 text-xs text-primary">
              <ClockIcon className="size-3.5 shrink-0" />
              <span>{t("members.invite.expiry")}</span>
            </div>
          </div>
        </DialogPopup>
      </DialogPortal>
    </Dialog>
  )
}
