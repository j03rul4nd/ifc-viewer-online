// ─── Nothing that was said to be saved is lost ───────────────────────────────
// The lists people write live in localStorage, which is read at once and tells
// the other tabs. But Chrome takes its time to write it on the disk, and a
// browser that dies takes the last minutes with it. So each change also goes,
// whole, to IndexedDB, written on the disk before anybody says "ready". The rule
// that decides which of the two holds is in docs/VERSION_ROUND.md ("Nothing that
// was said to be saved is lost"); change it there first.

import { readProjects } from '../projects/model'
import { join3 } from './merge'

/** The store of ../projects/store. Yesterday's app erases it with everything else, so a copy never outlives "delete it all". */
const DB = 'ifc-workspace-projects', OS = 'issues'
const rowKey = (key: string): string => `#kept:${key}`
const markKey = (key: string): string => `${key}#kept`
/** States a copy remembers coming from. More changes than these never wait for the disk at once. */
const PAST = 500
/** A browser that does not answer does not keep anybody waiting. */
const WAIT_MS = 3000

/** 'part': it can be read, and some of its records cannot. */
type Read = 'whole' | 'part' | 'bad'
const listOf = (f: (v: Record<string, unknown>) => unknown) => (v: unknown): Read => (v && typeof v === 'object' && Array.isArray(f(v as Record<string, unknown>)) ? 'whole' : 'bad')
const plain = listOf((v) => v)
/** The texts that are the work of people, and how to know that each one can be read. */
const KEPT: Record<string, (v: unknown) => Read> = {
  'ifc:workspace-projects:v1': (v) => {
    const raw = (v as { projects?: unknown } | null)?.projects
    if (!Array.isArray(raw)) return 'bad'
    const count = (l: ReadonlyArray<{ deliveries?: unknown }>): number => l.reduce((n, p) => n + 1 + (Array.isArray(p?.deliveries) ? p.deliveries.length : 0), 0)
    return count(readProjects(v)) === count(raw) ? 'whole' : 'part'
  },
  'ifc:workspace-cde:v1': (v) => { const n = (v as { nodes?: unknown } | null)?.nodes; return n && typeof n === 'object' && !Array.isArray(n) ? 'whole' : 'bad' },
  'ifc:workspace-work:v1': plain,
  'ifc:workspace-file-scenes:v1': plain,
  'ifc:workspace-rules:v1': listOf((v) => v.sets),
  'ifc:workspace-gate-log:v1': listOf((v) => v.events),
}

const parse = (raw: string | null): unknown => { try { return raw === null ? undefined : JSON.parse(raw) } catch { return undefined } }
const fine = new Map<string, string>()
/** Reading a text of some megabytes twice in a row is asked for at every change. */
function readable(key: string, raw: string): Read {
  if (fine.get(key) === raw) return 'whole'
  const v = parse(raw), r = v === undefined ? 'bad' : KEPT[key]?.(v) ?? 'whole'
  if (r === 'whole') fine.set(key, raw)
  return r
}

// ── What names a state ────────────────────────────────────────────────────────

/** cyrb53: 53 bits, and a megabyte in some milliseconds. */
function hash(s: string): string {
  let a = 0xdeadbeef, b = 0x41c6ce57
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677) }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36)
}
interface State { raw: string | null; mark: string | null }
const now = (key: string): State => ({ raw: localStorage.getItem(key), mark: localStorage.getItem(markKey(key)) })
/** Its mark when it is of this text; when somebody wrote the text without marking it, both. */
const signOf = ({ raw, mark }: State): string => { const h = raw === null ? '' : hash(raw); return mark?.endsWith(`.${h}`) ? mark : `${mark ?? ''}|${h}` }
function setMark(key: string, mark: string | null): void { try { if (mark === null) localStorage.removeItem(markKey(key)); else localStorage.setItem(markKey(key), mark) } catch { /* its sign says that the mark is of another text */ } }

// ── The copy ──────────────────────────────────────────────────────────────────

interface Row { v: 1; raw: string; mark: string | null; past: string[] }
const isRow = (v: unknown): v is Row => { const r = v as Row; return !!r && typeof r === 'object' && r.v === 1 && typeof r.raw === 'string' && (r.mark === null || typeof r.mark === 'string') && Array.isArray(r.past) }

