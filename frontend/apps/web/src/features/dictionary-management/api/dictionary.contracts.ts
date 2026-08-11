import type { PaginateResponse } from "@/shared/api/pagination"

export type DictStatus = 0 | 1
export type DictValueType = "string" | "number" | "boolean" | "json"
export type DictMutateMode = "create" | "update"

export interface DictData {
  id: string
  tenant_id: string | null
  parent_id: string | null
  dict_type: string
  dict_key: string
  dict_value: string
  label: string
  value_type: DictValueType
  description: string | null
  sort: number
  status: DictStatus
  is_builtin: boolean
  is_leaf: boolean
  ext: string
  created_at: string
  updated_at: string
}

export interface DictTreeNodeData extends DictData { children: DictTreeNodeData[] }
export interface GetDictParam { id: string }
export interface PageDictParam { keyword?: string; status?: DictStatus; limit?: number; offset?: number }
export interface TreeDictParam { keyword?: string; status?: DictStatus }
export interface ChildrenDictParam { parent_id?: string | null; keyword?: string; status?: DictStatus }

export interface CreateDictParam {
  tenant_id?: string | null
  parent_id?: string | null
  dict_type: string
  dict_key: string
  dict_value: string
  label: string
  value_type: DictValueType
  description?: string
  sort: number
  status: DictStatus
  is_builtin: boolean
  ext: string
}

export interface UpdateDictParam {
  id: string
  tenant_id?: string | null
  dict_type?: string
  dict_key?: string
  dict_value?: string
  label?: string
  value_type?: DictValueType
  description?: string
  sort?: number
  status?: DictStatus
  is_builtin?: boolean
  ext?: string
}

export interface DeleteDictParam { ids: string[] }
export interface DictFormValues {
  dict_type: string
  dict_key: string
  dict_value: string
  label: string
  value_type: DictValueType
  description: string
  sort: number
  status: DictStatus
  is_builtin: boolean
  ext: string
  parent_id?: string | null
}

export type PaginateDict = PaginateResponse<DictData>
export type DictTreeResponse = { items: DictTreeNodeData[] }
export type DictChildrenResponse = { items: DictData[] }
