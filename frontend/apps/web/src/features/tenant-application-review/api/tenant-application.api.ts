import { post } from "@/shared/api/http/client"
import type { ApproveTenantApplyParam, BanTenantApplyParam, PageTenantApplyParam, PaginateTenantApply, RejectTenantApplyParam } from "./tenant-application.contracts"

const prefix = "/apiv1/base/applies"
export const tenantApplyApi = {
  page: (params: PageTenantApplyParam): Promise<PaginateTenantApply> => post(`${prefix}/page`, params),
  approve: (params: ApproveTenantApplyParam): Promise<void> => post(`${prefix}/approve`, params),
  reject: (params: RejectTenantApplyParam): Promise<void> => post(`${prefix}/reject`, params),
  ban: (params: BanTenantApplyParam): Promise<void> => post(`${prefix}/ban`, params),
}
