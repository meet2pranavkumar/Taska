import { launch } from './launch.mjs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { existsSync } from 'node:fs'
import assert from 'node:assert/strict'
const { browser, close, url } = await launch()
try {
  const ctx = await browser.newContext({
    serviceWorkers: 'block',
    isMobile: true,
    hasTouch: true,
    viewport: { width: 360, height: 780 },
  })
  const p = await ctx.newPage()
  p.setDefaultTimeout(6000)
  p.on('pageerror', (e) => {
    console.log(e)
    process.exitCode = 1
  })
  const tap = (name) => p.getByRole('button', { name, exact: true }).tap()
  const previous = 'test-output/package-v1/Taska/app'
  if (existsSync(previous)) {
    await p.route(url + '/**', async (route) => {
      const path = new URL(route.request().url()).pathname
      await route.fulfill({ path: previous + (path === '/' ? '/index.html' : path) })
    })
    await p.goto(url)
    await tap('Add resource')
    await p.getByLabel('Title', { exact: true }).fill('My original notes')
    await p.getByLabel('Notes', { exact: true }).fill('A note saved before the upgrade')
    await tap('Save resource')
    await p.getByText('My original notes').waitFor()
    await p.unrouteAll()
    await p.reload()
    await p.getByText('My original notes').tap()
    await p.getByText('A note saved before the upgrade').waitFor()
    await tap('Close')
    await tap('Money')
    await p.getByRole('button', { name: 'Add account' }).waitFor()
    console.log('Existing 1.0 database upgraded and retained the saved note.')
  }
  await ctx.setOffline(true)
  await p.goto(pathToFileURL(resolve('Taska.html')).href)
  await p.locator('.hero').waitFor()
  await tap('Money')
  await tap('Add account')
  await p.getByLabel('Account name').fill('Personal cash')
  await p.getByLabel('Opening balance', { exact: true }).fill('15.14')
  await tap('Save account')
  await p.getByTestId('balance').waitFor()
  await p.reload()
  await p.getByTestId('balance').waitFor()
  assert.equal(await p.getByTestId('balance').textContent(), '₹15.14')
  console.log('Portable file worked offline and persisted money data on reload.')
} finally {
  await close()
}
