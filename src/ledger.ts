import { z } from 'zod'
export const currencies = [
  'INR',
  'USD',
  'EUR',
  'GBP',
  'AED',
  'AUD',
  'CAD',
  'SGD',
  'BDT',
  'NPR',
  'PKR',
  'PHP',
] as const
export type Currency = (typeof currencies)[number]
export const accountTypes = ['Bank', 'Cash', 'Wallet', 'Credit card', 'Savings', 'Other'] as const
export const directions = ['Debit', 'Credit', 'Transfer'] as const
export const categories = {
  Debit: [
    'Food',
    'Transport',
    'Shopping',
    'Bills',
    'Rent',
    'Health',
    'Education',
    'Entertainment',
    'Travel',
    'Other',
  ],
  Credit: ['Salary', 'Freelance', 'Interest', 'Refund', 'Gift', 'Other'],
  Transfer: ['Transfer'],
}
const key = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/)
const base = {
  id: key,
  name: z.string().trim().min(1).max(100),
  updated: z.number().int().nonnegative(),
  created: z.number().int().nonnegative(),
}
const amount = z.number().int().min(-99999999999999).max(99999999999999)
export const accountSchema = z.object({
  ...base,
  type: z.enum(accountTypes),
  opening: amount,
  currency: z.enum(currencies),
})
export const entrySchema = z.object({
  ...base,
  account: key,
  to: z.union([key, z.literal('')]),
  amount: amount.positive(),
  day: z.iso.date(),
  kind: z.enum(directions),
  category: z.string().min(1).max(60),
  note: z.string().max(1000),
})
export const budgetSchema = z.object({
  id: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  amount: amount.positive(),
  updated: z.number().int().nonnegative(),
})
export type Account = z.infer<typeof accountSchema>
export type Entry = z.infer<typeof entrySchema>
export type Budget = z.infer<typeof budgetSchema>
export type Ledger = { accounts: Account[]; entries: Entry[]; budgets: Budget[] }

// Store exact minor units. Never round an input containing a third decimal place.
export function parseAmount(raw: string, signed = false) {
  const s = raw.trim()
  if (!/^-?(?:\d{1,12}(?:\.\d{0,2})?|\.\d{1,2})$/.test(s))
    throw Error('Enter an amount with up to 12 digits and 2 decimal places, without commas.')
  const [whole, part = ''] = s.replace('-', '').split('.')
  const n = (Number(whole) * 100 + Number(part.padEnd(2, '0'))) * (s.startsWith('-') ? -1 : 1)
  if (!signed && n <= 0) throw Error('Enter an amount greater than zero.')
  return n
}
export const decimal = (n: number) =>
  (n < 0 ? '-' : '') + Math.floor(Math.abs(n) / 100) + '.' + String(Math.abs(n) % 100).padStart(2, '0')
export function formatMoney(n: number, currency: Currency) {
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: n % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(n / 100)
}
export function validateLedger({ accounts, entries, budgets }: Ledger) {
  for (const list of [accounts, entries, budgets]) {
    if (new Set(list.map((i) => i.id)).size !== list.length) throw Error('Duplicate money records.')
  }
  const ids = new Set(accounts.map((a) => a.id))
  if (new Set(accounts.map((a) => a.name.trim().toLowerCase())).size !== accounts.length)
    throw Error('An account with this name already exists.')
  if (new Set(accounts.map((a) => a.currency)).size > 1)
    throw Error('All accounts must share one currency.')
  if (!accounts.length && budgets.length)
    throw Error('Remove monthly budgets before removing the last account.')
  let bound = accounts.reduce((sum, a) => sum + Math.abs(a.opening), 0)
  for (const t of entries) {
    if (
      !ids.has(t.account) ||
      (t.kind === 'Transfer' ? !ids.has(t.to) || t.account === t.to : t.to !== '')
    )
      throw Error('Select valid, distinct accounts.')
    bound += t.amount
  }
  if (bound > 4000000000000000) throw Error('This ledger exceeds the supported total.')
}
export function balances(accounts: Account[], entries: Entry[]) {
  const totals = new Map(accounts.map((a) => [a.id, a.opening]))
  for (const t of entries) {
    totals.set(t.account, totals.get(t.account)! + (t.kind === 'Credit' ? t.amount : -t.amount))
    if (t.kind === 'Transfer') totals.set(t.to, totals.get(t.to)! + t.amount)
  }
  return totals
}
export function summary(entries: Entry[], month: string) {
  const categories = new Map<string, number>()
  let credit = 0,
    debit = 0
  for (const t of entries) {
    if (!t.day.startsWith(month)) continue
    if (t.kind === 'Credit') credit += t.amount
    if (t.kind === 'Debit') {
      debit += t.amount
      categories.set(t.category, (categories.get(t.category) || 0) + t.amount)
    }
  }
  return { credit, debit, breakdown: [...categories].sort((a, b) => b[1] - a[1]) }
}
// Work backwards from the current balance so filtering never changes historical balances.
export function accountHistory(account: string, balance: number, newestFirst: Entry[]) {
  const result = new Map<string, number>()
  for (const t of newestFirst) {
    if (t.account !== account && t.to !== account) continue
    result.set(t.id, balance)
    const incoming = t.kind === 'Credit' || t.to === account
    balance += incoming ? -t.amount : t.amount
  }
  return result
}
export function recordsCSV(accounts: Account[], entries: Entry[]) {
  const lookup = new Map(accounts.map((a) => [a.id, a]))
  const cell = (v: string) => '"' + (/^\s*[=+@-]/.test(v) ? "'" : '') + v.replaceAll('"', '""') + '"'
  return (
    '\uFEFF' +
    [
      'Date,Name,Type,Amount,Currency,Account,Destination,Category,Note',
      ...entries.map((e) =>
        [
          e.day,
          cell(e.name),
          e.kind,
          decimal(e.amount),
          lookup.get(e.account)!.currency,
          cell(lookup.get(e.account)!.name),
          cell(lookup.get(e.to)?.name || ''),
          cell(e.category),
          cell(e.note),
        ].join(','),
      ),
    ].join('\r\n')
  )
}
