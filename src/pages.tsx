import { useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  Play,
  Plus,
  Search,
  SquarePen,
  Star,
  Timer,
  Trash2,
} from 'lucide-react'
import { day, pretty, taskOrder, progress, calendar, statuses, type Space } from './model'
import { db, download } from './db'
import {
  useApp,
  TaskRow,
  ResourceRow,
  SpaceCard,
  SpaceSelect,
  SpaceIcon,
  Empty,
  Section,
  More,
  Add,
  plural,
  Bar,
  theme,
  kind,
} from './ui'

export function Dashboard() {
  const { active, liveResources, liveTasks, settings, now, open, go, timer } = useApp()
  const hour = now.getHours()
  const tasks = liveTasks.filter((t) => t.due === day(now)).sort(taskOrder)
  const left = tasks.filter((t) => !t.done).length
  const overdue = liveTasks.filter((t) => !t.done && t.due && t.due < day(now)).length
  return (
    <>
      <div className="hero">
        <div className="date">
          <CalendarDays size={16} />
          {now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
        </div>
        <h1>
          Good {hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'},{' '}
          {settings.name.split(' ')[0]}!
        </h1>
        <p>
          {left ? (
            <>
              You have <b>{plural(left, 'task')}</b> left for today.
            </>
          ) : tasks.length ? (
            'All done for today. Great work!'
          ) : (
            'What would you like to learn today?'
          )}
        </p>
        <button
          className="primary"
          onClick={() => open({ kind: 'focus', space: tasks[0]?.space || active[0]?.id })}
        >
          <Play size={15} fill="currentColor" />
          {timer ? 'View session' : 'Start focus'}
        </button>
      </div>
      <section>
        <Section title="Learning spaces">
          {active.length ? <More to="spaces" /> : <Add kind="space" />}
        </Section>
        <div className="grid">
          {active.slice(0, 3).map((s) => (
            <SpaceCard key={s.id} s={s} />
          ))}
        </div>
        {!active.length && (
          <div className="panel">
            <Empty text="Create a space for a skill or subject to start tracking your work." />
          </div>
        )}
      </section>
      <div className="columns">
        <section className="panel list">
          <Section title="Today’s tasks">
            <button className="icon" aria-label="Add task" onClick={() => open({ kind: 'task' })}>
              <Plus size={21} />
            </button>
          </Section>
          {overdue > 0 && (
            <button className="text danger" onClick={() => go('planner')}>
              {overdue} overdue <ArrowRight size={14} />
            </button>
          )}
          {tasks.slice(0, 5).map((t) => (
            <TaskRow key={t.id} t={t} short />
          ))}
          {!tasks.length && (
            <Empty text="No tasks planned for today.">
              <Add kind="task" />
            </Empty>
          )}
          <button className="text lower" onClick={() => go('planner')}>
            Open planner <ArrowRight size={15} />
          </button>
        </section>
        <section className="panel list">
          <Section title="Recent resources">
            <More to="library" />
          </Section>
          {liveResources.slice(0, 4).map((r) => (
            <ResourceRow key={r.id} r={r} short />
          ))}
          {!liveResources.length && (
            <Empty text="Add a link, note or screenshot.">
              <Add kind="resource" />
            </Empty>
          )}
        </section>
      </div>
    </>
  )
}
function Filter({ q, set }: { q: string; set: (v: string) => void }) {
  return (
    <label className="filter">
      <Search size={18} />
      <input type="search" placeholder="Search…" value={q} onChange={(e) => set(e.target.value)} />
    </label>
  )
}
export function Spaces() {
  const { spaces } = useApp()
  const [archive, set] = useState(false),
    [q, query] = useState('')
  const list = spaces.filter(
    (s) =>
      s.archived === archive && (s.title + ' ' + s.description).toLowerCase().includes(q.toLowerCase()),
  )
  return (
    <>
      <div className="section">
        <h1>Learning spaces</h1>
        <Add kind="space" />
      </div>
      <div className="tools">
        <Filter q={q} set={query} />
        <select value={+archive} onChange={(e) => set(!!Number(e.target.value))}>
          <option value={0}>Active spaces</option>
          <option value={1}>Archived spaces</option>
        </select>
      </div>
      <div className="grid">
        {list.map((s) => (
          <SpaceCard key={s.id} s={s} />
        ))}
      </div>
      {!list.length && <Empty text="No spaces here yet." />}
    </>
  )
}
export function SpacePage({ s }: { s: Space }) {
  const { tasks, resources, open, go } = useApp()
  const [tab, set] = useState('Resources')
  const list = tasks.filter((t) => t.space === s.id).sort(taskOrder)
  const { done, total, pct } = progress(list)
  return (
    <>
      <button className="text" onClick={() => go('spaces')}>
        <ArrowLeft size={17} />
        Learning spaces
      </button>
      <div className="panel spacehead" style={theme(s.color)}>
        <div className="inline">
          <SpaceIcon s={s} />
          <h1>{s.title}</h1>
          <button
            className="icon"
            aria-label="Edit space"
            onClick={() => open({ kind: 'space', id: s.id })}
          >
            <SquarePen size={19} />
          </button>
        </div>
        <p>
          {s.archived ? 'Archived · ' : ''}
          {s.description}
        </p>
        <div className="split">
          <span>
            {done} of {total} tasks complete {s.target && ' · Target ' + pretty(s.target, true)}
          </span>
          <b>{pct}%</b>
        </div>
        <Bar pct={pct} />
      </div>
      <div className="tools">
        <div className="tabs">
          {['Resources', 'Tasks'].map((t, i) => (
            <button key={t} className={tab === t ? 'selected' : ''} onClick={() => set(t)}>
              {t} ({i ? total : resources.filter((r) => r.space === s.id).length})
            </button>
          ))}
        </div>
        <button className="outline" onClick={() => open({ kind: 'focus', space: s.id })}>
          <Timer size={18} />
          Focus
        </button>
        <Add kind={tab === 'Tasks' ? 'task' : 'resource'} space={s.id} />
      </div>
      {tab === 'Resources' ? (
        <Library space={s.id} />
      ) : (
        <div className="panel list">
          {list.map((t) => (
            <TaskRow key={t.id} t={t} />
          ))}
          {!list.length && <Empty text="Add a task to start tracking progress." />}
        </div>
      )}
    </>
  )
}
export function Library({ space }: { space?: string }) {
  const { liveResources, resources } = useApp()
  const [selected, select] = useState(space || ''),
    [q, query] = useState(''),
    [fav, favorite] = useState(false),
    [status, setStatus] = useState(''),
    [type, setType] = useState('')
  const list = (space ? resources : liveResources).filter(
    (r) =>
      (!selected || selected === r.space) &&
      (!fav || r.favorite) &&
      (!status || r.status === status) &&
      (!type || type === kind(r) || (type === 'Attachment' && r.files.length)) &&
      [r.title, r.url, r.notes, ...r.tags].join(' ').toLowerCase().includes(q.toLowerCase()),
  )
  return (
    <>
      {!space && <h1>Resource library</h1>}
      <div className="tools">
        <Filter q={q} set={query} />
        {!space && <SpaceSelect value={selected} change={select} all />}
        <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {statuses.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select aria-label="Resource type" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">All types</option>
          {['Link', 'Video', 'Note', 'Attachment'].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <button
          className={'outline ' + (fav ? 'gold' : '')}
          aria-pressed={fav}
          onClick={() => favorite(!fav)}
        >
          <Star fill={fav ? 'currentColor' : 'none'} size={16} />
          Favorites
        </button>
      </div>
      <div className="panel list">
        {list.map((r) => (
          <ResourceRow key={r.id} r={r} />
        ))}
        {!list.length && (
          <Empty text="No matching resources.">
            <Add kind="resource" space={selected} />
          </Empty>
        )}
      </div>
    </>
  )
}
export function Planner() {
  const { liveTasks, now } = useApp()
  const [selected, select] = useState(''),
    [date, setDate] = useState(''),
    [filter, set] = useState('Open')
  const list = liveTasks
    .filter(
      (t) =>
        (!selected || selected === t.space) &&
        (!date || date === t.due) &&
        (filter === 'All' || (filter === 'Completed' ? !!t.done : !t.done)),
    )
    .sort(taskOrder)
  const scheduled = list.filter((t) => !t.done && t.due)
  const base = new Date((date || day(now)) + 'T12:00')
  return (
    <>
      <div className="section">
        <h1>Planner</h1>
        <Add kind="task" space={selected} due={date} />
      </div>
      <section className="panel week">
        <Section title={base.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}>
          <div className="inline">
            <button className="icon" aria-label="Previous week" onClick={() => setDate(day(base, -7))}>
              <ChevronLeft />
            </button>
            <button className="text" onClick={() => setDate(day())}>
              Today
            </button>
            <button className="icon" aria-label="Next week" onClick={() => setDate(day(base, 7))}>
              <ChevronRight />
            </button>
          </div>
        </Section>
        <div className="days">
          {Array.from({ length: 7 }, (_, i) => {
            const d = day(base, i - ((base.getDay() + 6) % 7))
            return (
              <button
                key={d}
                className={date === d ? 'chosen' : d === day() ? 'today' : ''}
                onClick={() => setDate(d === date ? '' : d)}
              >
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i]}
                <b>{+d.slice(-2)}</b>
                <i
                  className={
                    liveTasks.some((t) => t.due === d && !t.done && (!selected || t.space === selected))
                      ? 'dot'
                      : ''
                  }
                />
              </button>
            )
          })}
        </div>
      </section>
      <div className="tools">
        <SpaceSelect all value={selected} change={select} />
        <select aria-label="Task status" value={filter} onChange={(e) => set(e.target.value)}>
          {['Open', 'Completed', 'All'].map((f) => (
            <option key={f} value={f}>
              {f} tasks
            </option>
          ))}
        </select>
        <button className={'outline ' + (!date ? 'selected' : '')} onClick={() => setDate('')}>
          All dates
        </button>
        {!!scheduled.length && (
          <button
            className="outline"
            onClick={() =>
              download(new Blob([calendar(scheduled)], { type: 'text/calendar' }), 'Taska.ics')
            }
          >
            <Download size={16} />
            Export calendar
          </button>
        )}
      </div>
      <div className="panel list">
        {list.map((t) => (
          <TaskRow key={t.id} t={t} />
        ))}
        {!list.length && <Empty text="No tasks for this selection." />}
      </div>
    </>
  )
}
export function Reports() {
  const { active, liveTasks, liveResources, sessions, open, go, now } = useApp()
  const [space, filter] = useState(''),
    [period, set] = useState(7)
  const tasks = liveTasks.filter((t) => !space || t.space === space)
  const resources = liveResources.filter((t) => !space || t.space === space)
  const { done, total, pct } = progress(tasks)
  const days = Array.from({ length: period }, (_, i) => day(now, i - period + 1))
  const logs = sessions
    .filter(
      (l) =>
        (!space || l.space === space) &&
        days.includes(l.day) &&
        (l.space === 'inbox' || active.some((s) => s.id === l.space)),
    )
    .sort((a, b) => b.day.localeCompare(a.day))
  const minutes = logs.reduce((n, l) => n + l.minutes, 0)
  const counts = days.map((d) => tasks.filter((t) => t.done === d).length)
  const max = Math.max(...counts, 1)
  return (
    <>
      <div className="section">
        <h1>Progress</h1>
        <button className="primary" onClick={() => open({ kind: 'log', space })}>
          <Plus size={18} />
          Log time
        </button>
      </div>
      <div className="tools">
        <SpaceSelect value={space} change={filter} all />
        <select value={period} onChange={(e) => set(+e.target.value)}>
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
        </select>
        <button className="outline" onClick={() => window.print()}>
          <Download size={16} />
          Print report
        </button>
      </div>
      <div className="grid stats">
        {[
          [pct + '%', done + ' / ' + total + ' tasks complete'],
          [resources.filter((r) => r.studied).length + ' / ' + resources.length, 'Resources studied'],
          [Math.floor(minutes / 60) + 'h ' + (minutes % 60) + 'm', 'Focus · last ' + period + ' days'],
        ].map(([number, text]) => (
          <div className="panel" key={text}>
            <h1>{number}</h1>
            {text}
          </div>
        ))}
      </div>
      <section className="panel list">
        <Section title="Tasks completed">
          <b>
            {counts.reduce((a, b) => a + b, 0)} in {period} days
          </b>
        </Section>
        <div className="chart">
          {days.map((d, i) => (
            <div key={d} title={pretty(d) + ': ' + counts[i]}>
              <b>{counts[i] || ''}</b>
              <i style={{ height: (100 * counts[i]) / max + 'px' }} />
              <small>{period === 7 ? pretty(d) : i % 5 === 0 ? d.slice(-2) : ''}</small>
            </div>
          ))}
        </div>
      </section>
      <section className="panel list">
        <Section title="Overall progress" />
        {[...active, { id: 'inbox', title: 'Inbox', color: 0 }]
          .filter((s) => !space || s.id === space)
          .map((s) => {
            const { pct, total, done } = progress(tasks.filter((t) => t.space === s.id))
            return (
              <button
                key={s.id}
                className="report"
                style={theme(s.color)}
                onClick={() => go(s.id === 'inbox' ? 'library' : 'space/' + s.id)}
              >
                <div className="split">
                  <strong>{s.title}</strong>
                  <span>
                    {done}/{total} · {pct}%
                  </span>
                </div>
                <Bar pct={pct} />
              </button>
            )
          })}
      </section>
      <section className="panel list">
        <Section title="Study sessions" />
        {logs.map((l) => (
          <div key={l.id} className="row">
            <span className="grow">{active.find((s) => s.id === l.space)?.title || 'Inbox'}</span>
            {pretty(l.day)} · {l.minutes} min
            <button
              className="icon"
              aria-label="Delete session"
              onClick={() => {
                if (confirm('Delete this session?')) void db.sessions.delete(l.id)
              }}
            >
              <Trash2 size={16} />
            </button>
          </div>
        ))}
        {!logs.length && <p>Use Start focus or Log time to track your study hours.</p>}
      </section>
    </>
  )
}
