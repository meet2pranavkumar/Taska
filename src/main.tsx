import { Quote } from './quote'
import { Money } from './money'
import { Wallet } from 'lucide-react'
import { packaged } from './native'
import { desktop } from './desktop'
import { Component, useEffect, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  Bell,
  CalendarDays,
  ChartColumn,
  ChevronRight,
  Clock3,
  FolderOpen,
  LayoutDashboard,
  LibraryBig,
  Menu,
  Plus,
  Search,
  Settings2,
  Settings,
  X,
} from 'lucide-react'
import '@fontsource-variable/dm-sans'
import './style.css'
import './mobile.css'
import { db, readAll, atomic, type Data } from './db'
import { day, safeLink, taskDate, uid } from './model'
import { ctx, SpaceIcon, Add, type Modal } from './ui'
import { Dialog, displayTime } from './forms'
import { Dashboard, Spaces, SpacePage, Planner, Reports, Library } from './pages'

const nav = [
  ['dashboard', 'Dashboard', LayoutDashboard],
  ['spaces', 'Learning spaces', FolderOpen],
  ['library', 'Resource library', LibraryBig],
  ['planner', 'Planner', CalendarDays],
  ['progress', 'Progress', ChartColumn],
  ['money', 'Money', Wallet],
] as const
const tabs = [
  ['dashboard', 'Home', LayoutDashboard],
  ['spaces', 'Spaces', FolderOpen],
  ['library', 'Library', LibraryBig],
  ['planner', 'Planner', CalendarDays],
  ['money', 'Money', Wallet],
] as const
const path = () => location.hash.slice(1) || 'dashboard'
function shared(): Modal | null {
  const p = new URLSearchParams(location.search)
  if (!['title', 'text', 'url'].some((k) => p.has(k))) return null
  const text = p.get('text') || '',
    link = p.get('url') || text.match(/https?:\/\/\S+/)?.[0] || ''
  const url = safeLink(link) ? link : ''
  history.replaceState(null, '', location.pathname + location.hash)
  return {
    kind: 'resource',
    share: { title: (p.get('title') || '').slice(0, 200), url, notes: text === url ? '' : text },
  }
}
async function tick(data: Data, toast: (msg: string) => void) {
  const now = Date.now()
  const due = data.tasks.filter(
    (t) =>
      t.remind &&
      !t.done &&
      !t.notified &&
      +taskDate(t) <= now &&
      !data.spaces.some((s) => s.id === t.space && s.archived),
  )
  if (!due.length && !(data.timer?.end && data.timer.end <= now)) return
  const messages = await atomic(async () => {
    const list: string[] = []
    for (const task of due) {
      const t = await db.tasks.get(task.id)
      if (t && !t.notified && !t.done && t.remind && +taskDate(t) <= now) {
        await db.tasks.update(t.id, { notified: true })
        list.push(t.title)
      }
    }
    const timer = await db.timer.get('timer')
    if (timer?.end && timer.end <= now) {
      await db.sessions.add({
        id: uid(),
        space: timer.space,
        minutes: timer.length,
        day: day(new Date(timer.end)),
      })
      await db.timer.clear()
      list.push('Focus complete · ' + timer.length + ' min logged')
    }
    return list
  })
  if (!messages.length) return
  const msg = messages.join(' · ')
  toast(msg)
  if (data.settings.notifications && desktop) {
    desktop.postMessage('alert:' + msg)
    return
  }
  if (
    data.settings.notifications &&
    'Notification' in window &&
    Notification.permission === 'granted'
  ) {
    const reg =
      location.protocol === 'file:' ? undefined : await navigator.serviceWorker?.getRegistration()
    if (reg) await reg.showNotification('Taska', { body: msg, icon: '/192.png' })
    else new Notification('Taska', { body: msg })
  }
}
function Workspace({ data }: { data: Data }) {
  const [page, setPage] = useState(path),
    [modal, open] = useState(shared),
    [drawer, show] = useState(false)
  const [message, toast] = useState(''),
    [now, set] = useState(new Date())
  const { spaces, settings, timer } = data
  useEffect(() => desktop?.postMessage(settings.notifications ? 'on' : 'off'), [settings.notifications])
  function go(p: string) {
    location.hash = p
    setPage(p)
    open(null)
    show(false)
    window.scrollTo(0, 0)
  }
  useEffect(() => {
    const change = () => {
      setPage(path())
      open(null)
      show(false)
      window.scrollTo(0, 0)
    }
    const onError = (e: PromiseRejectionEvent) => {
      toast(e.reason?.message || 'Could not save. Please try again.')
    }
    const sw = (e: MessageEvent) => {
      if (e.data === 'planner') go('planner')
    }
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (!modal && !document.querySelector('dialog[open]')) open({ kind: 'search' })
      }
      if (e.key === 'Escape') show(false)
    }
    const paste = (e: ClipboardEvent) => {
      const files = Array.from(e.clipboardData?.files || [])
      if (!modal && files.length && page !== 'money') {
        e.preventDefault()
        open({ kind: 'resource', space: page.split('/')[1], files })
      }
    }
    window.addEventListener('hashchange', change)
    window.addEventListener('keydown', key)
    window.addEventListener('paste', paste)
    window.addEventListener('unhandledrejection', onError)
    navigator.serviceWorker?.addEventListener('message', sw)
    return () => {
      window.removeEventListener('hashchange', change)
      window.removeEventListener('keydown', key)
      window.removeEventListener('paste', paste)
      window.removeEventListener('unhandledrejection', onError)
      navigator.serviceWorker?.removeEventListener('message', sw)
    }
  }, [modal, page])
  useEffect(() => {
    function update() {
      set(new Date())
      void tick(data, toast)
    }
    update()
    const id = setInterval(update, data.timer ? 1000 : 10000)
    window.addEventListener('focus', update)
    return () => {
      clearInterval(id)
      window.removeEventListener('focus', update)
    }
  }, [data])
  useEffect(() => {
    if (message) {
      const id = setTimeout(() => toast(''), 5500)
      return () => clearTimeout(id)
    }
  }, [message])
  const active = spaces.filter((s) => !s.archived)
  const visible = new Set([...active.map((s) => s.id), 'inbox'])
  const liveTasks = data.tasks.filter((t) => visible.has(t.space)),
    liveResources = data.resources.filter((r) => visible.has(r.space))
  const current = spaces.find((s) => 'space/' + s.id === page)
  const pending = liveTasks.some((t) => t.remind && !t.done && +taskDate(t) <= +now)
  const example = [...data.tasks, ...spaces, ...data.resources].some((s) => s.sample)
  return (
    <ctx.Provider value={{ ...data, active, liveTasks, liveResources, open, go, toast, now, page }}>
      {drawer && <button className="shade" aria-label="Close menu" onClick={() => show(false)} />}
      <aside className={drawer ? 'show' : ''}>
        <div className="brand">
          <img src="/icon.svg" alt="" width="36" />
          Taska
          <button className="icon mobile" onClick={() => show(false)} aria-label="Close navigation">
            <X />
          </button>
        </div>
        <nav>
          {nav.map(([p, label, Icon]) => (
            <button className={page === p ? 'selected' : ''} key={p} onClick={() => go(p)}>
              <Icon size={20} />
              {label}
            </button>
          ))}
        </nav>
        <div className="pinned">
          <div className="split">
            Pinned spaces
            <button
              className="icon"
              aria-label="New learning space"
              onClick={() => {
                show(false)
                open({ kind: 'space' })
              }}
            >
              <Plus size={17} />
            </button>
          </div>
          {active
            .filter((s) => s.pinned)
            .map((s) => (
              <button
                key={s.id}
                className={current === s ? 'selected' : ''}
                onClick={() => go('space/' + s.id)}
              >
                <SpaceIcon s={s} size={16} />
                <span>{s.title}</span>
              </button>
            ))}
        </div>
        <div className="bottom">
          {example && (
            <button
              className="example"
              onClick={() => {
                show(false)
                open({ kind: 'examples' })
              }}
            >
              Example data <ChevronRight size={14} />
            </button>
          )}
          <button
            onClick={() => {
              show(false)
              open({ kind: 'settings' })
            }}
          >
            <Settings size={20} />
            Settings
          </button>
          <button
            className="profile"
            onClick={() => {
              show(false)
              open({ kind: 'settings' })
            }}
          >
            <div className="avatar">{settings.name.slice(0, 1).toUpperCase()}</div>
            <span className="grow">
              <strong>{settings.name}</strong>
              <small>Personal workspace</small>
            </span>
            <Settings2 size={17} />
          </button>
        </div>
      </aside>
      <main inert={drawer}>
        <header className="top">
          <button className="mobile icon" aria-label="Open menu" onClick={() => show(true)}>
            <Menu />
          </button>
          <button className="search" aria-label="Search" onClick={() => open({ kind: 'search' })}>
            <Search size={19} />
            <span>Search anything…</span>
            <kbd>Ctrl K</kbd>
          </button>
          <div className="actions">
            {timer && (
              <button className="text" onClick={() => open({ kind: 'focus' })}>
                <Clock3 size={16} />
                {displayTime(timer)}
              </button>
            )}
            <button
              className="icon bell"
              aria-label="Reminders"
              onClick={() => open({ kind: 'alerts' })}
            >
              <Bell size={21} />
              {pending && <i />}
            </button>
            {page === 'money' ? <div id="money-action" /> : <Add kind="resource" space={current?.id} />}
          </div>
        </header>
        <div className="content">
          <Quote />
          <div key={page} className="route">
            {current ? (
              <SpacePage s={current} />
            ) : page === 'money' ? (
              <Money />
            ) : page === 'spaces' ? (
              <Spaces />
            ) : page === 'planner' ? (
              <Planner />
            ) : page === 'progress' ? (
              <Reports />
            ) : page === 'library' ? (
              <Library />
            ) : (
              <Dashboard />
            )}
          </div>
        </div>
        <nav className="phone-tabs" aria-label="Quick navigation">
          {tabs.map(([dest, label, Icon]) => (
            <button
              key={dest}
              aria-current={page === dest || (current && dest === 'spaces') ? 'page' : undefined}
              onClick={() => go(dest)}
            >
              <Icon size={21} />
              {label}
            </button>
          ))}
        </nav>
      </main>
      {modal && <Dialog key={modal.kind + modal.id} m={modal} />}
      {message && (
        <button className="toast" role="status" onClick={() => toast('')}>
          {message}
          <X size={15} />
        </button>
      )}
    </ctx.Provider>
  )
}
function App() {
  const data = useLiveQuery(readAll)
  return data ? <Workspace data={data} /> : <p className="empty">Opening Taska…</p>
}
class Boundary extends Component<{ children: ReactNode }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? (
      <div className="empty">
        <h2>Couldn’t open your workspace</h2>
        <p>Check that browser storage is available, then reload. Keep site data intact.</p>
        <button className="primary" onClick={() => location.reload()}>
          Reload
        </button>
      </div>
    ) : (
      this.props.children
    )
  }
}
createRoot(document.getElementById('root')!).render(
  <Boundary>
    <App />
  </Boundary>,
)
if (
  !packaged &&
  !desktop &&
  location.protocol !== 'file:' &&
  import.meta.env.PROD &&
  'serviceWorker' in navigator
)
  navigator.serviceWorker.register('/sw.js').catch(console.warn)
