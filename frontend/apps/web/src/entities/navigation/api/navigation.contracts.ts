export type MenuStatus = 0 | 1
export type MenuType = 1 | 2 | 3

export interface MenuData {
  id: string
  tenant_id: string | null
  parent_id: string | null
  code: string
  name: string
  description: string | null
  path: string | null
  component: string | null
  redirect: string | null
  icon: string | null
  menu_type: MenuType
  sort: number
  visible: boolean
  keep_alive: boolean
  status: MenuStatus
  created_at: string
  updated_at: string
}

export interface MenuTreeNodeData extends MenuData {
  children: MenuTreeNodeData[]
}
