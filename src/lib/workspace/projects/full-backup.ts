// ─── Everything, to take to another computer ─────────────────────────────────
// The projects backup (backup.ts) is small and is for every week. This one is a
// ZIP with that same file plus the rest of the workspace: the files themselves,
// their folders, scenes, tasks, client pages, checklists and goals. Restoring
// only adds: what is already in this browser wins, and nothing is doubled.

import { inflateSync, Zip, ZipPassThrough, strFromU8 } from 'fflate'
import { localCdeStore, type CdeStore } from '../cde/store'
import type { CdeFile, CdeNode, CdeState } from '../cde/model'
import { cleanItem } from '../work/store'
import type { WorkItem } from '../work/model'
import { viewThumbKey } from '../scenes/views'
import { loadPerson, savePerson } from './gate'
import { makeBackup, readBackup, restoreBackup, type RestoreResult } from './backup'

const ENTRY = { projects: 'projects.json', rest: 'workspace.json' } as const
const KIND = 'ifc-viewer-online/workspace'
const CDE = 'ifc:workspace-cde:v1', WORK = 'ifc:workspace-work:v1'
/** Lists of things with an id, kept as they are. */
const LISTS = ['ifc:workspace-file-scenes:v1', 'ifc:client-pages:v1', 'ifc-ws-workflow-runs', 'ifc-ws-workflow-templates', 'ifc-ws-checklists', 'ifc-ws-goals', 'ifc-ws-client-templates'] as const
/** A plain ZIP cannot go past 4 GB. */
export const MAX_FULL_BYTES = 3.9e9

const has = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k)
const json = (k: string): unknown => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') } catch { return null } }
type Row = { id: string }
const rows = (v: unknown): Row[] => (Array.isArray(v) ? v.filter((x): x is Row => !!x && typeof (x as Row).id === 'string') : [])

export const addMissing = (here: readonly Row[], there: readonly Row[]): Row[] => { const have = new Set(here.map((x) => x.id)); return [...here, ...there.filter((x) => !have.has(x.id))] }

/** Tasks go by number, and two computers both have a #1: one made elsewhere takes the next free number. */
export function mergeWork(here: readonly WorkItem[], there: readonly WorkItem[]): WorkItem[] {
  const key = (i: WorkItem): string => `${i.created}|${i.title}`, have = new Set(here.map(key)), used = new Set(here.map((i) => i.n)), out = [...here]
  for (const i of there) {
    if (have.has(key(i))) continue
    const n = used.has(i.n) ? Math.max(0, ...used, ...there.map((x) => x.n)) + 1 : i.n
    used.add(n); out.push({ ...i, n })
  }
  return out
}

/** The user of a browser in its tasks and files, and in its checklists. */
const ME = 'm1', LIST_ME = 'me'
const WHO_KEYS = new Set(['who', 'to', 'by', 'author', 'addedBy', 'assignee', 'assignees'])

/**
 * Each browser calls its own user "me". In a copy made by somebody else that is
 * them, by name, and what they gave to this user by name is this user's.
 */
export function asSeenHere<T>(v: T, theirs: string, mine: string, me = ME): T {
  const name = (x: string): string => (x === me ? theirs : mine && x.trim().toLowerCase() === mine.toLowerCase() ? me : x)
  const walk = (x: unknown, who: boolean): unknown =>
    typeof x === 'string' ? (who ? name(x) : x)
      : Array.isArray(x) ? x.map((y) => walk(y, who))
        : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, walk(y, WHO_KEYS.has(k))])) : x
  return walk(v, false) as T
}

const isNode = (id: string, v: unknown): v is CdeNode => { const n = v as CdeNode; return !!n && typeof n === 'object' && n.id === id && typeof n.name === 'string' && (n.kind === 'folder' || (n.kind === 'file' && typeof n.size === 'number')) }

