import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type CSSProperties,
} from 'react'
import {
  ArrowRight,
  BookOpen,
  Braces,
  Camera,
  ChartNoAxesColumn,
  Check,
  Clock3,
  CodeXml,
  Ellipsis,
  FileText,
  Globe2,
  GraduationCap,
  Image,
  Inbox,
  Languages,
  Link,
  Music,
  Palette,
  PenTool,
  Plus,
  Star,
  Trash2,
  X,
  Bell,
  NotebookPen,
  Dumbbell,
  SquarePen,
  Archive,
  Pin,
  PinOff,
  ArchiveRestore,
} from 'lucide-react'
import {
  day,
  clock,
  pretty,
  progress,
  type Task,
  type Resource,
  type Space,
  type Attachment,
} from './model'
import { db, saveSpace, saveTask, saveResource, type Data } from './db'
export type Modal = {
  kind:
    | 'space'
    | 'task'
    | 'resource'
    | 'view'
    | 'focus'
    | 'settings'
    | 'search'
    | 'alerts'
    | 'log'
    | 'examples'
    | 'restore'
    | 'deleteSpace'
    | 'deleteResource'
    | 'deleteTask'
  space?: string
  id?: string
  resource?: string
  due?: string
  file?: File
  share?: { title: string; url: string; notes: string }
  files?: File[]
}
export const ctx = createContext(
  {} as Data & {
    open: (m: Modal | null) => void
    go: (path: string) => void
    toast: (msg: string) => void
    now: Date
    page: string
    active: Space[]
    liveTasks: Task[]
    liveResources: Resource[]
  },
)
export const useApp = () => useContext(ctx)
export const icons = [
  CodeXml,
  PenTool,
  ChartNoAxesColumn,
  Camera,
  Languages,
  BookOpen,
  Palette,
  Globe2,
  GraduationCap,
  Music,
  Dumbbell,
  Braces,
]
export const colors = ['#7355e8', '#ee8053', '#17a88e', '#4488df', '#cf5788', '#c2891a']
export const theme = (color = 0) => ({ '--accent': colors[color] }) as CSSProperties
export const plural = (n: number, word: string) => n + ' ' + word + (n === 1 ? '' : 's')
export function SpaceIcon({ s, size = 22 }: { s?: Space; size?: number }) {
  const Icon = s ? icons[s.icon] : Inbox
  return (
    <span className="spaceicon" style={theme(s?.color)}>
      <Icon size={size} strokeWidth={2.1} />
    </span>
  )
}
export function SpaceLabel({ id }: { id: string }) {
  const s = useApp().spaces.find((s) => s.id === id)
  return (
    <span className="label">
      <i className="dot" style={theme(s?.color)} />
      {s?.title || 'Inbox'}
    </span>
  )
}
export function Empty({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <BookOpen size={28} />
      <p>{text}</p>
      {children}
    </div>
  )
}
export function More({ to }: { to: string }) {
  const { go } = useApp()
  return (
    <button className="text" onClick={() => go(to)}>
      View all <ArrowRight size={16} />
    </button>
  )
}
export function Section({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="section">
      <h2>{title}</h2>
      {children}
    </div>
  )
}
export function Add({
  kind,
  space,
  due,
}: {
  kind: 'resource' | 'task' | 'space'
  space?: string
  due?: string
}) {
  const { open } = useApp()
  return (
    <button className="primary" onClick={() => open({ kind, space, due })}>
      <Plus size={18} />
      {kind === 'space' ? 'New space' : 'Add ' + kind}
    </button>
  )
}
export function Bar({ pct }: { pct: number }) {
  return (
    <div className="bar" role="progressbar" aria-label="Tasks completed" aria-valuenow={pct}>
      <div style={{ width: pct + '%' }} />
    </div>
  )
}
export function SpaceCard({ s }: { s: Space }) {
  const { open, resources, tasks, go } = useApp()
  const { done, total, pct } = progress(tasks.filter((t) => t.space === s.id))
  const [show, set] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!show) return
    const hide = (e: Event) => {
      if (!ref.current?.contains(e.target as Node)) set(false)
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') set(false)
    }
    document.addEventListener('pointerdown', hide)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', hide)
      document.removeEventListener('keydown', esc)
    }
  }, [show])
  function handle(fn: () => unknown) {
    set(false)
    fn()
  }
  return (
    <article className="panel card" style={theme(s.color)}>
      <button className="cardmain" onClick={() => go('space/' + s.id)}>
        <SpaceIcon s={s} size={25} />
        <strong>{s.title}</strong>
        <span>
          {plural(resources.filter((r) => r.space === s.id).length, 'resource')}
          {s.target ? ' · ' + pretty(s.target) : ''}
        </span>
        <div className="split">
          <span>
            {done} of {total} tasks
          </span>
          <b>{pct}%</b>
        </div>
        <Bar pct={pct} />
      </button>
      <div className="menu" ref={ref}>
        <button
          className="icon"
          aria-expanded={show}
          aria-label={'Options for ' + s.title}
          onClick={() => set(!show)}
        >
          <Ellipsis size={20} />
        </button>
        {show && (
          <div className="popup">
            <button onClick={() => handle(() => open({ kind: 'space', id: s.id }))}>
              <SquarePen />
              Edit space
            </button>
            <button onClick={() => handle(() => saveSpace({ ...s, pinned: !s.pinned }))}>
              {s.pinned ? <PinOff /> : <Pin />}
              {s.pinned ? 'Unpin' : 'Pin to sidebar'}
            </button>
            <button onClick={() => handle(() => saveSpace({ ...s, archived: !s.archived }))}>
              {s.archived ? <ArchiveRestore /> : <Archive />}
              {s.archived ? 'Restore' : 'Archive'}
            </button>
            <button
              className="danger"
              onClick={() => handle(() => open({ kind: 'deleteSpace', id: s.id }))}
            >
              <Trash2 />
              Delete
            </button>
          </div>
        )}
      </div>
    </article>
  )
}
export function TaskRow({ t, short = false }: { t: Task; short?: boolean }) {
  const { open, now, toast } = useApp()
  const late = t.due && t.due < day(now) && !t.done
  return (
    <div className={'row task ' + (t.done ? 'checked' : '')}>
      <button
        role="checkbox"
        aria-checked={!!t.done}
        aria-label={t.title}
        className="check"
        onClick={async () => {
          await saveTask({ ...t, done: t.done ? '' : day(), notified: false })
          toast(t.done ? 'Task reopened' : 'Task completed')
        }}
      >
        {t.done && <Check size={14} />}
      </button>
      <button className="rowbody" onClick={() => open({ kind: 'task', id: t.id })}>
        <span className="grow">
          <strong>{t.title}</strong>
          <SpaceLabel id={t.space} />
        </span>
        <small className={late ? 'danger' : ''}>
          {t.remind ? <Bell size={14} /> : t.time ? <Clock3 size={14} /> : null}
          {!short && pretty(t.due)} {clock(t.time)}
        </small>
      </button>
    </div>
  )
}
export function kind(r: Resource) {
  if (r.url) {
    const host = new URL(r.url).hostname.replace(/^www\./, '')
    if (['youtube.com', 'youtu.be', 'm.youtube.com'].includes(host)) return 'Video'
    return 'Link'
  }
  return r.files.length ? 'Attachment' : 'Note'
}
function ResourceIcon({ r }: { r: Resource }) {
  const type = kind(r)
  if (type === 'Video')
    return (
      <span className="rtype video">
        <svg viewBox="0 0 28 20" width="24">
          <rect fill="#fb3235" width="28" height="20" rx="6" />
          <path fill="white" d="M11 5l8 5-8 5z" />
        </svg>
      </span>
    )
  if (r.url && new URL(r.url).hostname.endsWith('figma.com'))
    return (
      <span className="rtype figma">
        <svg width="16" viewBox="0 0 20 30">
          <path fill="#f24e1e" d="M10 0H5a5 5 0 000 10h5z" />
          <path fill="#ff7262" d="M10 0h5a5 5 0 010 10h-5z" />
          <circle cx="15" cy="15" r="5" fill="#1abcfe" />
          <path fill="#a259ff" d="M10 10H5a5 5 0 000 10h5z" />
          <path fill="#0acf83" d="M10 20H5a5 5 0 105 5z" />
        </svg>
      </span>
    )
  return (
    <span className={'rtype ' + type}>
      {type === 'Note' ? <NotebookPen /> : type === 'Link' ? <Link /> : <Image />}
    </span>
  )
}
export function ResourceRow({ r, short = false }: { r: Resource; short?: boolean }) {
  const { open } = useApp()
  return (
    <div className="row resource">
      <button className="rowbody" onClick={() => open({ kind: 'view', id: r.id })}>
        <ResourceIcon r={r} />
        <span className="grow">
          <strong>{r.title}</strong>
          <SpaceLabel id={r.space} />
        </span>
        {short ? (
          <small>
            {Date.now() - r.updated < 60000
              ? 'Just now'
              : day(new Date(r.updated)) === day()
                ? clock(new Date(r.updated).toTimeString().slice(0, 5))
                : pretty(day(new Date(r.updated)))}
          </small>
        ) : (
          <span className="badge">{r.status}</span>
        )}
      </button>
      {!short && (
        <button
          className={'icon ' + (r.favorite ? 'gold' : '')}
          aria-label={'Favorite ' + r.title}
          aria-pressed={r.favorite}
          onClick={() => saveResource({ ...r, favorite: !r.favorite })}
        >
          <Star size={18} fill={r.favorite ? 'currentColor' : 'none'} />
        </button>
      )}
    </div>
  )
}
export function FileTile({ file, remove }: { file: Attachment; remove?: () => void }) {
  const [url, set] = useState('')
  const preview = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const u = URL.createObjectURL(file.blob)
    set(u)
    return () => URL.revokeObjectURL(u)
  }, [file.blob])
  const pdf = file.blob.type === 'application/pdf'
  return (
    <div className="file">
      {!pdf && !remove && (
        <>
          <button className="preview" type="button" onClick={() => preview.current?.showModal()}>
            <img src={url} alt={file.name} />
          </button>
          <dialog className="lightbox" ref={preview} onCancel={(e) => e.stopPropagation()}>
            <header className="section">
              <a href={url} download={file.name}>
                Download image
              </a>
              <button
                className="icon"
                type="button"
                aria-label="Close preview"
                onClick={() => preview.current?.close()}
              >
                <X />
              </button>
            </header>
            <img src={url} alt={file.name} />
          </dialog>
        </>
      )}
      <a href={url} download={file.name}>
        {pdf ? <FileText /> : remove ? <img src={url} alt="" /> : null}
        <span>
          {!remove ? 'Download · ' : ''}
          {file.name}
        </span>
      </a>
      {remove && (
        <button type="button" className="icon" aria-label="Remove attachment" onClick={remove}>
          <X size={16} />
        </button>
      )}
    </div>
  )
}
export function SpaceSelect({
  value,
  change,
  all = false,
}: {
  value: string
  change: (id: string) => void
  all?: boolean
}) {
  const { spaces } = useApp()
  return (
    <select aria-label="Learning space" value={value} onChange={(e) => change(e.target.value)}>
      {all && <option value="">All spaces</option>}
      <option value="inbox">Inbox</option>
      {spaces
        .filter((s) => !s.archived || s.id === value)
        .map((s) => (
          <option key={s.id} value={s.id}>
            {s.title}
          </option>
        ))}
    </select>
  )
}