function open(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  return new Promise((res) => {
    try {
      const r = indexedDB.open(DB, 1)
      r.onupgradeneeded = () => { r.result.createObjectStore(OS) }
      r.onsuccess = () => res(r.result)
      r.onerror = r.onblocked = () => res(null)
    } catch { res(null) }
  })
}
/** One transaction over the copy as it is now; `f` gives the next one, or nothing to leave it. False = nothing was written. */
async function withRow(key: string, f: (r: Row | null) => Row | null): Promise<boolean> {
  const d = await open()
  if (!d) return false
  return new Promise((res) => {
    const end = (ok: boolean) => () => { d.close(); res(ok) }
    try {
      // 'strict': on the disk, and not only on its way there.
      const t = d.transaction(OS, 'readwrite', { durability: 'strict' }), os = t.objectStore(OS), r = os.get(rowKey(key))
      r.onsuccess = () => { const next = f(isRow(r.result) ? r.result : null); if (next) os.put(next, rowKey(key)) }
      t.oncomplete = end(true); t.onerror = t.onabort = end(false)
    } catch { end(false)() }
  })
}
const rowOf = (s: State, was: Row | null, from: readonly string[]): Row => ({ v: 1, raw: s.raw!, mark: s.mark, past: [...new Set([...(was ? [...was.past, signOf(was)] : []), ...from])].filter((x) => x !== signOf(s)).slice(-PAST) })

/** A change on its way to the copy: what it started from, the states in between, and how it ended. */
interface Job { base: string | null; from: string; via: string[]; to: State }
const jobs = new Map<string, Job[]>(), busy = new Map<string, Promise<void>>()
let failed = false

async function copy(key: string, j: Job): Promise<void> {
  const mine = signOf(j.to)
  let theirs: string | null = null
  const ok = await withRow(key, (row) => {
    // The copy went on from where this change started: it is either in it already, or somebody else's came first.
    if (row?.past.includes(j.from)) { if (signOf(row) !== mine && !row.past.includes(mine)) theirs = row.raw; return null }
    return rowOf(j.to, row, [j.from, ...j.via])
  })
  failed = !ok
  if (theirs === null) return
  const base = parse(j.base), here = parse(localStorage.getItem(key)), both = join3(base, parse(j.to.raw), parse(theirs))
  try { saveText(key, JSON.stringify(tidy(key, join3(base, here, both)))); tell(key) } catch { failed = true }
}
function pump(key: string): void {
  if (busy.has(key)) return
  busy.set(key, (async () => { for (let j = jobs.get(key)?.shift(); j; j = jobs.get(key)?.shift()) await copy(key, j).catch(() => { failed = true }) })().finally(() => busy.delete(key)))
}

/** What a list cannot have after joining two: a folder that is not there, a number twice. */
function tidy(key: string, v: unknown): unknown {
  if (key === 'ifc:workspace-cde:v1') {
    const nodes = (v as { nodes: Record<string, { parent: string | null }> }).nodes
    return { ...(v as object), nodes: Object.fromEntries(Object.entries(nodes).map(([id, n]) => [id, n.parent && !nodes[n.parent] ? { ...n, parent: null } : n])) }
  }
  if (key !== 'ifc:workspace-work:v1' || !Array.isArray(v)) return v
  const used = new Set<number>(), top = Math.max(0, ...v.map((i) => Number((i as { n: number }).n) || 0))
  let more = 0
  return v.map((i: { n: number }) => { if (!used.has(i.n)) { used.add(i.n); return i } return { ...i, n: top + ++more } })
}

/** The screens of this tab hear it as they hear the other tabs. */
function tell(key: string): void {
  if (typeof dispatchEvent !== 'function') return
  if (typeof StorageEvent === 'function') dispatchEvent(new StorageEvent('storage', { key }))
  const event = ({ 'ifc:workspace-cde:v1': 'ifc:workspace-files', 'ifc:workspace-work:v1': 'ifc:workspace-work', 'ifc:workspace-file-scenes:v1': 'ifc:workspace-scenes' } as Record<string, string>)[key]
  if (event) dispatchEvent(new Event(event))
}

/**
 * Saves one of these texts, as localStorage.setItem does: it is there when this
 * returns, and it throws when it is not. A text that cannot be read is put apart
 * first, and when there is no room for that nothing is written over it.
 */
