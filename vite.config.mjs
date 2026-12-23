import { defineConfig } from 'vite'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
export default defineConfig({
  plugins: [
    {
      name: 'offline',
      apply: 'build',
      closeBundle() {
        const files = readdirSync('dist', { recursive: true, withFileTypes: true })
          .filter((f) => f.isFile() && f.name !== 'sw.js')
          .map(
            (f) =>
              '/' +
              (f.parentPath.split('dist').pop() + '/' + f.name)
                .replaceAll('\\', '/')
                .replace(/^\//, ''),
          )
        const sw = readFileSync('service-worker.js', 'utf8')
        const hash = createHash('sha256').update(sw)
        for (const file of files) hash.update(readFileSync('dist' + file))
        writeFileSync(
          'dist/sw.js',
          sw
            .replace('__ASSETS__', JSON.stringify(['/', ...files]))
            .replace('__VERSION__', hash.digest('hex').slice(0, 16)),
        )
      },
    },
  ],
})
