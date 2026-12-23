// Optional single-file edition for browsers with local HTML and IndexedDB support.
import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const read = (file) => readFileSync('dist' + file, 'utf8')
const embed = (file, type) =>
  'data:' + type + ';base64,' + readFileSync('dist' + file).toString('base64')
const icon = embed('/icon.svg', 'image/svg+xml')
const html = read('/index.html')
const script = read(html.match(/src="(\/assets\/[^"]+\.js)"/)[1])
  .replaceAll('/icon.svg', icon)
  .replaceAll('/192.png', embed('/192.png', 'image/png'))
  .replaceAll('\r\n', '\n')
if (/<\/script/i.test(script)) throw Error('Unsafe inline script boundary.')
const hash = createHash('sha256').update(script).digest('base64')
const styles = read(html.match(/href="(\/assets\/[^"]+\.css)"/)[1]).replace(
  /url\((\/[^)]+)\)/g,
  (_, file) => 'url(' + embed(file, file.endsWith('.woff2') ? 'font/woff2' : 'image/svg+xml') + ')',
)
const standalone = html
  .replace('<html lang="en">', '<html lang="en" data-portable>')
  .replace("default-src 'self';", "default-src 'self'; connect-src blob:; frame-src 'none';")
  .replace(/<link [^>]+>/g, '')
  .replace("script-src 'self';", "script-src 'sha256-" + hash + "'; font-src data:;")
  .replace(
    /<script [^>]+><\/script>/,
    () =>
      '<link rel="icon" href="' +
      icon +
      '"><style>' +
      styles +
      '</style><script type="module">' +
      script +
      '</script>',
  )
writeFileSync('Taska.html', standalone)
writeFileSync('Taska-iPhone.html', standalone)
