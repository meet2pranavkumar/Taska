import { InstallTaska } from './InstallTaska'
import { phone } from './native'
import { desktop } from './desktop'
import { useEffect, useRef, useState, type ReactNode, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  Bell,
  Check,
  ExternalLink,
  FileUp,
  Plus,
  SquarePen,
  Trash2,
  X,
  Star,
  Download,
  Upload,
  Pause,
  Play,
  TimerReset,
} from 'lucide-react'
import {
  day,
  taskDate,
  uid,
  statuses,
  safeLink,
  taskOrder,
  pad,
  pretty,
  type Task,
  type Space,
  type Resource,
  type Attachment,
} from './model'
import {
  db,
  saveTask,
  saveSpace,
  saveResource,
  validFile,
  backup,
  restore,
  removeSpace,
  removeResource,
  clearExamples,
  atomic,
  checkSpace,
  type Timer,
} from './db'
import {
  useApp,
  SpaceSelect,
  SpaceLabel,
  FileTile,
  Empty,
  TaskRow,
  ResourceRow,
  icons,
  colors,
  theme,
  type Modal,
} from './ui'

function errorText(e: unknown) {
  return e instanceof Error
    ? e.name === 'QuotaExceededError'
      ? 'Storage full. Free some space and try again.'
      : e.message
    : 'Unable to save changes.'
}
function Form({
  save,
  label,
  children,
  onDelete,
}: {
  save: () => Promise<unknown>
  label: string
  children: ReactNode
  onDelete?: () => void
}) {
  const [busy, set] = useState(false),
    [error, fail] = useState('')
  const { open, toast } = useApp()
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    set(true)
    try {
      await save()
      open(null)
      toast('Saved')
      navigator.storage?.persist?.().catch(() => {})
    } catch (e) {
      fail(errorText(e))
      set(false)
    }
  }
  return (
    <form onSubmit={submit}>
      {children}
      {error && (
        <p role="alert" className="danger">
          {error}
        </p>
      )}
      <footer>
        {onDelete && (
          <button className="icon danger" aria-label="Delete" type="button" onClick={onDelete}>
            <Trash2 size={18} />
          </button>
        )}
        <button className="outline" type="button" onClick={() => open(null)}>
          Cancel
        </button>
        <button className="primary" disabled={busy}>
          {busy ? 'Saving…' : label}
        </button>
      </footer>
    </form>
  )
}
function Title({
  value,
  change,
  placeholder,
}: {
  value: string
  change: (v: string) => void
  placeholder: string
}) {
  return (
    <label>
      Title
      <input
        autoFocus
        required
        pattern=".*\S.*"
        maxLength={200}
        value={value}
        onChange={(e) => change(e.target.value)}
        placeholder={placeholder}
      />
    </label>
  )
}
function SpaceForm({ s }: { s?: Space }) {
  const { open } = useApp()
  const [item, set] = useState<Space>(
    () =>
      s || {
        id: uid(),
        title: '',
        icon: 0,
        color: 0,
        pinned: true,
        target: '',
        archived: false,
        description: '',
        updated: 0,
      },
  )
  return (
    <Form
      label={s ? 'Save changes' : 'Create space'}
      save={() => saveSpace({ ...item, title: item.title.trim() })}
      onDelete={s ? () => open({ kind: 'deleteSpace', id: s.id }) : undefined}
    >
      <Title
        value={item.title}
        change={(title) => set({ ...item, title })}
        placeholder="e.g. Learn Spanish"
      />
      <label>
        Description
        <textarea
          rows={2}
          value={item.description}
          onChange={(e) => set({ ...item, description: e.target.value })}
          placeholder="What do you want to achieve?"
        />
      </label>
      <div>Icon</div>
      <div className="picks" style={theme(item.color)}>
        {icons.map((Icon, i) => (
          <button
            key={i}
            type="button"
            aria-label={
              [
                'Code',
                'Design',
                'Chart',
                'Camera',
                'Languages',
                'Book',
                'Art',
                'Globe',
                'Graduation',
                'Music',
                'Fitness',
                'Braces',
              ][i]
            }
            aria-pressed={i === item.icon}
            onClick={() => set({ ...item, icon: i })}
          >
            <Icon size={20} />
          </button>
        ))}
      </div>
      <div>Color</div>
      <div className="picks">
        {colors.map((color, i) => (
          <button
            type="button"
            aria-label={['Purple', 'Orange', 'Green', 'Blue', 'Pink', 'Gold'][i]}
            key={color}
            style={{ background: color, color: 'white' }}
            onClick={() => set({ ...item, color: i })}
          >
            {i === item.color && <Check size={17} />}
          </button>
        ))}
      </div>
      <label>
        Target date
        <input
          type="date"
          max="9999-12-31"
          value={item.target}
          onChange={(e) => set({ ...item, target: e.target.value })}
        />
      </label>
      <label className="inline">
        <input
          type="checkbox"
          checked={item.pinned}
          onChange={(e) => set({ ...item, pinned: e.target.checked })}
        />
        Pin to sidebar
      </label>
    </Form>
  )
}
function newTask(space: string, due: string, resource = '', title = ''): Task {
  return {
    id: uid(),
    title,
    space,
    due,
    time: '',
    resource,
    remind: false,
    notified: false,
    done: '',
    updated: 0,
  }
}
function Schedule({ t, set }: { t: Task; set: (t: Task) => void }) {
  return (
    <>
      <div className="pair">
        <label>
          Date
          <input
            type="date"
            max="9999-12-31"
            required={t.remind || !!t.time}
            value={t.due}
            onChange={(e) => set({ ...t, due: e.target.value })}
          />
        </label>
        <label>
          Time
          <input
            type="time"
            required={t.remind}
            value={t.time}
            onChange={(e) => set({ ...t, time: e.target.value })}
          />
        </label>
      </div>
      <label className="inline">
        <input
          type="checkbox"
          checked={t.remind}
          onChange={(e) => set({ ...t, remind: e.target.checked })}
        />
        <Bell size={15} />
        Remind me at this time
      </label>
      {t.remind && (
        <small>
          {desktop
            ? 'Enable notifications in Settings to receive tray alerts. For reminders after quitting, export your planner to a calendar.'
            : 'Keep Taska open for alerts. For reminders when closed, export your planner to a calendar.'}
        </small>
      )}
    </>
  )
}
function TaskForm({ m, t }: { m: Modal; t?: Task }) {
  const { resources, active, open } = useApp()
  const [item, set] = useState(
    () =>
      t ||
      newTask(
        m.space || active[0]?.id || 'inbox',
        m.due || day(),
        m.resource,
        resources.find((r) => r.id === m.resource)?.title,
      ),
  )
  async function save() {
    const changed = !t || t.due !== item.due || t.time !== item.time || t.remind !== item.remind
    if (changed && item.remind && !item.done && +taskDate(item) <= Date.now())
      throw Error('Choose a future reminder time.')
    await saveTask({ ...item, title: item.title.trim(), notified: changed ? false : item.notified })
  }
  return (
    <Form
      save={save}
      label={t ? 'Save changes' : 'Add task'}
      onDelete={t ? () => open({ kind: 'deleteTask', id: t.id }) : undefined}
    >
      <Title
        value={item.title}
        change={(title) => set({ ...item, title })}
        placeholder="What’s your next step?"
      />
      <label>
        Learning space
        <SpaceSelect value={item.space} change={(space) => set({ ...item, space, resource: '' })} />
      </label>
      <label>
        Linked resource
        <select value={item.resource} onChange={(e) => set({ ...item, resource: e.target.value })}>
          <option value="">None</option>
          {resources
            .filter((r) => r.space === item.space)
            .map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
        </select>
      </label>
      {item.resource && (
        <button
          type="button"
          className="text"
          onClick={() => open({ kind: 'view', id: item.resource })}
        >
          View resource <ExternalLink size={15} />
        </button>
      )}
      <Schedule t={item} set={set} />
      {t && (
        <label className="inline">
          <input
            type="checkbox"
            checked={!!item.done}
            onChange={(e) => set({ ...item, done: e.target.checked ? day() : '', notified: false })}
          />
          Completed
        </label>
      )}
    </Form>
  )
}
function useFiles(ids: string[]) {
  return (
    useLiveQuery(
      async () => (await db.files.bulkGet(ids)).filter((f): f is Attachment => !!f),
      [ids.join(',')],
    ) || []
  )
}
function updateStatus(r: Resource, status: Resource['status']): Resource {
  return { ...r, status, studied: status === 'Completed' || status === 'Revised' ? day() : '' }
}
function ResourceForm({ m, r }: { m: Modal; r?: Resource }) {
  const { open } = useApp()
  const [item, set] = useState<Resource>(
    () =>
      r || {
        id: uid(),
        title: '',
        url: '',
        space: m.space || 'inbox',
        notes: '',
        favorite: false,
        status: 'Saved',
        files: [],
        studied: '',
        updated: 0,
        tags: [],
        ...m.share,
      },
  )
  const [tags, tag] = useState(item.tags.join(', '))
  const [extra, add] = useState<Attachment[]>([])
  const [warning, warn] = useState('')
  const files = useFiles(item.files)
  const [task, schedule] = useState<Task>()
  function attach(list: File[]) {
    const good = list.filter(validFile)
    warn(
      good.length !== list.length
        ? 'Some files were skipped. Choose images or PDFs up to 20 MB each.'
        : '',
    )
    if (!good.length) return
    add((old) => [
      ...old,
      ...good.map((blob) => ({ id: uid(), name: blob.name.slice(-200) || 'Screenshot', blob })),
    ])
    set((old) =>
      old.title ? old : { ...old, title: good[0].name.replace(/\.[^.]+$/, '').slice(0, 200) },
    )
  }
  useEffect(() => {
    if (m.files) attach(m.files)
    const paste = (e: ClipboardEvent) => {
      const list = Array.from(e.clipboardData?.files || [])
      if (list.length) {
        e.preventDefault()
        attach(list)
      }
    }
    window.addEventListener('paste', paste)
    return () => window.removeEventListener('paste', paste)
  }, [])
  async function save() {
    const url = item.url.trim()
    if (url && !safeLink(url))
      throw Error('Use a full http or https link without embedded credentials.')
    if (!url && !item.notes.trim() && !item.files.length && !extra.length)
      throw Error('Add a link, a note or a file to save.')
    if (task?.remind && +taskDate(task) <= Date.now()) throw Error('Choose a future time.')
    await saveResource(
      {
        ...item,
        title: item.title.trim(),
        url,
        tags: [
          ...new Set(
            tags
              .split(',')
              .map((t) => t.trim())
              .filter(Boolean),
          ),
        ],
        files: [...item.files, ...extra.map((f) => f.id)],
      },
      extra,
      task ? { ...task, space: item.space, title: task.title.trim() || item.title.trim() } : undefined,
    )
  }
  return (
    <Form
      label={r ? 'Save changes' : 'Save resource'}
      save={save}
      onDelete={r ? () => open({ kind: 'deleteResource', id: r.id }) : undefined}
    >
      <Title
        value={item.title}
        change={(title) => set({ ...item, title })}
        placeholder="Give your resource a name"
      />
      <div className="pair">
        <label>
          Learning space
          <SpaceSelect value={item.space} change={(space) => set({ ...item, space })} />
        </label>
        <label>
          Status
          <select
            value={item.status}
            onChange={(e) => set(updateStatus(item, e.target.value as Resource['status']))}
          >
            {statuses.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
      </div>
      <label>
        Link
        <input
          value={item.url}
          inputMode="url"
          onChange={(e) => set({ ...item, url: e.target.value })}
          onBlur={() => {
            if (!item.title && safeLink(item.url))
              set({ ...item, title: new URL(item.url).hostname.slice(0, 200) })
          }}
          placeholder="https://…"
        />
      </label>
      <label
        className="drop"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          attach(Array.from(e.dataTransfer.files))
        }}
      >
        <FileUp size={23} />
        Upload or paste screenshots<small>PNG, JPG, GIF, WebP or PDF · 20 MB each</small>
        <input
          type="file"
          multiple
          accept="image/png,image/jpeg,image/gif,image/webp,application/pdf"
          onChange={(e) => {
            attach(Array.from(e.target.files || []))
            e.target.value = ''
          }}
        />
      </label>
      {warning && (
        <small role="alert" className="danger">
          {warning}
        </small>
      )}
      {[...files, ...extra].map((f) => (
        <FileTile
          key={f.id}
          file={f}
          remove={() => {
            add(extra.filter((a) => a.id !== f.id))
            set({ ...item, files: item.files.filter((id) => id !== f.id) })
          }}
        />
      ))}
      <label>
        Notes
        <textarea
          rows={3}
          value={item.notes}
          onChange={(e) => set({ ...item, notes: e.target.value })}
          placeholder="Add your takeaways or code snippets…"
        />
      </label>
      <label>
        Tags
        <input value={tags} onChange={(e) => tag(e.target.value)} placeholder="Separate with commas" />
      </label>
      <label className="inline">
        <input
          type="checkbox"
          checked={!!task}
          onChange={(e) =>
            schedule(
              e.target.checked ? { ...newTask(item.space, day(), item.id), remind: true } : undefined,
            )
          }
        />
        Schedule a study task
      </label>
      {task && (
        <>
          <label>
            Next step
            <input
              value={task.title}
              maxLength={200}
              onChange={(e) => schedule({ ...task, title: e.target.value })}
              placeholder={item.title}
            />
          </label>
          <Schedule t={task} set={schedule} />
        </>
      )}
    </Form>
  )
}
function ResourceView({ r }: { r: Resource }) {
  const { open, tasks } = useApp()
  const files = useFiles(r.files)
  return (
    <div className="stack">
      <div className="split">
        <SpaceLabel id={r.space} />
        <button
          className={'icon ' + (r.favorite ? 'gold' : '')}
          aria-label="Favorite"
          onClick={() => saveResource({ ...r, favorite: !r.favorite })}
        >
          <Star size={20} fill={r.favorite ? 'currentColor' : 'none'} />
        </button>
      </div>
      {r.url && (
        <a href={r.url} target="_blank" rel="noopener noreferrer" className="text">
          <ExternalLink size={17} />
          {r.url}
        </a>
      )}
      {files.map((f) => (
        <FileTile file={f} key={f.id} />
      ))}
      {r.notes && <div className="notes">{r.notes}</div>}
      <div className="inline wrap">
        {r.tags.map((tag) => (
          <span key={tag} className="badge">
            {tag}
          </span>
        ))}
      </div>
      <label>
        Status
        <select
          value={r.status}
          onChange={(e) => saveResource(updateStatus(r, e.target.value as Resource['status']))}
        >
          {statuses.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      {r.studied && <small>Studied {pretty(r.studied, true)}</small>}
      <div>
        <b>Linked tasks</b>
        {tasks
          .filter((t) => t.resource === r.id)
          .sort(taskOrder)
          .map((t) => (
            <TaskRow t={t} key={t.id} />
          ))}
      </div>
      <footer>
        <button className="outline" onClick={() => open({ kind: 'resource', id: r.id })}>
          <SquarePen size={16} />
          Edit
        </button>
        <button
          className="primary"
          onClick={() => open({ kind: 'task', space: r.space, resource: r.id })}
        >
          <Plus size={17} />
          Add task
        </button>
      </footer>
    </div>
  )
}
function Settings() {
  const { settings, open, spaces, tasks, resources, toast } = useApp()
  const [name, set] = useState(settings.name)
  const [msg, message] = useState('')
  async function notify() {
    if (
      !desktop &&
      !settings.notifications &&
      (!('Notification' in window) || (await Notification.requestPermission()) !== 'granted')
    ) {
      message('Notifications are unavailable or blocked. Check your browser settings.')
      return
    }
    await db.prefs.update('settings', { notifications: !settings.notifications })
  }
  return (
    <div className="stack">
      <label>
        Display name
        <input maxLength={50} value={name} onChange={(e) => set(e.target.value)} />
      </label>
      <button
        className="outline"
        disabled={!name.trim() || name.trim() === settings.name}
        onClick={async () => {
          await db.prefs.update('settings', { name: name.trim() })
          toast('Name updated')
          message('Name updated.')
        }}
      >
        Save name
      </button>
      <InstallTaska />
      <b>Reminders</b>
      <small>
        {phone
          ? 'Reminders appear while Taska is open. Export your planner to your phone calendar for alerts when closed.'
          : desktop
            ? 'Enable notifications to keep Taska running in the system tray when you close its window. Right-click the tray icon to quit. After a restart, open Taska again.'
            : 'In-app reminders run while Taska is open. Allow browser notifications for desktop alerts. Export scheduled tasks from Planner for your calendar.'}
      </small>
      {!phone && (
        <button className="outline" onClick={notify}>
          <Bell size={16} />
          {settings.notifications ? 'Turn off' : 'Enable'} notifications
        </button>
      )}
      <b>Local storage</b>
      <small>
        {phone
          ? 'Data is stored inside this app. Export a backup before uninstalling or changing phones.'
          : desktop
            ? 'Data lives in your local Windows profile on this computer.'
            : 'Data lives in this browser profile. Clearing site data or changing the app address can make it unavailable.'}{' '}
        Backups include attachments and all money records. They are unencrypted. Keep them private.
      </small>
      <div className="pair">
        <button
          className="outline"
          onClick={async () => {
            try {
              message('Preparing backup…')
              await backup()
              message(
                phone
                  ? 'Choose a location on this phone for the backup.'
                  : 'Backup prepared. Check your downloads.',
              )
            } catch (e) {
              message(errorText(e))
            }
          }}
        >
          <Download size={16} />
          Back up
        </button>
        <label className="outline upload">
          <Upload size={16} />
          Restore
          <input
            type="file"
            accept=".json"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) open({ kind: 'restore', file })
            }}
          />
        </label>
      </div>
      {[...spaces, ...tasks, ...resources].some((i) => i.sample) && (
        <button className="outline danger" onClick={() => open({ kind: 'examples' })}>
          Remove example data
        </button>
      )}
      {msg && <small role="status">{msg}</small>}
    </div>
  )
}
function SearchPanel() {
  const { spaces, resources, tasks, go } = useApp()
  const [q, set] = useState('')
  const has = (...list: string[]) => list.join(' ').toLowerCase().includes(q.trim().toLowerCase())
  const ss = spaces.filter((s) => has(s.title, s.description)),
    rs = resources.filter((r) => has(r.title, r.notes, r.url, ...r.tags)),
    ts = tasks.filter((t) => has(t.title))
  return (
    <div className="stack">
      <input
        autoFocus
        type="search"
        placeholder="Find spaces, tasks, links, notes or tags…"
        value={q}
        onChange={(e) => set(e.target.value)}
      />
      {!!ss.length && (
        <div>
          <b>Spaces</b>
          {ss.map((s) => (
            <button key={s.id} className="row searchitem" onClick={() => go('space/' + s.id)}>
              {s.title}
              {s.archived ? ' (Archived)' : ''}
            </button>
          ))}
        </div>
      )}
      {!!rs.length && (
        <div>
          <b>Resources</b>
          {rs.map((r) => (
            <ResourceRow key={r.id} r={r} />
          ))}
        </div>
      )}
      {!!ts.length && (
        <div>
          <b>Tasks</b>
          {ts.sort(taskOrder).map((t) => (
            <TaskRow key={t.id} t={t} />
          ))}
        </div>
      )}
      {!ss.length && !rs.length && !ts.length && <Empty text="No results found." />}
    </div>
  )
}
export const seconds = (timer: Timer) =>
  timer.end ? Math.max(0, Math.ceil((timer.end - Date.now()) / 1000)) : timer.remaining
