import { accountSchema, entrySchema, budgetSchema, validateLedger } from './ledger.ts'
import { z } from 'zod'
z.config({ jitless: true })
const id = z.string().regex(/^[\w-]{1,80}$/)
const title = z.string().trim().min(1).max(200)
const date = z.union([z.literal(''), z.iso.date()])
const common = { id, title, sample: z.boolean().optional(), updated: z.number().int().nonnegative() }
export const spaceSchema = z.object({
  ...common,
  description: z.string(),
  target: date,
  color: z.number().int().min(0).max(5),
  icon: z.number().int().min(0).max(11),
  archived: z.boolean(),
  pinned: z.boolean(),
})
export const statuses = ['Saved', 'In progress', 'Completed', 'Revised'] as const
export function safeLink(value: string) {
  try {
    const url = new URL(value)
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password
  } catch {
    return false
  }
}
export const resourceSchema = z.object({
  ...common,
  space: id,
  url: z.string().refine((v) => !v || safeLink(v)),
  notes: z.string(),
  tags: z.string().array(),
  favorite: z.boolean(),
  status: z.enum(statuses),
  files: id.array(),
  studied: date,
})
const taskSchema = z.object({
  ...common,
  space: id,
  resource: z.union([id, z.literal('')]),
  due: date,
  time: z.union([z.literal(''), z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)]),
  remind: z.boolean(),
  done: date,
  notified: z.boolean(),
})
const sessionSchema = z.object({
  id,
  space: id,
  minutes: z.number().int().min(1).max(1440),
  day: z.iso.date(),
  sample: z.boolean().optional(),
})
export const types = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/pdf'] as const
const originalBackup = z.object({
  version: z.literal(1),
  name: title,
  spaces: spaceSchema.array(),
  resources: resourceSchema.array(),
  tasks: taskSchema.array(),
  sessions: sessionSchema.array(),
  files: z.array(
    z.object({ id, name: z.string().min(1).max(200), type: z.enum(types), data: z.string() }),
  ),
})
export const backupSchema = z.discriminatedUnion('version', [
  originalBackup,
  originalBackup.extend({
    version: z.literal(2),
    accounts: accountSchema.array(),
    entries: entrySchema.array(),
    budgets: budgetSchema.array(),
  }),
])
export type Space = z.infer<typeof spaceSchema>
export type Resource = z.infer<typeof resourceSchema>
export type Task = z.infer<typeof taskSchema>
export type Session = z.infer<typeof sessionSchema>
export type Attachment = { id: string; name: string; blob: Blob }
export const uid = (): string =>
  crypto.randomUUID?.() ??
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, '0')).join(
    '',
  )
export const pad = (n: number) => String(n).padStart(2, '0')
export function day(d = new Date(), offset = 0) {
  const copy = new Date(d)
  copy.setDate(d.getDate() + offset)
  return (
    String(copy.getFullYear()).padStart(4, '0') +
    '-' +
    pad(copy.getMonth() + 1) +
    '-' +
    pad(copy.getDate())
  )
}
export function pretty(value: string, year = false) {
  return value
    ? new Date(value + 'T12:00').toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        ...(year ? { year: 'numeric' } : {}),
      })
    : 'No date'
}
export const clock = (v: string) =>
  v ? (Number(v.slice(0, 2)) % 12 || 12) + v.slice(2) + (v < '12' ? ' AM' : ' PM') : ''
export const taskDate = (t: Task) => new Date(t.due + 'T' + (t.time || '09:00'))
export function progress(tasks: Task[]) {
  const done = tasks.filter((t) => t.done).length
  return { done, total: tasks.length, pct: tasks.length ? Math.round((done * 100) / tasks.length) : 0 }
}
export function taskOrder(a: Task, b: Task) {
  return (
    Number(!!a.done) - Number(!!b.done) ||
    ((a.due || 'z') + (a.time || 'z')).localeCompare((b.due || 'z') + (b.time || 'z'))
  )
}
export function calendar(tasks: Task[]) {
  const stamp = (date: Date) => date.toISOString().replaceAll(/[-:]/g, '').split('.')[0] + 'Z'
  const escape = (v: string) =>
    v
      .replaceAll('\\', '\\\\')
      .replaceAll(/\r\n?|\n/g, '\\n')
      .replaceAll(/([,;])/g, '\\$1')
  const fold = (v: string) => {
    let line = '',
      out = ''
    for (const char of v) {
      if (new TextEncoder().encode(line + char).length > 75) {
        out += line + '\r\n'
        line = ' '
      }
      line += char
    }
    return out + line
  }
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Taska//Planner//EN',
    ...tasks
      .filter((t) => !t.done && t.due)
      .flatMap((t) => {
        const start = taskDate(t)
        return [
          'BEGIN:VEVENT',
          'UID:' + t.id + '@taska.local',
          'DTSTAMP:' + stamp(new Date()),
          'DTSTART:' + stamp(start),
          'DTEND:' + stamp(new Date(+start + 1800000)),
          'SUMMARY:' + escape(t.title),
          ...(t.remind
            ? [
                'BEGIN:VALARM',
                'ACTION:DISPLAY',
                'DESCRIPTION:' + escape(t.title),
                'TRIGGER:PT0M',
                'END:VALARM',
              ]
            : []),
          'END:VEVENT',
        ]
      }),
    'END:VCALENDAR',
    '',
  ]
    .map(fold)
    .join('\r\n')
}
export function validateReferences(data: z.infer<typeof backupSchema>) {
  if (data.version === 2) validateLedger(data)
  const ids = (items: { id: string }[]) => new Set(items.map((i) => i.id))
  for (const list of [data.spaces, data.resources, data.tasks, data.files, data.sessions])
    if (ids(list).size !== list.length) throw Error('Duplicate records.')
  const spaces = ids(data.spaces),
    files = ids(data.files),
    resources = new Map(data.resources.map((r) => [r.id, r.space]))
  spaces.add('inbox')
  if (
    spaces.size === data.spaces.length ||
    [...data.resources, ...data.tasks, ...data.sessions].some((i) => !spaces.has(i.space)) ||
    data.tasks.some((t) => t.resource && resources.get(t.resource) !== t.space)
  )
    throw Error('Invalid space or resource reference.')
  for (const r of data.resources)
    for (const f of r.files) if (!files.delete(f)) throw Error('Invalid attachment reference.')
  if (files.size) throw Error('Unlinked files.')
}
