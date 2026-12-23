import {
  accountSchema,
  entrySchema,
  budgetSchema,
  validateLedger,
  type Account,
  type Entry,
  type Budget,
} from './ledger'
import { phone, saveOnPhone } from './native'
import Dexie, { type Table } from 'dexie'
import { examples } from './seed'
import {
  backupSchema,
  validateReferences,
  types,
  type Space,
  type Resource,
  type Task,
  type Session,
  type Attachment,
} from './model'
export type Settings = { id: 'settings'; name: string; notifications: boolean }
export type Timer = { id: 'timer'; space: string; end: number; length: number; remaining: number }
class Store extends Dexie {
  accounts!: Table<Account, string>
  entries!: Table<Entry, string>
  budgets!: Table<Budget, string>
  spaces!: Table<Space, string>
  resources!: Table<Resource, string>
  tasks!: Table<Task, string>
  sessions!: Table<Session, string>
  files!: Table<Attachment, string>
  prefs!: Table<Settings, string>
  timer!: Table<Timer, string>
  constructor() {
    super('Taska')
    this.version(1).stores({
      spaces: 'id',
      resources: 'id,space',
      tasks: 'id,space,resource',
      sessions: 'id,space',
      files: 'id',
      prefs: 'id',
      timer: 'id',
    })
    this.version(2).stores({ accounts: 'id,created', entries: 'id,day,account,to', budgets: 'id' })
    this.on('populate', async () => {
      const seed = examples()
      await this.spaces.bulkAdd(seed.spaces)
      await this.tasks.bulkAdd(seed.tasks)
      await this.resources.bulkAdd(seed.resources)
      await this.prefs.add({ id: 'settings', name: 'Pranav', notifications: false })
    })
  }
}
export const db = new Store()
export const atomic = <T>(fn: () => Promise<T>) => db.transaction('rw', db.tables, fn)
export async function readLedger() {
  return {
    accounts: await db.accounts.orderBy('created').toArray(),
    entries: (await db.entries.toArray()).sort(
      (a, b) => b.day.localeCompare(a.day) || b.created - a.created,
    ),
    budgets: await db.budgets.toArray(),
  }
}
export async function changeMoney(
  change:
    | { table: 'accounts'; item: Account }
    | { table: 'entries'; item: Entry }
    | { table: 'budgets'; item: Budget },
  remove = false,
) {
  return db.transaction('rw', db.accounts, db.entries, db.budgets, async () => {
    const table = db.table<Account | Entry | Budget, string>(change.table)
    const old = await table.get(change.item.id)
    if ((old?.updated ?? 0) !== change.item.updated)
      throw Error('The record has changed. Reopen it and try again.')
    if (remove) {
      if (
        change.table === 'accounts' &&
        (await db.entries
          .filter((t) => t.account === change.item.id || t.to === change.item.id)
          .count())
      )
        throw Error('This account has transactions. Move or remove those records first.')
      await table.delete(change.item.id)
    } else {
      const schema = { accounts: accountSchema, entries: entrySchema, budgets: budgetSchema }[
        change.table
      ]
      const result = schema.safeParse({
        ...change.item,
        updated: Math.max(Date.now(), change.item.updated + 1),
      })
      if (!result.success) throw Error('Check the name, date and amount.')
      await table.put(result.data)
    }
    await validateLedger(await readLedger())
  })
}
export const readAll = () =>
  db.transaction('r', db.tables, async () => ({
    spaces: (await db.spaces.toArray()).sort((a, b) => b.updated - a.updated),
    resources: (await db.resources.toArray()).sort((a, b) => b.updated - a.updated),
    tasks: await db.tasks.toArray(),
    sessions: await db.sessions.toArray(),
    settings: (await db.prefs.get('settings'))!,
    timer: await db.timer.get('timer'),
  }))
export type Data = Awaited<ReturnType<typeof readAll>>
export async function checkSpace(space: string) {
  if (space !== 'inbox' && !(await db.spaces.get(space))) throw Error('This space no longer exists.')
}
async function checkVersion<T extends { id: string; updated: number }>(
  table: Table<T, string>,
  item: T,
) {
  if (item.updated && (await table.get(item.id))?.updated !== item.updated)
    throw Error('This item changed in another view. Reopen it to see the latest version.')
}
export const saveSpace = (s: Space) =>
  atomic(async () => {
    await checkVersion(db.spaces, s)
    await db.spaces.put({ ...s, sample: false, updated: Date.now() })
  })
export const saveTask = (t: Task) =>
  atomic(async () => {
    await checkVersion(db.tasks, t)
    await checkSpace(t.space)
    if (t.resource && (await db.resources.get(t.resource))?.space !== t.space)
      throw Error('Please select a resource from this space.')
    await db.tasks.put({ ...t, sample: false, updated: Date.now() })
  })
