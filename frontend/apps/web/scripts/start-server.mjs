import { createReadStream } from "node:fs"
import { access, stat } from "node:fs/promises"
import { createServer } from "node:http"
import { Readable } from "node:stream"
import path from "node:path"
import { fileURLToPath } from "node:url"

import startHandler from "../dist/server/server.js"

const root = path.dirname(fileURLToPath(import.meta.url))
const clientRoot = path.resolve(root, "../dist/client")
const port = Number(process.env.PORT || 8606)
const host = process.env.HOSTNAME || "0.0.0.0"
const apiProxyTarget = process.env.STACKLOOM_START_API_PROXY

const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
}

async function serveAsset(request, response) {
  const pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname)
  const candidate = path.resolve(clientRoot, `.${pathname}`)

  if (!candidate.startsWith(`${clientRoot}${path.sep}`)) {
    return false
  }

  try {
    await access(candidate)
    const file = await stat(candidate)
    if (!file.isFile()) return false
  } catch {
    return false
  }

  response.statusCode = 200
  response.setHeader(
    "Content-Type",
    contentTypes[path.extname(candidate)] || "application/octet-stream"
  )
  if (request.method === "HEAD") {
    response.end()
  } else {
    createReadStream(candidate).pipe(response)
  }
  return true
}

async function readBody(request) {
  if (request.method === "GET" || request.method === "HEAD") return undefined

  const chunks = []
  for await (const chunk of request) chunks.push(chunk)
  return Buffer.concat(chunks)
}

async function proxyApiRequest(request, response) {
  if (!apiProxyTarget || !request.url?.startsWith("/apiv1/")) return false

  const headers = new Headers(request.headers)
  headers.delete("host")
  headers.delete("connection")
  const target = new URL(request.url, apiProxyTarget)
  const upstream = await fetch(target, {
    method: request.method,
    headers,
    body: await readBody(request),
  })

  response.statusCode = upstream.status
  const responseHeaders = new Headers(upstream.headers)
  // fetch decodes the body but retains the upstream compression metadata.
  if (request.method !== "HEAD" && responseHeaders.has("content-encoding")) {
    responseHeaders.delete("content-encoding")
    responseHeaders.delete("content-length")
  }
  responseHeaders.forEach((value, key) => response.setHeader(key, value))
  if (request.method === "HEAD") {
    response.end()
  } else if (upstream.headers.get("content-type")?.startsWith("text/event-stream") && upstream.body) {
    const stream = Readable.fromWeb(upstream.body)
    response.flushHeaders()
    stream.on("error", () => response.destroy())
    response.on("close", () => stream.destroy())
    stream.pipe(response)
  } else {
    response.end(Buffer.from(await upstream.arrayBuffer()))
  }
  return true
}

const server = createServer(async (request, response) => {
  try {
    if (await proxyApiRequest(request, response)) return
    if (await serveAsset(request, response)) return

    const headers = new Headers(request.headers)
    const body = await readBody(request)
    const url = `http://${headers.get("host") || "localhost"}${request.url || "/"}`
    const fetchRequest = new Request(url, {
      method: request.method,
      headers,
      body,
      duplex: "half",
    })
    const fetchResponse = await startHandler.fetch(fetchRequest)

    response.statusCode = fetchResponse.status
    fetchResponse.headers.forEach((value, key) => response.setHeader(key, value))
    if (request.method === "HEAD") {
      response.end()
      return
    }
    response.end(Buffer.from(await fetchResponse.arrayBuffer()))
  } catch (error) {
    console.error(error)
    response.statusCode = 500
    response.setHeader("Content-Type", "text/plain; charset=utf-8")
    response.end("Internal Server Error")
  }
})

server.listen(port, host, () => {
  console.log(`StackLoom Start server listening on http://${host}:${port}`)
})
