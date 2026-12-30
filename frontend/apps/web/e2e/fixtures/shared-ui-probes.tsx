import { useState, type ReactNode } from "react"
import { createRoot, type Root } from "react-dom/client"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { Image } from "@ooiai/stackloom-ui/components/topui/image"
import {
  AlertDialogProvider,
  useAlertDialog,
} from "../../src/shared/ui/alert-dialog-provider"
import { I18nProvider } from "../../src/shared/i18n/provider"
import { getLocaleMessages } from "../../src/shared/i18n/messages"
import {
  compressImageFile,
  cropImageToFile,
} from "../../src/shared/lib/image/image"
import { SigninTenantDialog } from "../../src/features/authentication/ui/signin/signin-tenant-dialog"
import { ForgotPasswordDialog } from "../../src/features/authentication/ui/signin/forgot-password-dialog"
import { DEFAULT_FORGOT_PASSWORD_VALUES } from "../../src/features/authentication/lib/signin.helpers"
import { ChangePasswordDialog } from "../../src/features/account-management/ui/change-password-dialog"
import { MembersInviteDialog } from "../../src/features/tenant-membership/ui/members/members-invite-dialog"
import { UserAssignRolesDialog } from "../../src/features/user-management/ui/user-assign-roles-dialog"
import { RoleAssignMenusDialog } from "../../src/features/role-management/ui/role-assign-menus-dialog"
import { RoleAssignPermsDialog } from "../../src/features/role-management/ui/role-assign-perms-dialog"
import { OAuthClientSecretDialog } from "../../src/features/oauth-client-management/ui/oauth-client-secret-dialog"
import { NotificationsSendDialog } from "../../src/features/notifications/ui/admin/notifications-send-dialog"
import { NotificationsTemplateDialog } from "../../src/features/notifications/ui/admin/notifications-template-dialog"
import { NotificationsRuleDialog } from "../../src/features/notifications/ui/admin/notifications-rule-dialog"
import { NotificationsUserPicker } from "../../src/features/notifications/ui/admin/notifications-user-picker"

let root: Root | undefined
let host: HTMLDivElement | undefined
let updateBusy: (busy: boolean) => void = () => {}
export function setProbeBusy(busy: boolean) {
  updateBusy(busy)
}

function mount(children: ReactNode) {
  root?.unmount()
  host?.remove()
  host = document.createElement("div")
  host.style.cssText = "position:fixed;top:0;left:0;z-index:40;background:white"
  document.body.append(host)
  root = createRoot(host)
  root.render(children)
}

export function mountImageProbe(src: string) {
  function Probe() {
    const [source, setSource] = useState(src)
    return (
      <div data-testid="image-probe">
        <Image
          src={source}
          width={48}
          height={48}
          alt="Probe image"
          className="w-auto"
        />
        <button onClick={() => setSource("/images/logo.png")}>
          Valid source
        </button>
        <button onClick={() => setSource("/missing-probe.png")}>
          Broken source
        </button>
      </div>
    )
  }
  mount(<Probe />)
}

