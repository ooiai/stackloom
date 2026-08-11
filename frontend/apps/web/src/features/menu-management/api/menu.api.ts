import { post } from "@/shared/api/http/client"
import type { MenuData } from "@/entities/navigation"
import type { ChildrenMenuParam, CreateMenuParam, DeleteMenuParam, GetMenuParam, MenuChildrenResponse, MenuTreeResponse, PageMenuParam, PaginateMenu, TreeMenuParam, UpdateMenuParam } from "./menu.contracts"

const prefix = "/apiv1/base/menus"
export const menuApi = {
  create: (params: CreateMenuParam): Promise<void> => post(`${prefix}/create`, params),
  get: (params: GetMenuParam): Promise<MenuData> => post(`${prefix}/get`, params),
  page: (params: PageMenuParam): Promise<PaginateMenu> => post(`${prefix}/page`, params),
  tree: (params: TreeMenuParam): Promise<MenuTreeResponse> => post(`${prefix}/tree`, params),
  children: (params: ChildrenMenuParam): Promise<MenuChildrenResponse> => post(`${prefix}/children`, params),
  update: (params: UpdateMenuParam): Promise<void> => post(`${prefix}/update`, params),
  remove: (ids: string[]): Promise<void> => { const params: DeleteMenuParam = { ids }; return post(`${prefix}/remove`, params) },
  removeCascade: (id: string): Promise<void> => post(`${prefix}/remove_cascade`, { id }),
}
