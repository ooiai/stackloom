import type { SearchCodec } from "@/shared/routing/search-codec"
import {
  parseNotificationsPanel,
  type NotificationsPanel,
} from "../lib/notification.helpers"

export const notificationsSearch: SearchCodec<NotificationsPanel> = {
  keys: ["panel"],
  read: (params) => parseNotificationsPanel(params.get("panel")),
  write: (panel, params) => {
    if (panel !== "dispatches") params.set("panel", panel)
  },
}
