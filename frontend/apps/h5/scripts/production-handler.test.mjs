import assert from "node:assert/strict"
import { describe, it } from "node:test"

import startHandler from "../dist/server/server.js"

async function renderNotFound(cookie) {
  const headers = new Headers()
  if (cookie) headers.set("Cookie", cookie)

  const response = await startHandler.fetch(
    new Request("http://127.0.0.1:8607/task-7-missing-route", { headers }),
  )
  return { response, body: await response.text() }
}

describe("H5 production handler locale and root boundaries", () => {
  it("renders the default locale before hydration without a secondary i18n error", async () => {
    const { response, body } = await renderNotFound()

    assert.equal(response.status, 404)
    assert.match(body, /<html lang="zh-CN">/)
    assert.match(body, /页面不存在/)
    assert.doesNotMatch(body, /useI18n must be used within an I18nProvider/)
  })

  it("renders an explicit Chinese locale from the request Cookie", async () => {
    const { response, body } = await renderNotFound("NEXT_LOCALE=zh-CN")

    assert.equal(response.status, 404)
    assert.match(body, /<html lang="zh-CN">/)
    assert.match(body, /页面不存在/)
  })

  it("renders English messages and html lang from the request Cookie", async () => {
    const { response, body } = await renderNotFound("NEXT_LOCALE=en-US")

    assert.equal(response.status, 404)
    assert.match(body, /<html lang="en-US">/)
    assert.match(body, /Page not found/)
    assert.doesNotMatch(body, /页面不存在/)
  })
})