export const saveResource = (r: Resource, files: Attachment[] = [], task?: Task) =>
  atomic(async () => {
    await checkVersion(db.resources, r)
    await checkSpace(r.space)
    const old = await db.resources.get(r.id)
    if (old) {
      await db.files.bulkDelete(old.files.filter((id) => !r.files.includes(id)))
      if (old.space !== r.space)
        await db.tasks.where({ resource: r.id }).modify({ space: r.space, updated: Date.now() })
    }
    await db.files.bulkPut(files)
    await db.resources.put({ ...r, sample: false, updated: Date.now() })
    if (task) await saveTask(task)
  })
export const removeResource = (r: Resource) =>
  atomic(async () => {
    await checkVersion(db.resources, r)
    await db.files.bulkDelete(r.files)
    await db.tasks.where({ resource: r.id }).modify({ resource: '', updated: Date.now() })
    await db.resources.delete(r.id)
  })
export const removeSpace = (s: Space) =>
  atomic(async () => {
    await checkVersion(db.spaces, s)
    const resources = await db.resources.where({ space: s.id }).toArray()
    await db.files.bulkDelete(resources.flatMap((r) => r.files))
    for (const table of [db.resources, db.tasks, db.sessions, db.timer])
      await table.filter((it) => it.space === s.id).delete()
    await db.spaces.delete(s.id)
  })
export const clearExamples = () =>
  atomic(async () => {
    const data = await readAll()
    const keepResources = new Set(data.tasks.filter((t) => !t.sample).map((t) => t.resource))
    const resources = data.resources.filter((r) => !r.sample || keepResources.has(r.id))
    const keepSpaces = new Set(
      [...resources, ...data.tasks.filter((t) => !t.sample), ...data.sessions].map((r) => r.space),
    )
    if (data.timer) keepSpaces.add(data.timer.space)
    await db.tasks.filter((t) => !!t.sample).delete()
    await db.resources.filter((r) => !!r.sample && !keepResources.has(r.id)).delete()
    await db.spaces.filter((s) => !!s.sample && !keepSpaces.has(s.id)).delete()
    await db.spaces.toCollection().modify({ sample: false })
    await db.resources.toCollection().modify({ sample: false })
  })
export function download(blob: Blob, name: string) {
  if (phone) {
    void saveOnPhone(blob, name)
    return
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}
export async function backup() {
  const { data, files, ledger } = await db.transaction('r', db.tables, async () => ({
    data: await readAll(),
    files: await db.files.toArray(),
    ledger: await readLedger(),
  }))
  const encoded = []
  for (const f of files) {
    const src = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result).split(',')[1])
      reader.onerror = () => reject(reader.error)
      reader.readAsDataURL(f.blob)
    })
    encoded.push({ id: f.id, name: f.name, type: f.blob.type, data: src })
  }
  const { spaces, resources, tasks, sessions } = data
  download(
    new Blob(
      [
        JSON.stringify({
          version: 2,
          ...ledger,
          spaces,
          resources,
          tasks,
          sessions,
          files: encoded,
          name: data.settings.name,
        }),
      ],
      { type: 'application/json' },
    ),
    'Taska-backup-' + new Date().toISOString().slice(0, 10) + '.json',
  )
}
export const validFile = (blob: Blob) =>
  blob.size > 0 && blob.size <= 20 * 1024 * 1024 && types.some((v) => v === blob.type)
export async function restore(file: File) {
  let raw
  try {
    raw = backupSchema.parse(JSON.parse(await file.text()))
    validateReferences(raw)
  } catch {
    throw Error('This backup is invalid or incomplete. Your current data is unchanged.')
  }
  const files = raw.files.map((f) => {
    const blob = new Blob([Uint8Array.from(atob(f.data), (s) => s.charCodeAt(0))], { type: f.type })
    if (!validFile(blob)) throw Error('Invalid backup attachment.')
    return { id: f.id, name: f.name, blob }
  })
  await atomic(async () => {
    for (const table of db.tables) {
      if (raw.version === 1 && ['accounts', 'entries', 'budgets'].includes(table.name)) continue
      await table.clear()
    }
    if (raw.version === 2) {
      await db.accounts.bulkAdd(raw.accounts)
      await db.entries.bulkAdd(raw.entries)
      await db.budgets.bulkAdd(raw.budgets)
    }
    await db.spaces.bulkAdd(raw.spaces)
    await db.resources.bulkAdd(raw.resources)
    await db.tasks.bulkAdd(raw.tasks)
    await db.sessions.bulkAdd(raw.sessions)
    await db.files.bulkAdd(files)
    await db.prefs.add({ id: 'settings', name: raw.name, notifications: false })
  })
}