export async function mountDialogProbe(name: string) {
  const messages = await getLocaleMessages("en-US")
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  // Avoid live reads or writes for the invite-code fixture.
  queryClient.setQueryData(["members", "invite-code"], {
    invite_code: "fixture-only",
  })
  function Probe() {
    const [open, setOpen] = useState(false)
    const [busy, setBusy] = useState(false)
    const [selected, setSelected] = useState<string[]>([])
    const [toggles, setToggles] = useState(0)
    updateBusy = setBusy
    const common = { open, onOpenChange: setOpen }
    const save = async () => {}
    const assignment = {
      ...common,
      isLoading: false,
      isSaving: busy,
      onSave: save,
    }
    let dialog: ReactNode
    switch (name) {
      case "tenant":
        dialog = <SigninTenantDialog {...common} tenants={[]} loading={busy} />
        break
      case "forgot":
        dialog = (
          <ForgotPasswordDialog
            {...common}
            values={DEFAULT_FORGOT_PASSWORD_VALUES}
            errors={{}}
            isSendingCode={false}
            isResetting={busy}
            resendCooldownSeconds={0}
            showSlider={false}
            onValueChange={() => {}}
            onSendCode={() => {}}
            onSubmit={(e) => e.preventDefault()}
            onVerifySuccess={() => {}}
            onVerifyError={() => {}}
          />
        )
        break
      case "password":
        dialog = <ChangePasswordDialog {...common} />
        break
      case "invite":
        dialog = <MembersInviteDialog {...common} />
        break
      case "roles":
        dialog = (
          <UserAssignRolesDialog {...assignment} user={null} roles={[]} />
        )
        break
      case "menus":
        dialog = (
          <RoleAssignMenusDialog
            {...assignment}
            role={null}
            menus={[]}
            assignedIds={[]}
            loadFailed={false}
          />
        )
        break
      case "perms":
        dialog = (
          <RoleAssignPermsDialog
            {...assignment}
            role={null}
            perms={[]}
            assignedIds={[]}
            requiredBy={{}}
            loadFailed={false}
          />
        )
        break
      case "secret":
        dialog = (
          <OAuthClientSecretDialog
            open={open}
            mode="rotate"
            clientSecret="fixture-not-a-secret"
            onClose={() => setOpen(false)}
          />
        )
        break
      case "send":
        dialog = (
          <NotificationsSendDialog
            {...common}
            usersLoading={false}
            templatesLoading={false}
            userOptions={[]}
            templateOptions={[]}
            isBusy={busy}
            onSubmit={save}
          />
        )
        break
      case "template":
        dialog = (
          <NotificationsTemplateDialog
            {...common}
            mode="create"
            item={null}
            isBusy={busy}
            onSubmit={save}
          />
        )
        break
      case "rule":
        dialog = (
          <NotificationsRuleDialog
            {...common}
            mode="create"
            item={null}
            usersLoading={false}
            templatesLoading={false}
            userOptions={[]}
            templateOptions={[]}
            isBusy={busy}
            onSubmit={save}
            onOpenCreateTemplate={() => {}}
          />
        )
        break
      case "picker":
        return (
          <div data-testid="picker">
            <NotificationsUserPicker
              loading={false}
              users={[{ id: "1", label: "Recipient One" }]}
              selectedIds={selected}
              disabled={busy}
              onToggle={(id) => {
                setSelected((current) => (current.includes(id) ? [] : [id]))
                setToggles((count) => count + 1)
              }}
            />
            <output>{toggles}</output>
          </div>
        )
    }
    return (
      <>
        <button data-testid="open-dialog" onClick={() => setOpen(true)}>
          Open probe
        </button>
        {dialog}
      </>
    )
  }
  mount(
    <QueryClientProvider client={queryClient}>
      <I18nProvider locale="en-US" messages={messages}>
        <Probe />
      </I18nProvider>
    </QueryClientProvider>
  )
}

export function mountConfirmationProbe() {
  function Probe() {
    const dialog = useAlertDialog()
    const [count, setCount] = useState(0)
    return (
      <>
        <button
          data-testid="open-confirmation"
          onClick={() =>
            dialog.show({
              title: "Confirmation probe",
              description: "No data changes",
              autoCloseOnConfirm: true,
              onConfirm: async () => {
                setCount((c) => c + 1)
              },
            })
          }
        >
          Confirm probe
        </button>
        <output data-testid="confirmed">{count}</output>
      </>
    )
  }
  mount(
    <AlertDialogProvider>
      <Probe />
    </AlertDialogProvider>
  )
}

export async function runImageProcessingProbe() {
  const canvas = document.createElement("canvas")
  canvas.width = 1000
  canvas.height = 500
  canvas.getContext("2d")!.fillRect(0, 0, 1000, 500)
  const blob = await new Promise<Blob>((resolve) =>
    canvas.toBlob((blob) => resolve(blob!), "image/png")
  )
  const file = new File([blob], "portrait.png", { type: "image/png" })
  const compressed = await compressImageFile(file)
  const png = await compressImageFile(file, {
    maxDimension: 100,
    preferredType: "image/png",
  })
  const image = new window.Image()
  image.src = canvas.toDataURL()
  await image.decode()
  image.width = 500
  image.height = 250
  const cropped = await cropImageToFile(image, {
    x: 0,
    y: 0,
    width: 100,
    height: 100,
  })
  const outputs = []
  for (const output of [compressed, png, cropped]) {
    const bitmap = await createImageBitmap(output)
    outputs.push({
      name: output.name,
      type: output.type,
      width: bitmap.width,
      height: bitmap.height,
    })
    bitmap.close()
  }
  return outputs
}
