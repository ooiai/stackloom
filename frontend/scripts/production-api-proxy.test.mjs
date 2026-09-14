import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { createServer } from "node:http"
import { once } from "node:events"
import { gzipSync } from "node:zlib"
import { test } from "node:test"
import { Readable } from "node:stream"

for (const app of ["web", "h5"]) {
  test(`${app} production proxy preserves decoded bodies and HEAD metadata`, async (t) => {
    const payload = Buffer.from(
      JSON.stringify({ enabled: false, provider: "captcha_slider" }),
    )
    const compressed = gzipSync(payload)
    const binary = Buffer.from([0, 255, 120, 156, 1, 2, 3])
    let streamResponse
    const upstream = createServer((request, response) => {
      if (request.url.endsWith("/stream")) {
        streamResponse = response
        response.setHeader("content-type", "text/event-stream")
        response.write("data: ready\n\n")
        return
      }
      const isBinary = request.url.endsWith("/binary")
      const body = isBinary ? binary : compressed
      response.setHeader(
        "content-type",
        isBinary ? "application/octet-stream" : "application/json",
      )
      if (!isBinary) response.setHeader("content-encoding", "gzip")
      response.setHeader("content-length", body.length)
      response.end(request.method === "HEAD" ? undefined : body)
    })
    upstream.listen(0, "127.0.0.1")
    await once(upstream, "listening")
    t.after(() => {
      upstream.closeAllConnections()
      upstream.close()
    })

    // Exercise the app-owned function without starting its SSR application.
    const source = await readFile(
      new URL(`../apps/${app}/scripts/start-server.mjs`, import.meta.url),
      "utf8",
    )
    const start = source.indexOf("async function readBody(")
    const end = source.indexOf("const server = createServer(")
    assert.ok(start >= 0 && end > start)
    const proxy = new Function(
      "apiProxyTarget",
      "fetch",
      "Readable",
      `${source.slice(start, end)}; return proxyApiRequest`,
    )(`http://127.0.0.1:${upstream.address().port}`, fetch, Readable)
    const server = createServer(async (request, response) => {
      try {
        if (!(await proxy(request, response))) {
          response.statusCode = 404
          response.end()
        }
      } catch {
        response.statusCode = 500
        response.end()
      }
    })
    server.listen(0, "127.0.0.1")
    await once(server, "listening")
    t.after(() => {
      server.closeAllConnections()
      server.close()
    })
    const origin = `http://127.0.0.1:${server.address().port}`

    const decoded = await fetch(`${origin}/apiv1/config`)
    assert.equal(decoded.status, 200)
    assert.equal(decoded.headers.get("content-encoding"), null)
    assert.deepEqual(Buffer.from(await decoded.arrayBuffer()), payload)

    const opaque = await fetch(`${origin}/apiv1/binary`)
    assert.equal(opaque.headers.get("content-type"), "application/octet-stream")
    assert.equal(opaque.headers.get("content-length"), String(binary.length))
    assert.deepEqual(Buffer.from(await opaque.arrayBuffer()), binary)

    const head = await fetch(`${origin}/apiv1/config`, { method: "HEAD" })
    assert.equal(head.headers.get("content-encoding"), "gzip")
    assert.equal(head.headers.get("content-length"), String(compressed.length))
    assert.equal((await head.arrayBuffer()).byteLength, 0)

    const stream = await fetch(`${origin}/apiv1/stream`, {
      signal: AbortSignal.timeout(2000),
    })
    const reader = stream.body.getReader()
    const chunk = await reader.read()
    assert.equal(new TextDecoder().decode(chunk.value), "data: ready\n\n")
    const disconnected = once(streamResponse, "close", {
      signal: AbortSignal.timeout(2000),
    })
    await reader.cancel()
    await disconnected
  })
}