/** Nodes this tree does not have; one whose folder is in neither goes to the top. */
export function mergeTree(here: CdeState, there: unknown): { state: CdeState; added: CdeFile[] } {
  const theirs = Object.entries((there as CdeState | null)?.nodes ?? {}).filter((e): e is [string, CdeNode] => isNode(...e)), nodes = { ...here.nodes }
  const fresh = theirs.filter(([id]) => !has(here.nodes, id))
  for (const [id, n] of fresh) nodes[id] = n
  for (const [id, n] of fresh) if (n.parent && !has(nodes, n.parent)) nodes[id] = { ...n, parent: null }
  return { state: { nodes }, added: fresh.flatMap(([, n]) => (n.kind === 'file' ? [n] : [])) }
}

// ── Out ───────────────────────────────────────────────────────────────────────

const CHUNK = 8 * 1024 * 1024
const safe = (n: string): string => n.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-').slice(0, 120) || 'file'

/** Null when it would not fit in a ZIP. Nothing is compressed: the files are read and written a piece at a time. */
export async function makeFullBackup(store: CdeStore = localCdeStore): Promise<{ blob: Blob; at: string } | null> {
  const projects = await makeBackup(), tree = await store.load()
  const lists = Object.fromEntries(LISTS.map((k) => [k, rows(json(k))]))
  const views = (lists['ifc:workspace-file-scenes:v1'] as Array<Row & { views?: Row[] }>).flatMap((x) => rows(x.views).map((v) => viewThumbKey(v.id)))
  const blobs: Array<[string, Blob]> = []
  for (const n of Object.values(tree?.nodes ?? {})) if (n.kind === 'file') { const b = await store.getBlob(n.id); if (b) blobs.push([`files/${n.id}/${safe(n.name)}`, b]) }
  for (const v of views) { const b = await store.getBlob(v); if (b) blobs.push([`views/${v}`, b]) }
  if (blobs.reduce((n, [, b]) => n + b.size, 0) > MAX_FULL_BYTES) return null

  const done: Blob[] = []
  let parts: Uint8Array[] = [], failed: Error | null = null
  // Blobs live outside the memory of the page, so a big copy does not fill it.
  const flush = (): void => { if (parts.length) { done.push(new Blob(parts as BlobPart[])); parts = [] } }
  const zip = new Zip((e, data) => { if (e) failed = e; else parts.push(data) })
  const add = async (name: string, b: Blob): Promise<void> => {
    const f = new ZipPassThrough(name); zip.add(f)
    for (let i = 0; i < b.size; i += CHUNK) { f.push(new Uint8Array(await b.slice(i, i + CHUNK).arrayBuffer())); flush() }
    f.push(new Uint8Array(0), true)
  }
  await add(ENTRY.projects, new Blob([JSON.stringify(projects)]))
  await add(ENTRY.rest, new Blob([JSON.stringify({ kind: KIND, v: 1, at: projects.at, person: loadPerson(), tree: tree ?? { nodes: {} }, work: json(WORK) ?? [], lists })]))
  for (const [name, b] of blobs) await add(name, b)
  zip.end(); flush()
  if (failed) throw failed
  return { blob: new Blob(done, { type: 'application/zip' }), at: projects.at }
}

// ── In ────────────────────────────────────────────────────────────────────────

/** The entries of a ZIP by name, read from its index, so a file of gigabytes is never in memory whole. Null when it is not a ZIP or is cut short. */
export async function zipEntries(z: Blob): Promise<Map<string, () => Promise<Blob>> | null> {
  const from = Math.max(0, z.size - 65_557), tail = new DataView(await z.slice(from).arrayBuffer())
  let e = tail.byteLength - 22
  while (e >= 0 && tail.getUint32(e, true) !== 0x06054b50) e--
  if (e < 0) return null
  const size = tail.getUint32(e + 12, true), at = tail.getUint32(e + 16, true)
  if (at + size > z.size) return null
  const d = new DataView(await z.slice(at, at + size).arrayBuffer()), out = new Map<string, () => Promise<Blob>>()
  for (let i = 0; i + 46 <= d.byteLength && d.getUint32(i, true) === 0x02014b50;) {
    const method = d.getUint16(i + 10, true), len = d.getUint32(i + 20, true), n = d.getUint16(i + 28, true), start = d.getUint32(i + 42, true)
    const name = strFromU8(new Uint8Array(d.buffer, i + 46, n))
    out.set(name, async () => {
      const h = new DataView(await z.slice(start, start + 30).arrayBuffer()), body = start + 30 + h.getUint16(26, true) + h.getUint16(28, true)
      const raw = z.slice(body, body + len)
      // Ours are stored as they are; somebody may have zipped the folder again.
      return method === 0 ? raw : new Blob([inflateSync(new Uint8Array(await raw.arrayBuffer())) as BlobPart])
    })
    i += 46 + n + d.getUint16(i + 30, true) + d.getUint16(i + 32, true)
  }
  return out
}

