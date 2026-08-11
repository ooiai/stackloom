export type RoleStatus = 0 | 1
export type PermStatus = 0 | 1
export type PermHttpMethod =
  | "GET"
  | "POST"
  | "PUT"
  | "PATCH"
  | "DELETE"
  | "HEAD"
  | "OPTIONS"

export interface RoleData {
  id: string
  tenant_id: string | null
  parent_id: string | null
  code: string
  name: string
  description: string | null
  status: RoleStatus
  is_builtin: boolean
  sort: number
  created_at: string
  updated_at: string
}

export interface RoleTreeNodeData extends RoleData {
  children: RoleTreeNodeData[]
}

export interface PermData {
  id: string
  tenant_id: string | null
  parent_id: string | null
  code: string
  name: string
  resource: string | null
  action: string | null
  method: PermHttpMethod | null
  description: string | null
  status: PermStatus
  sort: number
  created_at: string
  updated_at: string
}

export interface PermTreeNodeData extends PermData {
  children: PermTreeNodeData[]
}
