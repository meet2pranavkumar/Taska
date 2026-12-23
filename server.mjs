import { createServer } from 'node:http'
import { readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
const dir = fileURLToPath(new URL('./dist/', import.meta.url))
if (!existsSync(join(dir, 'index.html'))) throw new Error('Run the build before starting Taska.')
const types = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript',
  css: 'text/css',
  svg: 'image/svg+xml',
  png: 'image/png',
  webmanifest: 'application/manifest+json',
  woff2: 'font/woff2',
}
const port = Number(process.env.TASKA_PORT || 4173)
createServer((req, res) => {
  const end = (n, body = '') => {
    res.writeHead(n)
    res.end(body)
  }
  if (!['127.0.0.1:' + port, 'localhost:' + port].includes(req.headers.host)) return end(403)
  if (!['GET', 'HEAD'].includes(req.method)) return end(405)
  const name = req.url.split('?')[0]
  const path = name === '/' ? 'index.html' : name.slice(1)
  const type = types[path.split('.').pop()]
  if (!type || !/^([a-zA-Z0-9_-]+\/)*[\w.-]+$/.test(path)) return end(404)
  try {
    const file = readFileSync(join(dir, path))
    res.setHeader('Content-Type', type)
    res.setHeader('Cache-Control', 'no-cache')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'",
    )
    end(200, file)
  } catch {
    end(404)
  }
}).listen(port, '127.0.0.1', () => console.log('Taska ready at http://127.0.0.1:' + port))
