import { chromium } from 'playwright-core'
import { existsSync, mkdirSync } from 'node:fs'
import { spawn } from 'node:child_process'
export async function launch() {
  const executablePath =
    process.env.BROWSER ||
    [
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
      '/usr/bin/chromium',
    ].find(existsSync)
  mkdirSync('test-output', { recursive: true })
  const browser = await chromium.launch({ executablePath, headless: true })
  const server = spawn(process.execPath, ['server.mjs'], {
    env: { ...process.env, TASKA_PORT: '4188' },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  await new Promise((resolve, reject) => {
    server.stdout.once('data', resolve)
    server.once('exit', reject)
  })
  const context = await browser.newContext({ viewport: { width: 1440, height: 960 } })
  const page = await context.newPage()
  page.on('pageerror', (err) => {
    console.error(err)
    process.exitCode = 1
  })
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.error(msg.text())
  })
  page.setDefaultTimeout(6500)
  const close = async () => {
    server.kill()
    await browser.close()
  }
  const url = 'http://127.0.0.1:4188'
  return { browser, server, context, page, close, url }
}
