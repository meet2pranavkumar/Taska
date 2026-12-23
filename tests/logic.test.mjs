import test from 'node:test'
import assert from 'node:assert/strict'
import {
  safeLink,
  day,
  progress,
  calendar,
  backupSchema,
  validateReferences,
  taskOrder,
} from '../src/model.ts'
test('links reject embedded credentials and non-web protocols', () => {
  for (const v of [
    'javascript:alert(1)',
    'file:///etc',
    'data:text/html,Hello',
    'https://user:password@host.com',
    '/path',
  ])
    assert.equal(safeLink(v), false)
  assert.equal(safeLink('https://example.org/path?q=2'), true)
})
test('local day rollover and leap year', () => {
  assert.equal(day(new Date(2024, 1, 28, 22), 1), '2024-02-29')
  assert.equal(day(new Date(2025, 0, 1), -1), '2024-12-31')
})
test('empty progress and task-based rounding', () => {
  assert.deepEqual(progress([]), { done: 0, total: 0, pct: 0 })
  assert.equal(progress([{ done: '2026-10-01' }, { done: '' }, { done: '' }]).pct, 33)
})
const task = {
  id: 'item',
  space: 'inbox',
  resource: '',
  updated: 0,
  done: '',
  time: '14:30',
  due: '2026-09-15',
  title: 'Read, code; repeat',
  remind: true,
  notified: false,
}
test('incomplete tasks sort before completed, undated sort after dated', () => {
  const done = { ...task, done: '2026-09-15' },
    unscheduled = { ...task, due: '' }
  assert.deepEqual([done, unscheduled, task].sort(taskOrder), [task, unscheduled, done])
})
test('calendar export escapes text, omits completed tasks and folds Unicode', () => {
  const ics = calendar([
    task,
    { ...task, id: 'skip', done: '2026-09-15' },
    { ...task, title: 'हिंदी'.repeat(20) + '\nEND:VEVENT' },
  ])
  assert.match(ics, /SUMMARY:Read\\, code\\; repeat/)
  assert.match(ics, /BEGIN:VALARM/)
  assert.ok(!ics.includes('skip@taska.local'))
  assert.ok(ics.split('\r\n').every((l) => Buffer.byteLength(l) <= 75))
  assert.equal(ics.split('\r\nEND:VEVENT').length, 3)
})
test('backup validation protects cross-record links', () => {
  const saved = {
    version: 1,
    name: 'P',
    spaces: [],
    sessions: [],
    files: [],
    tasks: [task],
    resources: [],
  }
  assert.doesNotThrow(() => validateReferences(backupSchema.parse(saved)))
  assert.throws(() => validateReferences({ ...saved, tasks: [task, task] }))
  assert.throws(() => validateReferences({ ...saved, tasks: [{ ...task, space: 'missing' }] }))
  assert.throws(() => backupSchema.parse({ ...saved, tasks: [{ ...task, time: '26:04' }] }))
  assert.throws(() => validateReferences({ ...saved, tasks: [{ ...task, resource: 'missing' }] }))
})
import {
  balances,
  summary,
  accountHistory,
  parseAmount,
  recordsCSV,
  validateLedger,
} from '../src/ledger.ts'
const accounts = [
  { id: 'a', name: 'Cash', opening: 10000, currency: 'INR' },
  { id: 'b', name: 'Savings', opening: 0, currency: 'INR' },
]
const records = [
  { account: 'a', to: 'b', kind: 'Transfer', day: '2026-03-01', amount: 3500, id: '3' },
  { account: 'b', to: '', kind: 'Debit', day: '2026-03-01', amount: 505, id: '2', category: 'Food' },
  { account: 'a', to: '', kind: 'Credit', day: '2026-02-26', amount: 2000, id: '1' },
]
test('amounts retain paise and reject imprecise values', () => {
  assert.equal(parseAmount('0.1') + parseAmount('0.2'), 30)
  assert.equal(parseAmount('-.09', true), -9)
  assert.equal(parseAmount('123.45'), 12345)
  for (const bad of ['1.005', '-1', '0', '1e5', 'Infinity', '', ',', '1,000', 'NaN'])
    assert.throws(() => parseAmount(bad))
})
test('transfers move funds without inflating monthly totals', () => {
  assert.doesNotThrow(() => validateLedger({ accounts, entries: records, budgets: [] }))
  const current = balances(accounts, records)
  assert.equal(current.get('a'), 8500)
  assert.equal(current.get('b'), 2995)
  assert.deepEqual(summary(records, '2026-03'), { credit: 0, debit: 505, breakdown: [['Food', 505]] })
  assert.deepEqual(
    [...accountHistory('a', 8500, records)],
    [
      ['3', 8500],
      ['1', 12000],
    ],
  )
  assert.deepEqual(
    [...accountHistory('b', 2995, records)],
    [
      ['3', 2995],
      ['2', -505],
    ],
  )
  for (const to of ['a', 'missing', ''])
    assert.throws(() => validateLedger({ accounts, entries: [{ ...records[0], to }], budgets: [] }))
})
test('CSV quotes text and prevents user values from becoming formulas', () => {
  const csv = recordsCSV(accounts, [{ ...records[1], name: '=1+1', note: 'a,b"c' }])
  assert.ok(csv.includes("'=1+1"))
  assert.ok(csv.includes('"a,b""c"'))
})
