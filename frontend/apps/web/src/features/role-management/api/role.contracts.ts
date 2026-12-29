import type {
  RoleData,
  RoleStatus,
  RoleTreeNodeData,
} from "@/entities/access-control"
import type { PaginateResponse } from "@/shared/api/pagination"

export type { RoleData, RoleStatus, RoleTreeNodeData } from "@/entities/access-control"

export type RoleMutateMode = "create" | "update"
export interface GetRoleParam { id: string }
export interface PageRoleParam { keyword?: string; status?: RoleStatus; limit?: number; offset?: number }
export interface TreeRoleParam { keyword?: string; status?: RoleStatus; is_builtin?: boolean }
export interface ChildrenRoleParam { parent_id?: string | null; keyword?: string; status?: RoleStatus; is_builtin?: boolean }

export interface CreateRoleParam {
  tenant_id?: string | null
  parent_id?: string | null
  code: string
  name: string
  description?: string
  status: RoleStatus
  is_builtin: boolean
  sort: number
}

export interface UpdateRoleParam extends Partial<Omit<CreateRoleParam, "code" | "name">> {
  id: string
  code?: string
  name?: string
}
export interface DeleteRoleParam { ids: string[] }
export interface GetRoleMenusParam { role_id: string }
export interface MenuActionChoice {
  perm_id: string
  required: boolean
  assigned: boolean
  checked: boolean
}
export interface RoleMenuAction extends Omit<MenuActionChoice, "checked"> {
  menu_id: string
  name: string
  code: string
}
export interface AssignRoleMenusParam {
  role_id: string
  menu_ids: string[]
  actions?: MenuActionChoice[]
}
export interface GetRolePermsParam { role_id: string }
export interface AssignRolePermsParam { role_id: string; perm_ids: string[] }

export interface RoleFormValues {
  tenant_id?: string | null
  parent_id?: string | null
  code: string
  name: string
  description: string
  status: RoleStatus
  is_builtin: boolean
  sort: number
}

export type PaginateRole = PaginateResponse<RoleData>
export type RoleTreeResponse = { items: RoleTreeNodeData[] }
export type RoleChildrenResponse = { items: RoleData[] }
