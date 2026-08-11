import { post } from "@/shared/api/http/client"
import type { ChildrenDictParam, CreateDictParam, DeleteDictParam, DictChildrenResponse, DictData, DictTreeResponse, GetDictParam, PageDictParam, PaginateDict, TreeDictParam, UpdateDictParam } from "./dictionary.contracts"

const prefix = "/apiv1/base/dicts"
export const dictApi = {
  create: (params: CreateDictParam): Promise<void> => post(`${prefix}/create`, params),
  get: (params: GetDictParam): Promise<DictData> => post(`${prefix}/get`, params),
  page: (params: PageDictParam): Promise<PaginateDict> => post(`${prefix}/page`, params),
  tree: (params: TreeDictParam): Promise<DictTreeResponse> => post(`${prefix}/tree`, params),
  children: (params: ChildrenDictParam): Promise<DictChildrenResponse> => post(`${prefix}/children`, params),
  update: (params: UpdateDictParam): Promise<void> => post(`${prefix}/update`, params),
  remove: (ids: string[]): Promise<void> => { const params: DeleteDictParam = { ids }; return post(`${prefix}/remove`, params) },
  removeCascade: (id: string): Promise<void> => post(`${prefix}/remove_cascade`, { id }),
}
