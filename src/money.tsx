import { createPortal } from 'react-dom'
import { useEffect, useState, useRef, type ReactNode, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  Wallet,
  Plus,
  X,
  ChevronLeft,
  ChevronRight,
  Search,
  Download,
  Landmark,
  Coins,
  CreditCard,
  PiggyBank,
  Banknote,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  ChartPie,
  CalendarDays,
  ReceiptText,
} from 'lucide-react'
import {
  accountTypes,
  accountHistory,
  balances,
  summary,
  decimal,
  parseAmount,
  formatMoney,
  categories,
  directions,
  recordsCSV,
  currencies,
  type Account,
  type Budget,
  type Entry,
  type Ledger,
  type Currency,
} from './ledger'
import { db, changeMoney, readLedger, download } from './db'
import { day, uid, pretty } from './model'
import { useApp, theme } from './ui'

type Editor =
  | { type: 'account'; item?: Account }
  | { type: 'entry'; item?: Entry }
  | { type: 'budget'; item?: Budget }
const accountIcon = {
  Bank: Landmark,
  Cash: Banknote,
  Wallet,
  'Credit card': CreditCard,
  Savings: PiggyBank,
  Other: Coins,
}
const directionIcon = { Debit: ArrowUpRight, Credit: ArrowDownLeft, Transfer: ArrowLeftRight }
const colors = ['#755be8', '#26ad92', '#ec9756', '#5491e5', '#db729d', '#aa82ef']
const monthTitle = (m: string) =>
  new Date(m + '-01T12:00').toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
