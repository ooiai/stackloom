import type {
  MenuData,
  MenuStatus,
  MenuTreeNodeData,
  MenuType,
} from "@/entities/navigation"
import type { PaginateResponse } from "@/shared/api/pagination"

export type { MenuData, MenuStatus, MenuTreeNodeData, MenuType } from "@/entities/navigation"

export type MenuMutateMode = "create" | "update" | "copy"
export interface GetMenuParam { id: string }
export interface PageMenuParam { keyword?: string; status?: MenuStatus; limit?: number; offset?: number }
export interface TreeMenuParam { keyword?: string; status?: MenuStatus }
export interface ChildrenMenuParam { parent_id?: string | null; keyword?: string; status?: MenuStatus }

export interface CreateMenuParam {
  tenant_id?: string | null
  parent_id?: string | null
  code: string
  name: string
  description?: string | null
  path?: string
  component?: string
  redirect?: string
  icon?: string
  menu_type: MenuType
  sort: number
  visible: boolean
  keep_alive: boolean
  status: MenuStatus
}

export interface UpdateMenuParam extends Partial<Omit<CreateMenuParam, "code" | "name">> {
  id: string
  code?: string
  name?: string
}
export type DeleteMenuParam = { ids: string[] } | { id: string }
export interface MenuDeletionImpact {
  menus: number
  roles: number
  removed: number
  confirmation: string
}

export interface MenuFormValues {
  tenant_id?: string | null
  parent_id?: string | null
  code: string
  name: string
  description: string
  path: string
  component: string
  redirect: string
  icon: string
  menu_type: MenuType
  sort: number
  visible: boolean
  keep_alive: boolean
  status: MenuStatus
}

export type PaginateMenu = PaginateResponse<MenuData>
export type MenuTreeResponse = { items: MenuTreeNodeData[] }
export type MenuChildrenResponse = { items: MenuData[] }

export interface MenuAction {
  id: string
  directory_id: string
  group: string
  code: string
  name: string
  method: string
  action: string
  is_required: boolean | null
}

export interface MenuPermissionCatalog {
  directory_id: string | null
  actions: MenuAction[]
}

export interface MenuPermissionImpact {
  roles: number
  added: number
  removed: number
  confirmation: string
}

export interface MenuPermissionSelection {
  directory_id: string | null
  items: MenuLink[]
}

export interface MenuLink {
  perm_id: string
  is_required: boolean
}
