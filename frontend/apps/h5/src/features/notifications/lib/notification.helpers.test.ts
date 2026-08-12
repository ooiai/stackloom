import assert from "node:assert/strict"
import { describe, it } from "node:test"

interface UserNotificationData {
  id: string
  dispatch_id: string
  title: string
  body: string
  action_url: string | null
  read_at: string | null
  archived_at: string | null
  created_at: string
}

const unreadItem: UserNotificationData = {
  id: "notification-a",
  dispatch_id: "dispatch-a",
  title: "Maintenance",
  body: "The service restarts at 20:00.",
  action_url: "/account",
  read_at: null,
  archived_at: null,
  created_at: "2026-08-11T20:00:00Z",
}

describe("H5 notification view mapping", () => {
  it("derives unread state without changing the backend-facing identifiers", async () => {
    const { toNotificationViewModel } = await import(
      "./notification.helpers.ts"
    )

    assert.deepEqual(toNotificationViewModel(unreadItem), {
      id: "notification-a",
      title: "Maintenance",
      body: "The service restarts at 20:00.",
      actionUrl: "/account",
      createdAt: "2026-08-11T20:00:00Z",
      isUnread: true,
    })
    assert.equal(
      toNotificationViewModel({
        ...unreadItem,
        read_at: "2026-08-11T20:10:00Z",
      }).isUnread,
      false,
    )
  })

  it("bounds the current page from the literal backend total", async () => {
    const { getNotificationPageMeta } = await import(
      "./notification.helpers.ts"
    )

    assert.deepEqual(
      getNotificationPageMeta({ page: 4, pageSize: 10, total: 21 }),
      {
        page: 3,
        totalPages: 3,
        hasPreviousPage: true,
        hasNextPage: false,
      },
    )
    assert.deepEqual(
      getNotificationPageMeta({ page: 7, pageSize: 10, total: 0 }),
      {
        page: 1,
        totalPages: 1,
        hasPreviousPage: false,
        hasNextPage: false,
      },
    )
  })

  it("clamps a later page only after a shrinking response total arrives", async () => {
    const helpers = (await import("./notification.helpers.ts")) as Record<
      string,
      unknown
    >
    const getPageAfterNotificationResponse =
      helpers.getPageAfterNotificationResponse

    assert.equal(typeof getPageAfterNotificationResponse, "function")
    if (typeof getPageAfterNotificationResponse !== "function") return

    assert.equal(
      getPageAfterNotificationResponse({
        page: 2,
        pageSize: 10,
        responseTotal: undefined,
      }),
      2,
    )
    assert.equal(
      getPageAfterNotificationResponse({
        page: 2,
        pageSize: 10,
        responseTotal: 10,
      }),
      1,
    )
  })
})