function Sheet({
  label,
  editing,
  children,
  save,
  close,
  remove,
}: {
  label: string
  editing: boolean
  children: ReactNode
  save: () => Promise<void>
  close: () => void
  remove?: () => Promise<void>
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [busy, set] = useState(false),
    [error, fail] = useState(''),
    [deleting, ask] = useState(false)
  const { toast } = useApp()
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    set(true)
    try {
      if (deleting && remove) await remove()
      else await save()
      close()
      toast(deleting ? 'Deleted' : 'Saved')
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Unable to save. Please try again.')
      set(false)
    }
  }
  return (
    <dialog
      ref={ref}
      className="money-dialog"
      aria-labelledby="sheet-label"
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) close()
      }}
    >
      <header className="section">
        <h2 id="sheet-label">
          {deleting ? 'Delete ' : editing ? 'Edit ' : label === 'budget' ? 'Set ' : 'Add '}
          {label}
        </h2>
        <button className="icon" disabled={busy} aria-label="Close" onClick={close}>
          <X size={19} />
        </button>
      </header>
      <form onSubmit={submit}>
        {deleting ? (
          <p>Delete this {label}? This will immediately update your records and cannot be undone.</p>
        ) : (
          children
        )}
        {error && (
          <p role="alert" className="danger">
            {error}
          </p>
        )}
        <footer>
          {remove && !deleting && (
            <button
              type="button"
              className="icon danger"
              aria-label={'Delete ' + label}
              onClick={() => {
                fail('')
                ask(true)
              }}
            >
              <Trash2 size={18} />
            </button>
          )}
          <button
            type="button"
            className="outline"
            disabled={busy}
            onClick={() => {
              if (deleting) {
                ask(false)
                fail('')
              } else close()
            }}
          >
            Cancel
          </button>
          <button className={'primary ' + (deleting ? 'destructive' : '')} disabled={busy}>
            {deleting ? 'Delete' : editing ? 'Save changes' : 'Save ' + label}
          </button>
        </footer>
      </form>
    </dialog>
  )
}
function Amount({
  value,
  set,
  label = 'Amount',
  currency,
  negative = false,
}: {
  value: string
  set: (s: string) => void
  label?: string
  currency: Currency
  negative?: boolean
}) {
  return (
    <label>
      {label}
      <span className="amount-field">
        <span>{currency}</span>
        <input
          required
          aria-label={label}
          placeholder="0.00"
          inputMode={negative ? 'text' : 'decimal'}
          maxLength={16}
          value={value}
          onChange={(e) => set(e.target.value)}
        />
      </span>
    </label>
  )
}
function AccountEditor({
  account,
  accounts,
  close,
}: {
  account?: Account
  accounts: Account[]
  close: () => void
}) {
  const [name, set] = useState(account?.name || ''),
    [opening, setOpening] = useState(account ? decimal(account.opening) : '0')
  const [type, choose] = useState<Account['type']>(account?.type || 'Bank'),
    [currency, unit] = useState<Currency>(accounts[0]?.currency || 'INR')
  const save = async () => {
    if (!name.trim()) throw Error('Give the account a name.')
    const item = {
      id: uid(),
      updated: 0,
      created: Date.now(),
      ...account,
      name: name.trim(),
      type,
      currency,
      opening: parseAmount(opening, true),
    }
    await changeMoney({ table: 'accounts', item })
  }
  return (
    <Sheet
      label="account"
      editing={!!account}
      close={close}
      save={save}
      remove={account ? () => changeMoney({ table: 'accounts', item: account }, true) : undefined}
    >
      <label>
        Account name
        <input
          required
          maxLength={100}
          value={name}
          placeholder="e.g. Everyday bank, Cash"
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <div className="pair">
        <label>
          Account type
          <select value={type} onChange={(e) => choose(e.target.value as Account['type'])}>
            {accountTypes.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label>
          Currency
          <select
            value={currency}
            disabled={!!accounts.length}
            onChange={(e) => unit(e.target.value as Currency)}
          >
            {currencies.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      </div>
      <Amount currency={currency} label="Opening balance" negative value={opening} set={setOpening} />
      <small>
        Use a negative opening balance for money owed. All accounts share one currency. Use a nickname
        and leave out bank details.
      </small>
    </Sheet>
  )
}
function EntryEditor({
  item,
  accounts,
  selected,
  month,
  close,
  changed,
}: {
  item?: Entry
  accounts: Account[]
  selected: string
  month: string
  close: () => void
  changed: (t: Entry) => void
}) {
  const today = day()
  const [kind, choose] = useState<Entry['kind']>(item?.kind || 'Debit')
  const [name, set] = useState(item?.name || ''),
    [amount, amountSet] = useState(item ? decimal(item.amount) : '')
  const [date, pick] = useState(
    item?.day || (month && month < today.slice(0, 7) ? month + '-01' : today),
  )
  const [account, from] = useState(item?.account || selected || accounts[0]?.id || '')
  const [to, destination] = useState(item?.to || accounts.find((a) => a.id !== account)?.id || '')
  const [category, select] = useState(item?.category || categories[kind][0])
  const [note, comment] = useState(item?.note || '')
  const transfer = kind === 'Transfer'
  async function save() {
    if (!name.trim()) throw Error('Enter a transaction name.')
    if (date > day()) throw Error('Use today or an earlier date.')
    const record = {
      id: uid(),
      updated: 0,
      created: Date.now(),
      ...item,
      kind,
      day: date,
      name: name.trim(),
      amount: parseAmount(amount),
      category,
      note: note.trim(),
      account,
      to: transfer ? to : '',
    }
    await changeMoney({ table: 'entries', item: record })
    changed(record)
  }
  return (
    <Sheet
      label="transaction"
      editing={!!item}
      save={save}
      close={close}
      remove={item ? () => changeMoney({ table: 'entries', item }, true) : undefined}
    >
      <div className="directions">
        {directions.map((k) => {
          const Icon = directionIcon[k]
          return (
            <button
              key={k}
              type="button"
              className={k}
              aria-pressed={kind === k}
              onClick={() => {
                choose(k)
                select(categories[k][0])
              }}
            >
              <Icon size={17} />
              {k}
            </button>
          )
        })}
      </div>
      <Amount currency={accounts[0]?.currency || 'INR'} value={amount} set={amountSet} />
      <label>
        Transaction name
        <input
          required
          maxLength={100}
          value={name}
          placeholder={
            transfer
              ? 'e.g. ATM withdrawal'
              : kind === 'Credit'
                ? 'e.g. Salary'
                : 'e.g. Lunch with friends'
          }
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <div className="pair">
        <label>
          {transfer ? 'From account' : 'Account'}
          <select
            value={account}
            onChange={(e) => {
              if (e.target.value === to) destination(account)
              from(e.target.value)
            }}
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        {transfer ? (
          <label>
            To account
            <select required value={to} onChange={(e) => destination(e.target.value)}>
              {accounts
                .filter((a) => a.id !== account)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
            </select>
          </label>
        ) : (
          <label>
            Category
            <select value={category} onChange={(e) => select(e.target.value)}>
              {categories[kind].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      {transfer && (
        <small>
          {accounts.length < 2
            ? 'Create another account before recording a transfer.'
            : 'Moves money between accounts without counting it as income or spending.'}
        </small>
      )}
      <label>
        Date
        <input type="date" required max={today} value={date} onChange={(e) => pick(e.target.value)} />
      </label>
      <label>
        Notes
        <textarea
          placeholder="Optional details"
          rows={2}
          maxLength={1000}
          value={note}
          onChange={(e) => comment(e.target.value)}
        />
      </label>
    </Sheet>
  )
}
function BudgetEditor({
  budget,
  month,
  currency,
  close,
}: {
  budget?: Budget
  month: string
  currency: Currency
  close: () => void
}) {
  const [value, set] = useState(budget ? decimal(budget.amount) : '')
  return (
    <Sheet
      label="budget"
      editing={!!budget}
      save={() =>
        changeMoney({
          table: 'budgets',
          item: { id: month, updated: budget?.updated || 0, amount: parseAmount(value) },
        })
      }
      close={close}
      remove={budget ? () => changeMoney({ table: 'budgets', item: budget }, true) : undefined}
    >
      <p>{monthTitle(month)} · All accounts</p>
      <Amount label="Spending limit" currency={currency} value={value} set={set} />
      <small>Only debits count toward your monthly limit.</small>
    </Sheet>
  )
}
function Range({ month, set }: { month: string; set: (m: string) => void }) {
  function step(n: number) {
    const d = new Date(month + '-01T12:00')
    d.setMonth(d.getMonth() + n)
    set(day(d).slice(0, 7))
  }
  return (
    <div className="range">
      <button
        className="icon"
        aria-label="Previous month"
        onClick={() => step(-1)}
        disabled={month === '0001-01'}
      >
        <ChevronLeft size={18} />
      </button>
      <label>
        <CalendarDays size={15} />
        {monthTitle(month)}
        <input
          aria-label="Choose month"
          type="month"
          min="0001-01"
          max="9999-12"
          value={month}
          onChange={(e) => {
            if (e.target.validity.valid && /^\d{4}-(0[1-9]|1[0-2])$/.test(e.target.value))
              set(e.target.value)
          }}
        />
      </label>
      <button
        className="icon"
        aria-label="Next month"
        onClick={() => step(1)}
        disabled={month === '9999-12'}
      >
        <ChevronRight size={18} />
      </button>
    </div>
  )
}
export function Money() {
  const ledger = useLiveQuery(() =>
    db.transaction('r', db.accounts, db.entries, db.budgets, readLedger),
  )
  return ledger ? <LedgerView {...ledger} /> : <p>Opening money tracker…</p>
}
function LedgerView({ accounts, entries, budgets }: Ledger) {
  const [editor, edit] = useState<Editor | null>(null)
  const [month, setMonth] = useState(day().slice(0, 7)),
    [all, setAll] = useState(false)
  const [account, select] = useState(''),
    [filter, setFilter] = useState(''),
    [term, query] = useState(''),
    [limit, more] = useState(30)
  const [hide, mask] = useState(() => localStorage.getItem('taska-mask') === 'true')
  const selected = accounts.some((a) => a.id === account) ? account : ''
  const currency = accounts[0]?.currency || 'INR'
  const show = (n: number) => (hide ? '••••' : formatMoney(n, currency))
  const current = balances(accounts, entries)
  const total = [...current.values()].reduce((a, b) => a + b, 0)
  const lookup = new Map(accounts.map((a) => [a.id, a.name]))
  const { credit, debit, breakdown } = summary(entries, month)
  const budget = budgets.find((b) => b.id === month)
  const remaining = (budget?.amount || 0) - debit
  const matching = entries.filter(
    (t) =>
      (all || t.day.startsWith(month)) &&
      (!selected || t.account === selected || t.to === selected) &&
      (!filter || t.kind === filter) &&
      [t.name, t.category, t.note, lookup.get(t.account), lookup.get(t.to), decimal(t.amount)]
        .join(' ')
        .toLowerCase()
        .includes(term.trim().toLowerCase()),
  )
  const filtered = summary(matching, '')
  const history = selected ? accountHistory(selected, current.get(selected)!, entries) : null
  const close = () => edit(null)
  function changed(t: Entry) {
    setMonth(t.day.slice(0, 7))
    setAll(false)
    query('')
    setFilter('')
    if (t.account !== selected && t.to !== selected) select('')
  }
  const action = document.getElementById('money-action')
  const addAccount = (
    <button className="text" onClick={() => edit({ type: 'account' })}>
      <Plus size={16} />
      Add account
    </button>
  )
  return (
    <div className="money">
      {action &&
        !!accounts.length &&
        createPortal(
          <button className="primary" onClick={() => edit({ type: 'entry' })}>
            <Plus size={16} />
            Add transaction
          </button>,
          action,
        )}
      <div className="section">
        <h1>Money</h1>
        {!!accounts.length && (
          <Range
            month={month}
            set={(m) => {
              setMonth(m)
              setAll(false)
            }}
          />
        )}
      </div>
      {!accounts.length ? (
        <section className="balance first">
          <Wallet size={34} />
          <h2>Where do you keep your money?</h2>
          <p>
            Start with cash, a bank account or a wallet. Record what comes in and goes out, then see how
            much you have left.
          </p>
          <button className="outline" onClick={() => edit({ type: 'account' })}>
            <Plus size={17} />
            Add account
          </button>
        </section>
      ) : (
        <>
          <div className="overview">
            <section className="balance">
              <div className="inline">
                Total balance
                <button
                  className="icon"
                  aria-label={hide ? 'Show amounts' : 'Hide amounts'}
                  onClick={() => {
                    mask(!hide)
                    localStorage.setItem('taska-mask', String(!hide))
                  }}
                >
                  {hide ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              <strong data-testid="balance">{show(total)}</strong>
              <div className="totals">
                <div>
                  <span>
                    <ArrowDownLeft size={16} />
                    Credits · {monthTitle(month).split(' ')[0].slice(0, 3)}
                  </span>
                  <b data-testid="credit">{show(credit)}</b>
                </div>
                <div>
                  <span>
                    <ArrowUpRight size={16} />
                    Debits · {monthTitle(month).split(' ')[0].slice(0, 3)}
                  </span>
                  <b data-testid="debit">{show(debit)}</b>
                </div>
              </div>
            </section>
            <section className="panel list spending">
              <div className="section">
                <h2>Monthly spending</h2>
                <button className="text" onClick={() => edit({ type: 'budget', item: budget })}>
                  {budget ? 'Edit budget' : 'Set budget'}
                </button>
              </div>
              {budget && (
                <div className="limit">
                  <div className="split">
                    <b className={remaining < 0 ? 'danger' : ''}>
                      {show(Math.abs(remaining))} {remaining < 0 ? 'over budget' : 'left'}
                    </b>
                    <small>of {show(budget.amount)}</small>
                  </div>
                  <div className="bar">
                    <div
                      style={{
                        width: Math.min(100, (100 * debit) / budget.amount) + '%',
                        background: remaining < 0 ? '#d04c66' : undefined,
                      }}
                    />
                  </div>
                </div>
              )}
              {!breakdown.length ? (
                <div className="blank">
                  <ChartPie size={24} />
                  No debits in {monthTitle(month)}
                </div>
              ) : (
                <div className="breakdown">
                  {breakdown.map(([cat, n], i) => (
                    <div key={cat}>
                      <span>
                        <i className="dot" style={{ background: colors[i % colors.length] }} />
                        {cat}
                      </span>
                      <span>{Math.round((n * 100) / debit)}%</span>
                      <b>{show(n)}</b>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
          <section className="accounts">
            <div className="section">
              <h2>Accounts</h2>
              {addAccount}
            </div>
            <div className="account-grid">
              {accounts.map((a, i) => {
                const Icon = accountIcon[a.type]
                return (
                  <div
                    className={'panel account ' + (a.id === selected ? 'active' : '')}
                    key={a.id}
                    style={theme(i % 6)}
                  >
                    <button
                      aria-label={'Filter by ' + a.name}
                      aria-pressed={a.id === selected}
                      onClick={() => select(a.id === selected ? '' : a.id)}
                    >
                      <span className="spaceicon">
                        <Icon size={20} />
                      </span>
                      <span>
                        <strong>{a.name}</strong>
                        <small>{a.type}</small>
                      </span>
                      <b>{show(current.get(a.id)!)}</b>
                    </button>
                    <button
                      className="icon"
                      aria-label={'Edit account ' + a.name}
                      onClick={() => edit({ type: 'account', item: a })}
                    >
                      <Pencil size={15} />
                    </button>
                  </div>
                )
              })}
            </div>
          </section>
          <section className="panel list ledger">
            <div className="section">
              <h2>Transactions</h2>
              <button
                className="text"
                aria-label="Record transaction"
                onClick={() => edit({ type: 'entry' })}
              >
                <Plus size={17} />
                New
              </button>
            </div>
            <div className="tools">
              <label className="filter">
                <Search size={17} />
                <input
                  aria-label="Search transactions"
                  type="search"
                  placeholder="Search transactions…"
                  value={term}
                  onChange={(e) => query(e.target.value)}
                />
              </label>
              <select
                aria-label="Filter account"
                value={selected}
                onChange={(e) => select(e.target.value)}
              >
                <option value="">All accounts</option>
                {accounts.map((a) => (
                  <option value={a.id} key={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter type"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                <option value="">All types</option>
                {directions.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
              <select
                aria-label="Transaction period"
                value={all ? 'all' : 'month'}
                onChange={(e) => setAll(e.target.value === 'all')}
              >
                <option value="month">{monthTitle(month)}</option>
                <option value="all">All dates</option>
              </select>
              <button
                className="outline"
                disabled={!matching.length}
                onClick={() =>
                  download(
                    new Blob([recordsCSV(accounts, matching)], { type: 'text/csv;charset=utf-8' }),
                    'Taska-' + (all ? 'history' : month) + '.csv',
                  )
                }
              >
                <Download size={16} />
                CSV
              </button>
            </div>
            {matching.length > 0 && (selected || term || filter || all) && (
              <div className="filtered">
                <span>
                  {selected ? lookup.get(selected) : 'All accounts'} · {matching.length}{' '}
                  {matching.length === 1 ? 'record' : 'records'}
                </span>
                <span>
                  Credits <b>{show(filtered.credit)}</b>
                </span>
                <span>
                  Debits <b>{show(filtered.debit)}</b>
                </span>
                <button
                  className="text"
                  onClick={() => {
                    select('')
                    setAll(false)
                    query('')
                    setFilter('')
                  }}
                >
                  Reset
                </button>
              </div>
            )}
            {!matching.length && (
              <div className="blank">
                <ReceiptText size={25} />
                {entries.length
                  ? 'No matching transactions.'
                  : 'Add your first credit or debit to start tracking.'}
              </div>
            )}
            {matching.slice(0, limit).map((t) => {
              const Icon = directionIcon[t.kind],
                from = lookup.get(t.account)
              return (
                <button
                  key={t.id}
                  className={'record ' + t.kind}
                  onClick={() => edit({ type: 'entry', item: t })}
                >
                  <span className="type-icon">
                    <Icon size={19} />
                  </span>
                  <span className="record-name">
                    <strong>{t.name}</strong>
                    <small>
                      {from}
                      {t.to && ' → ' + lookup.get(t.to)}
                    </small>
                    <small className="category-phone">{t.category}</small>
                  </span>
                  <span className="category">{t.category}</span>
                  <span className="record-amount">
                    <b>
                      {t.kind === 'Transfer' ? '' : t.kind === 'Debit' ? '−' : '+'}
                      {show(t.amount)}
                    </b>
                    <small>{pretty(t.day, true)}</small>
                    {history && <small>Balance {show(history.get(t.id)!)}</small>}
                  </span>
                </button>
              )
            })}
            {matching.length > limit && (
              <button className="text lower" onClick={() => more(limit + 30)}>
                Show more
              </button>
            )}
          </section>
        </>
      )}
      {editor?.type === 'account' && (
        <AccountEditor account={editor.item} accounts={accounts} close={close} />
      )}
      {editor?.type === 'entry' && (
        <EntryEditor
          item={editor.item}
          accounts={accounts}
          selected={selected}
          month={all ? '' : month}
          close={close}
          changed={changed}
        />
      )}
      {editor?.type === 'budget' && (
        <BudgetEditor budget={editor.item} month={month} currency={currency} close={close} />
      )}
    </div>
  )
}
