import { launch } from './launch.mjs'
import assert from 'node:assert/strict'
const { browser, close, url } = await launch()
const ctx = await browser.newContext({
  isMobile: true,
  hasTouch: true,
  viewport: { width: 320, height: 640 },
})
const p = await ctx.newPage()
p.setDefaultTimeout(5500)
const tap = (name, el = p) => el.getByRole('button', { name, exact: true }).tap()
const dlg = p.locator('dialog[open]')
const shot = async (name) => p.screenshot({ path: 'test-output/mobile-' + name + '.png' })
try {
  await p.goto(url)
  await p.locator('.hero').waitFor()
  for (const [width, height] of [
    [320, 640],
    [375, 640],
    [680, 375],
    [768, 1024],
    [981, 720],
  ]) {
    await p.setViewportSize({ width, height })
    for (const route of [
      'dashboard',
      'spaces',
      'space/s0',
      'planner',
      'progress',
      'library',
      'money',
    ]) {
      await p.goto(url + '/#' + route)
      await p.waitForTimeout(115)
      assert.equal(
        await p.evaluate(() => document.documentElement.scrollWidth),
        width,
        route + ' overflow ' + width,
      )
    }
  }
  await p.setViewportSize({ width: 320, height: 640 })
  await tap('Home')
  await shot('home')
  await tap('Add resource')
  await dlg.getByLabel('Title', { exact: true }).fill('A very long mobile test name '.repeat(5))
  await dlg.getByLabel('Notes', { exact: true }).fill('A note')
  await tap('Save resource', dlg)
  await tap('Library')
  await p
    .getByText(/A very long mobile/)
    .first()
    .waitFor()
  await shot('library')
  await tap('Planner')
  await tap('Add task')
  await dlg.getByLabel('Title', { exact: true }).fill('Review notes')
  await tap('Add task', dlg)
  await p.getByText('Review notes').waitFor()
  await tap('Money')
  await tap('Add account')
  await dlg.getByLabel('Account name').fill('ReallyLongAccountName'.repeat(4))
  await dlg.getByLabel('Opening balance', { exact: true }).fill('133333333.19')
  await tap('Save account')
  await p.getByTestId('balance').waitFor()
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 320)
  await tap('Add transaction')
  await dlg.getByLabel('Amount', { exact: true }).fill('200')
  await dlg.getByLabel('Transaction name').fill('A long transaction '.repeat(4))
  await shot('sheet')
  await tap('Save transaction')
  await p.locator('.record').waitFor()
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 320)
  await p.locator('.record').scrollIntoViewIfNeeded()
  await shot('ledger')
  console.log('Phone, landscape, tablet, desktop widths and small-screen task/resource capture passed.')
} catch (e) {
  await shot('failed')
  throw e
} finally {
  await close()
}
