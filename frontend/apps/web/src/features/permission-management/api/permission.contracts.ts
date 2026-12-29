import type {
  PermData,
  PermHttpMethod,
  PermStatus,
  PermTreeNodeData,
} from "@/entities/access-control"
import type { PaginateResponse } from "@/shared/api/pagination"

export type { PermData, PermHttpMethod, PermStatus, PermTreeNodeData } from "@/entities/access-control"

export type PermMutateMode = "create" | "update" | "copy"
export interface GetPermParam { id: string }
export interface PagePermParam { keyword?: string; status?: PermStatus; limit?: number; offset?: number }
export interface TreePermParam { keyword?: string; status?: PermStatus }
export interface ChildrenPermParam { parent_id?: string | null; keyword?: string; status?: PermStatus }

export interface CreatePermParam {
  tenant_id?: string | null
  parent_id?: string | null
  code: string
  name: string
  resource?: string
  action?: string
  method?: PermHttpMethod
  description?: string
  status: PermStatus
  sort: number
}

export interface UpdatePermParam extends Partial<Omit<CreatePermParam, "code" | "name">> {
  id: string
  code?: string
  name?: string
}
export type DeletePermParam = { ids: string[] } | { id: string }
export interface PermDeletionImpact {
  permissions: number
  menus: number
  required_menus: number
  roles: number
  removed: number
  confirmation: string
}

export interface PermFormValues {
  tenant_id?: string | null
  parent_id?: string | null
  code: string
  name: string
  resource: string
  action: string
  method: PermHttpMethod | ""
  description: string
  status: PermStatus
  sort: number
}

export type PaginatePerm = PaginateResponse<PermData>
export type PermTreeResponse = { items: PermTreeNodeData[] }
export type PermChildrenResponse = { items: PermData[] }
