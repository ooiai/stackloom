import assert from "node:assert/strict"
import test from "node:test"

import {
  formatDate,
  formatDateTime,
  formatDateTimeAt,
  formatForDisplay,
  formatTime,
  formatUtcToCn,
  isAfter,
  msToSeconds,
} from "@ooiai/stackloom-toolkit/date"

test("preserves literal date and time formatting", () => {
  const localDateTime = "2024-01-02 03:04:05"
  const utcDateTime = "2024-01-02T03:04:05Z"

  assert.equal(formatTime({ date: localDateTime, dateFormat: "YYYY/MM/DD" }), "2024/01/02")
  assert.equal(formatDate(localDateTime, "YYYY-MM-DD"), "2024-01-02")
  assert.equal(formatDateTime(localDateTime), "2024-01-02 03:04:05")
  assert.equal(formatDateTimeAt(utcDateTime), "2024-01-02 11:04:05")
  assert.equal(formatUtcToCn(utcDateTime), "2024-01-02 11:04:05")
  assert.equal(msToSeconds(1234), "1.23")
  assert.equal(isAfter("2024-01-03", "2024-01-02"), true)
  assert.equal(formatForDisplay("not-a-date"), "")
})
