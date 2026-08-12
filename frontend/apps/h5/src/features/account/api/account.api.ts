import { h5Http } from "@/entities/session"

import type { UserProfileData } from "./account.contracts"

export const h5AccountApi = {
  getProfile: (): Promise<UserProfileData> =>
    h5Http.post("/apiv1/shared/profile/get", {}),
}
