import { post } from "@/shared/api/http/client"
import type { MyTenantData, TenantInvitation } from "./tenant.contracts"

export const currentTenantApi = {
  listMine: (): Promise<MyTenantData[]> => post("/apiv1/shared/common/my_tenants", {}),
  validateInvitation: (inviteCode: string): Promise<TenantInvitation> =>
    post("/apiv1/web/join/validate", { invite_code: inviteCode }),
}
