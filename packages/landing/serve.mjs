#!/usr/bin/env node
// Serves a built site the way GitHub Pages does, so redirects and demo links can
// be tried before a deploy: node packages/landing/serve.mjs [port]
import { existsSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import path from 'node:path'
import { basePath, output as site } from './build.mjs'

const port = process.argv[2] ?? '4810'
const types = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml',
}
const isFile = (file) => existsSync(file) && statSync(file).isFile()

createServer((request, response) => {
  const { pathname, search } = new URL(request.url, 'http://localhost')
  const send = (status, file) => {
    response.writeHead(status, {
      'Content-Type': types[path.extname(file)] ?? 'application/octet-stream',
      'Cache-Control': 'no-store',
    })
    response.end(readFileSync(file))
  }
  if (!pathname.startsWith(basePath)) {
    response.writeHead(pathname === '/' ? 302 : 404, { Location: basePath })
    response.end()
    return
  }
  // `join` resolves `..`, and the check keeps the result inside the site.
  const file = path.join(
    site,
    decodeURIComponent(pathname.slice(basePath.length)),
  )
  const inside = `${file}${path.sep}`.startsWith(site + path.sep)
  if (inside && isFile(file)) return send(200, file)
  if (inside && !pathname.endsWith('/') && isFile(`${file}.html`))
    return send(200, `${file}.html`)
  if (inside && isFile(path.join(file, 'index.html'))) {
    if (pathname.endsWith('/')) return send(200, path.join(file, 'index.html'))
    response.writeHead(301, { Location: `${pathname}/${search}` })
    response.end()
    return
  }
  send(404, path.join(site, '404.html'))
}).listen(Number(port), '127.0.0.1', () => {
  console.log(`http://localhost:${port}${basePath}`)
})
