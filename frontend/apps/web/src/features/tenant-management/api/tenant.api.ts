import { post } from "@/shared/api/http/client"
import { getDirectoryTenant, pageDirectoryTenants, type TenantData } from "@/entities/tenant"
import type {
  ChildrenTenantParam, CreateTenantParam, DeleteTenantParam, GetTenantParam,
  PageTenantParam, PaginateTenant, TenantAncestorsParam, TenantAncestorsResponse,
  TenantChildrenResponse, TenantTreeResponse, TreeTenantParam, UpdateTenantParam,
} from "./tenant.contracts"

const prefix = "/apiv1/base/tenants"
export const tenantApi = {
  create: (params: CreateTenantParam): Promise<void> => post(`${prefix}/create`, params),
  get: (params: GetTenantParam): Promise<TenantData> => getDirectoryTenant(params),
  page: (params: PageTenantParam): Promise<PaginateTenant> => pageDirectoryTenants(params),
  tree: (params: TreeTenantParam): Promise<TenantTreeResponse> => post(`${prefix}/tree`, params),
  children: (params: ChildrenTenantParam): Promise<TenantChildrenResponse> => post(`${prefix}/children`, params),
  ancestors: (params: TenantAncestorsParam): Promise<TenantAncestorsResponse> => post(`${prefix}/ancestors`, params),
  update: (params: UpdateTenantParam): Promise<void> => post(`${prefix}/update`, params),
  remove: (ids: string[]): Promise<void> => {
    const params: DeleteTenantParam = { ids }
    return post(`${prefix}/remove`, params)
  },
  removeCascade: (id: string): Promise<void> => post(`${prefix}/remove_cascade`, { id }),
}
