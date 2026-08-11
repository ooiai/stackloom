import { post } from "@/shared/api/http/client"
import type { MenuTreeNodeData } from "./navigation.contracts"

const prefix = "/apiv1/shared/common"
export const navigationApi = {
  listCurrentMenus: async (code?: string): Promise<MenuTreeNodeData[]> => {
    const response = await post<{ items: MenuTreeNodeData[] }>(`${prefix}/tree_by_code`, {
      code: code || "BACKEND",
      status: 1,
    })
    return response.items
  },
  listAssignableMenus: (): Promise<{ items: MenuTreeNodeData[] }> =>
    post("/apiv1/base/menus/tree", {}),
}
