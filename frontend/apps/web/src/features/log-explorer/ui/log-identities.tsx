import { useQuery } from "@tanstack/react-query"
import { useDirectoryUser, usePermissionAccess } from "@/entities/account"
import { getDirectoryTenant } from "@/entities/tenant"
import { formatLogValue } from "../lib/log.helpers"

function LogIdentity({ id, label }: { id: string | null; label?: string }) {
  return label ? (
    <>
      <div>{label}</div>
      <code className="text-xs text-muted-foreground">{id}</code>
    </>
  ) : (
    formatLogValue(id)
  )
}

export function LogOperator({ id }: { id: string | null }) {
  const { label } = useDirectoryUser(id)
  return <LogIdentity id={id} label={label} />
}

export function LogTenant({ id }: { id: string | null }) {
  const { user, hasPerm } = usePermissionAccess()
  const current = user?.tenant_id === id ? user.tenant_name : null
  const allowed = hasPerm("BACKEND::TENANT::GET")
  const query = useQuery({
    queryKey: ["base", "tenants", "label", user?.tenant_id, user?.id, id],
    queryFn: ({ signal }) =>
      getDirectoryTenant({ id: id! }, { signal, skipErrorHandler: true }),
    enabled: !!id && !current && allowed,
    retry: false,
    staleTime: 60_000,
  })
  return (
    <LogIdentity
      id={id}
      label={
        current || (allowed && query.isSuccess ? query.data.name : undefined)
      }
    />
  )
}
