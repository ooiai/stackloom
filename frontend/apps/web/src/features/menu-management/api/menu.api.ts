import { post } from "@/shared/api/http/client"
import type { MenuData } from "@/entities/navigation"
import type { ChildrenMenuParam, CreateMenuParam, DeleteMenuParam, MenuDeletionImpact, GetMenuParam, MenuPermissionCatalog, MenuPermissionImpact, MenuPermissionSelection, MenuChildrenResponse, MenuTreeResponse, PageMenuParam, PaginateMenu, TreeMenuParam, UpdateMenuParam } from "./menu.contracts"

const prefix = "/apiv1/base/menus"
const removalPath = (target: DeleteMenuParam) =>
  "id" in target ? `${prefix}/remove_cascade` : `${prefix}/remove`

export const menuApi = {
  permissions: (id: string): Promise<MenuPermissionCatalog> => post(`${prefix}/get_perms`, { id }),
  previewPermissions: (id: string, expected: MenuPermissionSelection, selection: MenuPermissionSelection): Promise<MenuPermissionImpact> =>
    post(`${prefix}/save_perms`, { id, expected, selection, preview: true }),
  savePermissions: (id: string, expected: MenuPermissionSelection, selection: MenuPermissionSelection, confirmation: string): Promise<void> =>
    post(`${prefix}/save_perms`, { id, expected, selection, confirmation }),
  create: (params: CreateMenuParam): Promise<void> => post(`${prefix}/create`, params),
  get: (params: GetMenuParam): Promise<MenuData> => post(`${prefix}/get`, params),
  page: (params: PageMenuParam): Promise<PaginateMenu> => post(`${prefix}/page`, params),
  tree: (params: TreeMenuParam): Promise<MenuTreeResponse> => post(`${prefix}/tree`, params),
  children: (params: ChildrenMenuParam): Promise<MenuChildrenResponse> => post(`${prefix}/children`, params),
  update: (params: UpdateMenuParam): Promise<void> => post(`${prefix}/update`, params),
  previewRemoval: (target: DeleteMenuParam): Promise<MenuDeletionImpact> =>
    post(removalPath(target), { preview: target }),
  remove: (target: DeleteMenuParam, confirmation: string): Promise<void> =>
    post(removalPath(target), { ...target, confirmation }),
}
