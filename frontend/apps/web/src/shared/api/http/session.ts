import { createSessionStore } from "@ooiai/stackloom-auth/session-store"
import { STACKLOOM_WEB_AUTH_PROFILE } from "@ooiai/stackloom-auth/client-profile"

export const webSession = createSessionStore(STACKLOOM_WEB_AUTH_PROFILE)
