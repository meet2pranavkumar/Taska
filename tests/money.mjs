import { launch } from './launch.mjs'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
const { browser, close, url } = await launch()
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
})
const p = await ctx.newPage()
p.on('pageerror', (err) => {
  console.error(err)
  process.exitCode = 1
})
p.setDefaultTimeout(6000)
const dialog = p.locator('dialog[open]')
const click = (name, el = p) => el.getByRole('button', { name, exact: true }).tap()
const label = (name) => dialog.getByLabel(name, { exact: true })
const select = (name, choice) =>
  dialog.getByRole('combobox', { name, exact: true }).selectOption({ label: choice })
async function save(label) {
  await click(label, dialog)
  await dialog.waitFor({ state: 'hidden' })
}
async function addAccount(name, balance, type) {
  await click('Add account')
  await label('Account name').fill(name)
  await label('Opening balance').fill(balance)
  await select('Account type', type)
  await save('Save account')
  await p.locator('.account strong').getByText(name, { exact: true }).waitFor()
}
async function add(name, kind, value, from, to) {
  await click('Add transaction')
  await click(kind, dialog)
  await label('Amount').fill(value)
  await label('Transaction name').fill(name)
  await select(to ? 'From account' : 'Account', from)
  if (to) await select('To account', to)
  if (kind === 'Transfer') await shot('transfer')
  await save('Save transaction')
  await p.locator('.record-name strong').getByText(name, { exact: true }).waitFor()
}
async function shot(name) {
  await p.screenshot({ path: 'test-output/' + name + '.png', fullPage: true })
}
async function totals(balance, credit, debit) {
  for (const [test, text] of Object.entries({ balance, credit, debit })) {
    await p
      .getByTestId(test)
      .getByText(text, { exact: true })
      .or(p.getByTestId(test).and(p.getByText(text, { exact: true })))
      .first()
      .waitFor()
    assert.equal(await p.getByTestId(test).textContent(), text)
  }
}
async function file(name) {
  const [d] = await Promise.all([p.waitForEvent('download'), click(name)])
  return readFile(await d.path())
}
async function openSettings() {
  await click('Open menu')
  await click('Settings')
}
async function restore(data) {
  await openSettings()
  await dialog
    .locator('input[type=file]')
    .setInputFiles({
      name: 'backup.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(data)),
    })
  await save('Restore')
  await p.locator('.hero').waitFor()
  await click('Money')
}
async function width(n) {
  await p.setViewportSize({ width: n, height: 780 })
  await p.waitForTimeout(120)
  const detail = await p.evaluate(() =>
    Array.from(document.querySelectorAll('main,main *,dialog'))
      .filter(
        (el) =>
          el.getBoundingClientRect().right > innerWidth + 1 &&
          getComputedStyle(el).visibility !== 'hidden' &&
          !el.closest('.grid'),
      )
      .map((el) => el.tagName + ':' + el.className),
  )
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    n,
    n + ' overflow ' + detail,
  )
}
try {
  await p.goto(url)
  const quote = p.locator('.quote q')
  const initial = await quote.innerText()
  await p.reload()
  assert.notEqual(initial, await quote.innerText())
  const refreshed = await quote.innerText()
  await click('Next quote')
  assert.notEqual(refreshed, await quote.innerText())
  await click('Dismiss quote')
  await click('Money')
  await addAccount('My bank', '12000', 'Bank')
  await addAccount('Pocket cash', '500', 'Cash')
  await add('Salary', 'Credit', '1250.50', 'My bank')
  await add('Veg thali', 'Debit', '150.25', 'Pocket cash')
  await add('Cash withdrawal', 'Transfer', '500', 'My bank', 'Pocket cash')
  await totals('₹13,600.25', '₹1,250.50', '₹150.25')
  await click('Set budget')
  await label('Spending limit').fill('1000')
  await save('Save budget')
  await p.getByText('₹849.75 left').waitFor()
  await p.reload()
  await totals('₹13,600.25', '₹1,250.50', '₹150.25')
  await shot('money390')
  for (const n of [320, 360, 375, 412, 600, 741, 768, 820, 980, 981, 1024, 1280, 1440]) await width(n)
  await shot('money1440')
  await width(390)
  await click('Filter by Pocket cash')
  assert.equal(await p.locator('.record').count(), 2)
  const csv = (await file('CSV')).toString()
  assert.ok(csv.includes('Cash withdrawal') && !csv.includes('Salary'))
  await click('Filter by Pocket cash')
  await p.getByText('Veg thali', { exact: true }).tap()
  await label('Amount').fill('1200')
  await save('Save changes')
  await p.getByText('₹200 over budget').waitFor()
  await click('Previous month')
  await totals('₹12,550.50', '₹0', '₹0')
  await click('Next month')
  await totals('₹12,550.50', '₹1,250.50', '₹1,200')
  await click('Hide amounts')
  assert.equal(await p.getByTestId('balance').textContent(), '••••')
  await click('Show amounts')
  await openSettings()
  const backup = JSON.parse(await file('Back up'))
  assert.equal(backup.entries.length, 3)
  assert.equal(backup.budgets.length, 1)
  await click('Close', dialog)
  await p.locator('.record-name strong').getByText('Salary', { exact: true }).tap()
  await click('Delete transaction')
  await save('Delete')
  await totals('₹11,300', '₹0', '₹1,200')
  const old = { ...backup, version: 1 }
  delete old.accounts
  delete old.budgets
  delete old.entries
  await restore(old)
  await totals('₹11,300', '₹0', '₹1,200')
  await restore(backup)
  await totals('₹12,550.50', '₹1,250.50', '₹1,200')
  await click('Edit account My bank')
  await click('Delete account')
  await click('Delete', dialog)
  await dialog.getByRole('alert').waitFor()
  await click('Close', dialog)
  await click('Add transaction')
  await label('Amount').fill('1.155')
  await label('Transaction name').fill('Too many digits')
  await click('Save transaction')
  await dialog.getByRole('alert').waitFor()
  await click('Close', dialog)
  console.log(
    'Mobile touch, quotes, balances, transfers, monthly budgets, filtered CSV, edits, deletion safety, both backup versions and layout passed.',
  )
} catch (e) {
  console.log((await p.locator('body').innerText()).slice(-1100))
  await shot('money-error')
  throw e
} finally {
  await close()
}
