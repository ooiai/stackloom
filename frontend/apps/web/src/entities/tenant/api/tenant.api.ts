import { post, type HttpRequestConfig } from "@/shared/api/http/client"
import type { PaginateResponse } from "@/shared/api/pagination"
import type { MyTenantData, TenantData, TenantInvitation, TenantStatus } from "./tenant.contracts"

export function getDirectoryTenant(params: { id: string }, options?: HttpRequestConfig): Promise<TenantData> {
  return post("/apiv1/base/tenants/get", params, options)
}

export function pageDirectoryTenants(
  params: { keyword?: string; status?: TenantStatus; limit?: number; offset?: number },
  options?: HttpRequestConfig
): Promise<PaginateResponse<TenantData>> {
  return post("/apiv1/base/tenants/page", params, options)
}

export const currentTenantApi = {
  listMine: (): Promise<MyTenantData[]> => post("/apiv1/shared/common/my_tenants", {}),
  validateInvitation: (inviteCode: string): Promise<TenantInvitation> =>
    post("/apiv1/web/join/validate", { invite_code: inviteCode }),
}
