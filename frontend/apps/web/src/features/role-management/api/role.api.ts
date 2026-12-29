import { post } from "@/shared/api/http/client"
import type { RoleData } from "@/entities/access-control"
import type { RoleMenuAction, AssignRoleMenusParam, AssignRolePermsParam, ChildrenRoleParam, CreateRoleParam, DeleteRoleParam, GetRoleMenusParam, GetRoleParam, GetRolePermsParam, PageRoleParam, PaginateRole, RoleChildrenResponse, RoleTreeResponse, TreeRoleParam, UpdateRoleParam } from "./role.contracts"

const prefix = "/apiv1/base/roles"
export const roleApi = {
  create: (params: CreateRoleParam): Promise<void> => post(`${prefix}/create`, params),
  get: (params: GetRoleParam): Promise<RoleData> => post(`${prefix}/get`, params),
  page: (params: PageRoleParam): Promise<PaginateRole> => post(`${prefix}/page`, params),
  tree: (params: TreeRoleParam): Promise<RoleTreeResponse> => post(`${prefix}/tree`, params),
  children: (params: ChildrenRoleParam): Promise<RoleChildrenResponse> => post(`${prefix}/children`, params),
  update: (params: UpdateRoleParam): Promise<void> => post(`${prefix}/update`, params),
  remove: (ids: string[]): Promise<void> => { const params: DeleteRoleParam = { ids }; return post(`${prefix}/remove`, params) },
  removeCascade: (id: string): Promise<void> => post(`${prefix}/remove_cascade`, { id }),
  getMenus: (params: GetRoleMenusParam): Promise<{ items: string[]; actions?: RoleMenuAction[] | null }> => post(`${prefix}/get_menus`, params),
  assignMenus: (params: AssignRoleMenusParam): Promise<void> => post(`${prefix}/assign_menus`, params),
  getPerms: (params: GetRolePermsParam): Promise<{ items: string[]; required_by?: Record<string, string[]> }> => post(`${prefix}/get_perms`, params),
  assignPerms: (params: AssignRolePermsParam): Promise<void> => post(`${prefix}/assign_perms`, params),
}
