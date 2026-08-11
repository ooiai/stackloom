import { post } from "@/shared/api/http/client"
import type { PermData } from "@/entities/access-control"
import type { ChildrenPermParam, CreatePermParam, DeletePermParam, GetPermParam, PagePermParam, PaginatePerm, PermChildrenResponse, PermTreeResponse, TreePermParam, UpdatePermParam } from "./permission.contracts"

const prefix = "/apiv1/base/perms"
export const permApi = {
  create: (params: CreatePermParam): Promise<void> => post(`${prefix}/create`, params),
  get: (params: GetPermParam): Promise<PermData> => post(`${prefix}/get`, params),
  page: (params: PagePermParam): Promise<PaginatePerm> => post(`${prefix}/page`, params),
  tree: (params: TreePermParam): Promise<PermTreeResponse> => post(`${prefix}/tree`, params),
  children: (params: ChildrenPermParam): Promise<PermChildrenResponse> => post(`${prefix}/children`, params),
  update: (params: UpdatePermParam): Promise<void> => post(`${prefix}/update`, params),
  remove: (ids: string[]): Promise<void> => { const params: DeletePermParam = { ids }; return post(`${prefix}/remove`, params) },
  removeCascade: (id: string): Promise<void> => post(`${prefix}/remove_cascade`, { id }),
}
