import { post } from "@/shared/api/http/client"

import type { PermTreeNodeData } from "./access-control.contracts"

export const accessControlApi = {
  listAssignablePermissions: (): Promise<{
    items: PermTreeNodeData[]
  }> => post("/apiv1/base/perms/tree", {}),
}
