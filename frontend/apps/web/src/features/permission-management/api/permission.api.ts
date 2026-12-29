import { post } from "@/shared/api/http/client"
import type { PermData } from "@/entities/access-control"
import type { ChildrenPermParam, CreatePermParam, DeletePermParam, PermDeletionImpact, GetPermParam, PagePermParam, PaginatePerm, PermChildrenResponse, PermTreeResponse, TreePermParam, UpdatePermParam } from "./permission.contracts"

const prefix = "/apiv1/base/perms"
const removalPath = (target: DeletePermParam) =>
  "id" in target ? `${prefix}/remove_cascade` : `${prefix}/remove`

export const permApi = {
  create: (params: CreatePermParam): Promise<void> => post(`${prefix}/create`, params),
  get: (params: GetPermParam): Promise<PermData> => post(`${prefix}/get`, params),
  page: (params: PagePermParam): Promise<PaginatePerm> => post(`${prefix}/page`, params),
  tree: (params: TreePermParam): Promise<PermTreeResponse> => post(`${prefix}/tree`, params),
  children: (params: ChildrenPermParam): Promise<PermChildrenResponse> => post(`${prefix}/children`, params),
  update: (params: UpdatePermParam): Promise<void> => post(`${prefix}/update`, params),
  previewRemoval: (target: DeletePermParam): Promise<PermDeletionImpact> =>
    post(removalPath(target), { preview: target }),
  remove: (target: DeletePermParam, confirmation: string): Promise<void> =>
    post(removalPath(target), { ...target, confirmation }),
}
