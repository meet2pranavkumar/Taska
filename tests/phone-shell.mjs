import { chromium } from 'playwright-core'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const executablePath =
  process.env.BROWSER ||
  [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/chromium',
  ].find(existsSync)
const browser = await chromium.launch({ executablePath, headless: true })
try {
  for (const platform of ['Android', 'iOS', 'file']) {
    const context = await browser.newContext({
      hasTouch: true,
      isMobile: true,
      offline: true,
      viewport: { width: 390, height: 844 },
    })
    const page = await context.newPage()
    page.setDefaultTimeout(7000)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.addInitScript((platform) => {
      window.outbox = []
      const send = (cmd, data) => window.outbox.push([cmd, data])
      if (platform === 'Android') window.TaskaDevice = { send }
      if (platform === 'iOS')
        window.webkit = { messageHandlers: { taskaDevice: { postMessage: (args) => send(...args) } } }
    }, platform)
    if (platform === 'file') await page.goto(pathToFileURL(resolve('Taska-iPhone.html')).href)
    else {
      await page.route('https://taska.invalid/', (r) =>
        r.fulfill({ contentType: 'text/html', body: readFileSync('Taska.html') }),
      )
      await page.goto('https://taska.invalid/')
    }
    await page.locator('.hero').waitFor()
    const tap = (name) => page.getByRole('button', { name, exact: true }).tap()
    await tap('Money')
    await tap('Add account')
    await page.getByLabel('Account name').fill('Test Wallet')
    await page.getByLabel('Opening balance', { exact: true }).fill('23.75')
    await tap('Save account')
    await page.getByTestId('balance').waitFor()
    await page.reload()
    await page.getByTestId('balance').waitFor()
    assert.equal(await page.getByTestId('balance').textContent(), '₹23.75')
    await tap('Home')
    await tap('Add resource')
    const dialog = page.locator('dialog[open]')
    await dialog.getByLabel('Title', { exact: true }).fill('Offline attachment test')
    const image = Buffer.concat(Array(18).fill(readFileSync('public/512.png')))
    await dialog
      .locator('input[type=file]')
      .setInputFiles({ name: 'example.png', mimeType: 'image/png', buffer: image })
    await tap('Save resource')
    await dialog.waitFor({ state: 'hidden' })
    if (platform !== 'file') {
      await tap('Open menu')
      await tap('Settings')
      await tap('Back up')
      await page.waitForFunction(() => window.outbox.some(([cmd]) => cmd === 'end'))
      const output = await page.evaluate(() => window.outbox)
      const decode = (data) =>
        Buffer.concat(
          data.filter(([cmd]) => cmd === 'data').map(([, value]) => Buffer.from(value, 'base64')),
        )
      const backup = JSON.parse(decode(output).toString())
      assert.equal(backup.accounts[0].opening, 2375)
      assert.equal(backup.files[0].data, image.toString('base64'))
      await tap('Close')
      await page.getByText('Offline attachment test', { exact: true }).tap()
      await page.evaluate(() => (window.outbox = []))
      await page.getByText('Download · example.png').tap()
      await page.waitForFunction(() => window.outbox.some(([cmd]) => cmd === 'end'))
      assert.deepEqual(decode(await page.evaluate(() => window.outbox)), image)
    }
    assert.deepEqual(errors, [])
    console.log(platform + ' offline browser test passed')
    await context.close()
  }
} finally {
  await browser.close()
}