export function saveText(key: string, raw: string): void {
  if (!KEPT[key]) { localStorage.setItem(key, raw); return }
  const was = now(key), read = was.raw === null ? 'whole' : readable(key, was.raw)
  if (read !== 'whole') putApart(key, was.raw!, read)
  // Nothing changed: there is nothing to be told.
  if (was.raw === raw) return
  localStorage.setItem(key, raw)
  setMark(key, `${(Number.parseInt(was.mark ?? '', 10) || 0) + 1}.${hash(raw)}`)
  const from = signOf(was), to = now(key), list = jobs.get(key) ?? [], last = list[list.length - 1]
  if (last && signOf(last.to) === from) { last.via.push(from); last.to = to } else list.push({ base: read === 'bad' ? null : was.raw, from, via: [], to })
  jobs.set(key, list); pump(key)
}

/** When all that was saved is on the disk. Say "ready" after it. False = the last copy could not be written. */
export async function kept(): Promise<boolean> {
  while (busy.size) await Promise.all(busy.values())
  return !failed
}

// ── When the workspace opens ──────────────────────────────────────────────────

async function recoverOne(key: string): Promise<void> {
  const here = now(key), sign = signOf(here), read = here.raw === null ? 'bad' : readable(key, here.raw)
  let copy: Row | null = null
  await withRow(key, (row) => {
    const good = row && readable(key, row.raw) === 'whole'
    if (row && good && sign !== signOf(row) && (read !== 'whole' || row.past.includes(sign))) { copy = row; return null }
    if (here.raw === null || read === 'bad' || (row && sign === signOf(row))) return null
    return rowOf(here, row, [])
  })
  // Somebody changed it meanwhile: that change finds the copy by itself.
  if (signOf(now(key)) !== sign) return
  const back = copy as Row | null
  if (here.raw !== null && read !== 'whole') {
    try { putApart(key, here.raw, read, !!back) } catch { if (!back) return }
    if (!back && read === 'bad') { localStorage.removeItem(key); setMark(key, null); tell(key) }
  }
  if (!back) return
  try { localStorage.setItem(key, back.raw) } catch { return }
  setMark(key, back.mark); tell(key)
}

let recovering: Promise<void> | null = null
/** Before the workspace is drawn: what a browser that died took from localStorage comes back. */
export function recover(): Promise<void> {
  recovering ??= Promise.race([
    Promise.all(Object.keys(KEPT).map((k) => recoverOne(k).catch(() => undefined))).then(() => undefined),
    new Promise<void>((res) => { setTimeout(res, WAIT_MS) }),
  ])
  return recovering
}
/** For the tests: another opening of the browser. */
export const reopen = (): Promise<void> => { recovering = null; return recover() }

// ── What could not be read, kept apart ────────────────────────────────────────

/** 'bad': nothing of it could be read. 'part': some of it. 'back': it was put right from the copy. */
export interface Apart { id: string; key: string; at: string; what: 'bad' | 'part' | 'back' }
const APART = /^(ifc:workspace-.+)#apart:(bad|part|back):(\d+)$/
export function apart(): Apart[] {
  try { return Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i) ?? '').flatMap((id) => { const m = APART.exec(id); return m ? [{ id, key: m[1], what: m[2] as Apart['what'], at: new Date(Number(m[3])).toISOString() }] : [] }).sort((a, b) => a.at.localeCompare(b.at)) } catch { return [] }
}
/** Throws when there is no room for it. */
function putApart(key: string, raw: string, read: Read, back = false): void {
  if (apart().some((x) => x.key === key && localStorage.getItem(x.id) === raw)) return
  const id = `${key}#apart:${back ? 'back' : read}:${Date.now()}`
  try { localStorage.setItem(id, raw) } catch (e) {
    if (read !== 'bad') throw e
    // Twice the text may not fit. Moved it does.
    localStorage.removeItem(key)
    try { localStorage.setItem(id, raw) } catch (again) { localStorage.setItem(key, raw); throw again }
  }
  tell(APART_KEY)
}
const APART_KEY = 'ifc:workspace-apart'
export const apartText = (id: string): string => localStorage.getItem(id) ?? ''
export function dropApart(id: string): void { try { localStorage.removeItem(id) } catch { /* it is said again */ } tell(APART_KEY) }
export function onApart(f: () => void): () => void { addEventListener('storage', f); return () => removeEventListener('storage', f) }
