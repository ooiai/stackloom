import { createSessionStore } from "@ooiai/stackloom-auth/session-store"
import { WEB_AUTH_PROFILE } from "@/shared/config/constants"

export const webSession = createSessionStore(WEB_AUTH_PROFILE)