export type FullResult = (RestoreResult & { ok: true; files: number }) | (RestoreResult & { ok: false })

export async function restoreFullBackup(z: Blob, store: CdeStore = localCdeStore): Promise<FullResult> {
  const bad = { ok: false, why: 'not-a-backup' } as const, full = { ok: false, why: 'no-room' } as const
  const entries = await zipEntries(z).catch(() => null)
  const text = async (n: string): Promise<string> => (await entries?.get(n)?.())?.text() ?? ''
  let rest: { kind?: string; person?: unknown; tree?: unknown; work?: unknown; lists?: Record<string, unknown> }
  const projects = await text(ENTRY.projects)
  try { rest = JSON.parse(await text(ENTRY.rest)) } catch { return bad }
  if (rest?.kind !== KIND || !readBackup(projects)) return bad

  const here = await store.load(), me = loadPerson(), other = typeof rest.person === 'string' ? rest.person.trim().slice(0, 120) : ''
  // An empty browser is the same person on another computer; one with work in it and another name is a colleague.
  const moved = !!other && !me && !rows(json('ifc-ws-checklists')).length && !(json(WORK) as unknown[] | null)?.length && !Object.keys(here?.nodes ?? {}).length
  if (other && !moved && other.toLowerCase() !== me.toLowerCase()) {
    const lists = rest.lists?.['ifc-ws-checklists']
    rest = { ...rest, tree: asSeenHere(rest.tree, other, me), work: asSeenHere(rest.work, other, me), lists: { ...rest.lists, 'ifc-ws-checklists': asSeenHere(lists, other, me, LIST_ME) } }
  }

  // The files first: if they do not fit, what did is taken out and nothing has changed.
  const { state, added } = mergeTree(here ?? { nodes: {} }, rest.tree)
  const put: string[] = [], undo = async (): Promise<typeof full> => { await store.deleteBlobs(put); return full }
  const keep = async (id: string, get: () => Promise<Blob>): Promise<boolean> => {
    const b = await get(); put.push(id)
    await store.putBlob(id, new Blob([b], { type: id.startsWith('view:') ? 'image/jpeg' : '' }))
    return (await store.getBlob(id))?.size === b.size
  }
  for (const [name, get] of entries!) {
    const [dir, id] = name.split('/')
    const wanted = dir === 'files' ? added.some((f) => f.id === id) : dir === 'views' && id?.startsWith('view:') && !(await store.getBlob(id))
    if (wanted && !(await keep(id, get))) return undo()
  }
  const was = new Map<string, string | null>()
  const write = (k: string, v: unknown): void => { was.set(k, localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)) }
  const back = (): void => was.forEach((v, k) => { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v) })
  try {
    for (const k of LISTS) { const theirs = rows(rest.lists?.[k]); if (theirs.length) write(k, addMissing(rows(json(k)), theirs)) }
    const work = (v: unknown): WorkItem[] => (Array.isArray(v) ? v.flatMap((x) => cleanItem(x) ?? []) : []), theirs = work(rest.work)
    if (theirs.length) write(WORK, mergeWork(work(json(WORK)), theirs))
    if (added.length || Object.keys(state.nodes).length) { was.set(CDE, localStorage.getItem(CDE)); await store.save(state) }
  } catch { back(); return undo() }
  const saved = await store.load()
  if (added.some((f) => !saved?.nodes[f.id])) { back(); return undo() }
  const r = await restoreBackup(projects)
  if (r.ok && moved) savePerson(other)
  return r.ok ? { ...r, files: added.length } : r
}

export const isZip = async (f: Blob): Promise<boolean> => { const b = new Uint8Array(await f.slice(0, 2).arrayBuffer()); return b[0] === 0x50 && b[1] === 0x4b }