export const displayTime = (timer: Timer) =>
  pad(Math.floor(seconds(timer) / 60)) + ':' + pad(seconds(timer) % 60)
function Focus({ m }: { m: Modal }) {
  const { active, timer, open, toast } = useApp()
  const [space, change] = useState(m.space || active[0]?.id || 'inbox')
  const [minutes, set] = useState('25'),
    [date, pick] = useState(day())
  const log = m.kind === 'log'
  async function save() {
    await atomic(async () => {
      await checkSpace(space)
      if (log) await db.sessions.add({ space, day: date, minutes: +minutes, id: uid() })
      else
        await db.timer.add({
          id: 'timer',
          space,
          length: +minutes,
          end: Date.now() + Number(minutes) * 60000,
          remaining: 0,
        })
    })
  }
  if (!log && timer)
    return (
      <div className="stack center">
        <SpaceLabel id={timer.space} />
        <h1 className="time">{displayTime(timer)}</h1>
        <small>
          Time is logged automatically when the countdown finishes. You can close this panel.
        </small>
        <div className="inline">
          <button
            className="outline"
            onClick={async () => {
              if (!confirm('Discard this session without logging it?')) return
              await db.timer.clear()
              open(null)
              toast('Session discarded')
            }}
          >
            <TimerReset size={16} />
            Discard
          </button>
          <button
            className="primary"
            onClick={() =>
              db.timer.update(
                timer.id,
                timer.end
                  ? { remaining: seconds(timer), end: 0 }
                  : { end: Date.now() + timer.remaining * 1000 },
              )
            }
          >
            {timer.end ? <Pause size={15} /> : <Play size={15} />}
            {timer.end ? 'Pause' : 'Resume'}
          </button>
        </div>
      </div>
    )
  return (
    <Form save={save} label={log ? 'Log time' : 'Start timer'}>
      <label>
        Learning space
        <SpaceSelect value={space} change={change} />
      </label>
      {log && (
        <label>
          Session date
          <input type="date" required value={date} max={day()} onChange={(e) => pick(e.target.value)} />
        </label>
      )}
      <label>
        Duration in minutes
        <input
          type="number"
          min={1}
          max={1440}
          required
          value={minutes}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <div className="inline">
        {[15, 25, 45, 60].map((n) => (
          <button key={n} className="outline" type="button" onClick={() => set(String(n))}>
            {n}m
          </button>
        ))}
      </div>
    </Form>
  )
}
function Confirm({ m, s, r, t }: { m: Modal; s?: Space; r?: Resource; t?: Task }) {
  const { open, go, toast } = useApp()
  const [busy, set] = useState(false),
    [error, fail] = useState('')
  const action = m.kind === 'restore' ? 'Restore' : m.kind === 'examples' ? 'Remove examples' : 'Delete'
  async function commit() {
    set(true)
    try {
      if (m.kind === 'restore') await restore(m.file!)
      else if (m.kind === 'examples') await clearExamples()
      else if (s) await removeSpace(s)
      else if (r) await removeResource(r)
      else if (t) await db.tasks.delete(t.id)
      if (s || !m.id) go('dashboard')
      open(null)
      toast(action === 'Restore' ? 'Backup restored' : 'Removed')
    } catch (e) {
      fail(errorText(e))
      set(false)
    }
  }
  return (
    <>
      <p>
        {m.kind === 'restore'
          ? 'This replaces your learning data, attachments and running timer. Version 2 backups also replace all money records. Older backups leave money records untouched. Back up first.'
          : m.kind === 'examples'
            ? 'Remove untouched example tasks, resources and spaces? Edited items and spaces containing your work will stay.'
            : s
              ? 'Delete “' + s.title + '” and all its resources, tasks, files and session history?'
              : r
                ? 'Delete “' + r.title + '” and its attachments? Linked tasks will remain.'
                : 'Delete “' + t?.title + '”?'}
      </p>
      <p className="danger">{error || 'This cannot be undone.'}</p>
      <footer>
        <button className="outline" disabled={busy} onClick={() => open(null)}>
          Cancel
        </button>
        <button disabled={busy} className="primary destructive" onClick={commit}>
          {busy ? 'Working…' : action}
        </button>
      </footer>
    </>
  )
}
export function Dialog({ m }: { m: Modal }) {
  const { spaces, resources, tasks, open, liveTasks } = useApp()
  const ref = useRef<HTMLDialogElement>(null)
  const s = spaces.find((s) => s.id === m.id),
    r = resources.find((r) => r.id === m.id),
    t = tasks.find((t) => t.id === m.id)
  const titles = {
    task: t ? 'Edit task' : 'Add task',
    space: s ? 'Edit space' : 'New learning space',
    resource: r ? 'Edit resource' : 'Add resource',
    view: r?.title,
    settings: 'Settings',
    search: 'Search',
    focus: 'Focus session',
    log: 'Log study time',
    alerts: 'Reminders',
    examples: 'Remove examples?',
    restore: 'Restore backup?',
    deleteSpace: 'Delete space?',
    deleteResource: 'Delete resource?',
    deleteTask: 'Delete task?',
  }
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    el.querySelector<HTMLInputElement>('input:not([type=file])')?.focus({ preventScroll: true })
    return () => el.close()
  }, [])
  const list = liveTasks.filter((t) => t.remind && !t.done).sort(taskOrder)
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault()
        open(null)
      }}
    >
      <header className="section">
        <h2 id="dialog-title">{titles[m.kind]}</h2>
        <button aria-label="Close" className="icon" onClick={() => open(null)}>
          <X size={20} />
        </button>
      </header>
      {m.id && !s && !r && !t ? (
        <p>This item is no longer available.</p>
      ) : m.kind === 'task' ? (
        <TaskForm m={m} t={t} />
      ) : m.kind === 'resource' ? (
        <ResourceForm m={m} r={r} />
      ) : m.kind === 'view' && r ? (
        <ResourceView r={r} />
      ) : m.kind === 'space' ? (
        <SpaceForm s={s} />
      ) : m.kind === 'settings' ? (
        <Settings />
      ) : m.kind === 'search' ? (
        <SearchPanel />
      ) : m.kind === 'focus' || m.kind === 'log' ? (
        <Focus m={m} />
      ) : m.kind === 'alerts' ? (
        <>
          {list.map((t) => (
            <div key={t.id}>
              <TaskRow t={t} />
              {+taskDate(t) <= Date.now() && (
                <button
                  className="text"
                  onClick={() => {
                    const d = new Date(Date.now() + 600000)
                    void saveTask({
                      ...t,
                      due: day(d),
                      time: d.toTimeString().slice(0, 5),
                      notified: false,
                    })
                  }}
                >
                  Snooze 10 min
                </button>
              )}
            </div>
          ))}
          {!list.length && (
            <Empty text="No reminders scheduled. Enable a reminder when adding a task." />
          )}
          <footer>
            <button className="primary" onClick={() => open({ kind: 'task' })}>
              Add task
            </button>
          </footer>
        </>
      ) : (
        <Confirm m={m} s={s} r={r} t={t} />
      )}
    </dialog>
  )
}
