// ─── Everything, to take to another computer ─────────────────────────────────
// The projects backup (backup.ts) is small and is for every week. This one is a
// ZIP with that same file plus the rest of the workspace: the files themselves,
// their folders, scenes, tasks, client pages, checklists, goals, and the rounds,
// their clashes and their pictures. Restoring
// only adds: what is already in this browser wins, and nothing is doubled.

import { Gunzip, gzipSync, inflateSync, strFromU8, strToU8, Zip, ZipPassThrough } from 'fflate'
import { localCdeStore, type CdeStore } from '../cde/store'
import type { CdeFile, CdeNode, CdeState } from '../cde/model'
import { saveText } from '../keep/keep'
import { canOpen, tellRestored } from '../keep/state'
import { comes } from '../keep/coming'
import { cleanItem } from '../work/store'
import type { WorkEvent, WorkItem } from '../work/model'
import { viewThumbKey } from '../scenes/views'
import { clashRow, clashRows, restoreClashRow } from '../round-clash/store'
import { getRound, getRoundBefore, getShots, putShot, readRound, restoreRound, roundRows } from '../round/store'
import { proofsIn, proofsOut } from '../../evidence/copy'
import { isSiteOn } from '../../evidence/flag'
import { siteIn, siteOut } from '../../site/site-copy'
import { loadPerson, savePerson } from './gate'
import { loadProjects } from './store'
import { makeBackup, onlyProject, readBackup, restoreBackup, type Lacking, type RestoreResult } from './backup'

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

/**
 * The same task in two copies. Its state, its day and its people are of whoever changed them last, by its history; what was
 * written or ticked in either stays. The rest has no history, and is of the copy touched last.
 */
function joinWork(mine: WorkItem, theirs: WorkItem): WorkItem {
  const [last, other] = theirs.updated > mine.updated ? [theirs, mine] : [mine, theirs]
  // Without who: each copy calls its own person in its own way.
  const key = (e: WorkEvent): string => [e.at, e.what, e.to ?? '', e.body ?? ''].join('|'), had = new Set(last.events.map(key)), fresh = other.events.filter((e) => !had.has(key(e)))
  const newest = (l: readonly WorkEvent[], what: ReadonlyArray<WorkEvent['what']>, to?: string): WorkEvent | undefined => l.filter((e) => what.includes(e.what) && (to === undefined || e.to === to)).pop()
  const later = (what: ReadonlyArray<WorkEvent['what']>, to?: string): WorkEvent | undefined => { const e = newest(fresh, what, to); return e && e.at > (newest(last.events, what, to)?.at ?? '') ? e : undefined }
  const out: WorkItem = { ...last, n: mine.n, events: fresh.length ? [...last.events, ...fresh].sort((a, b) => a.at.localeCompare(b.at)) : last.events }
  if (later(['state', 'changes', 'approved', 'published'])) out.state = other.state
  if (later(['due'])) { if (other.due) out.due = other.due; else delete out.due }
  for (const to of new Set(fresh.flatMap((e) => (e.what === 'assigned' || e.what === 'unassigned') && e.to ? [e.to] : []))) {
    const e = later(['assigned', 'unassigned'], to)
    if (e) out.assignees = e.what === 'assigned' ? [...new Set([...out.assignees, to])] : out.assignees.filter((x) => x !== to)
  }
  const votes = new Map(last.reviewers.map((r) => [r.who, r]))
  for (const r of other.reviewers) if (!votes.has(r.who) ? fresh.some((e) => e.what === 'requested' && e.to === r.who) : (r.at ?? '') > (votes.get(r.who)!.at ?? '')) votes.set(r.who, r)
  const ticked = new Set(other.checklist.filter((c) => c.done).map((c) => c.text)), links = new Set(last.links.map((l) => `${l.type}|${l.id}`))
  return { ...out, reviewers: [...votes.values()], checklist: last.checklist.map((c) => (!c.done && ticked.has(c.text) ? { ...c, done: true } : c)), links: [...last.links, ...other.links.filter((l) => !links.has(`${l.type}|${l.id}`))] }
}

/** Tasks go by number, and two computers both have a #1: one made elsewhere takes the next free number. */
export function mergeWork(here: readonly WorkItem[], there: readonly WorkItem[]): WorkItem[] {
  const key = (i: WorkItem): string => `${i.created}|${i.title}`, have = new Map(here.map((i, k) => [key(i), k])), used = new Set(here.map((i) => i.n)), out = [...here]
  for (const i of there) {
    const k = have.get(key(i))
    if (k !== undefined) { out[k] = joinWork(out[k], i); continue }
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

/** Rounds and clashes are text that repeats itself: a tenth of its size. The IFC files are kept as they are. */
const zipped = (v: unknown): Blob => new Blob([gzipSync(strToU8(JSON.stringify(v))) as BlobPart])
/** A small file can open into one that fills the memory: past this it is not ours. */
const MAX_ROW = 400e6
function unzipped(b: Uint8Array): unknown {
  const parts: Uint8Array[] = [], g = new Gunzip((x) => { size += x.length; if (size > MAX_ROW) throw new Error('too big'); parts.push(x) })
  let size = 0
  for (let i = 0; i < b.length; i += 65_536) g.push(b.subarray(i, i + 65_536), i + 65_536 >= b.length)
  const all = new Uint8Array(size)
  let at = 0
  for (const x of parts) { all.set(x, at); at += x.length }
  return JSON.parse(strFromU8(all))
}
/** `rounds/<delivery>.gz`, `clashes/<row>.gz` and `shots/<key>`: their names can have anything but a slash. */
const named = (dir: string, key: string, end = ''): string => `${dir}/${encodeURIComponent(key)}${end}`

/** The files of the versions of a project, with the folders they are in. */
export function treeOf(tree: CdeState | null, files: ReadonlySet<string>): CdeState {
  const nodes: CdeState['nodes'] = {}
  for (const id of files) for (let n = tree?.nodes[id]; n && !has(nodes, n.id); n = n.parent ? tree?.nodes[n.parent] : undefined) nodes[n.id] = n
  return { nodes }
}

/** `one`: a project alone, to give it to somebody. Null when it would not fit in a ZIP. Nothing else is compressed: the files are read and written a piece at a time. */
export async function makeFullBackup(store: CdeStore = localCdeStore, one?: string): Promise<{ blob: Blob; at: string; /** Rounds, clashes and pictures that did not fit. They can be made again. Absent = none. */ left?: number; /** Photos of the site that go without their original, only with the working copy. Absent = none. */ photosLeft?: number; /** Photos of the site that go without any picture, because this browser has none. */ photosBare?: number; /** What this browser did not let us read. Absent = nothing. */ missing?: Lacking[]; /** Files of the list whose contents this browser no longer has: their names are in the copy, they are not. Absent = none. */ hollow?: string[] } | null> {
  const whole = await makeBackup(), all = await store.load(), projects = one ? onlyProject(whole, one) : whole, tree = one ? treeOf(all, new Set(projects.projects.flatMap((p) => p.deliveries.flatMap((d) => d.fileId ?? [])))) : all
  const missing: Lacking[] = [...(projects.missing ?? []), ...((await canOpen('ifc-workspace-round-clash')) ? [] : ['clashes' as const]), ...((await canOpen('ifc-workspace-cde')) ? [] : ['files' as const])]
  const site = await proofsOut(projects.projects.map((p) => p.id))
  // The older site work of the viewer goes by the name of a file and not by project: it is not known whose it is.
  const viewer = isSiteOn() && !one ? await siteOut() : { rows: [], pictures: [] }
  if (!site || !viewer) missing.push('photos')
  if (missing.length) projects.missing = missing
  const lists = Object.fromEntries(LISTS.map((k) => [k, one ? [] : rows(json(k))])), work = json(WORK) ?? []
  const views = (lists['ifc:workspace-file-scenes:v1'] as Array<Row & { views?: Row[] }>).flatMap((x) => rows(x.views).map((v) => viewThumbKey(v.id)))
  const blobs: Array<[string, Blob]> = [], hollow: string[] = []
  for (const n of Object.values(tree?.nodes ?? {})) if (n.kind === 'file') { const b = await store.getBlob(n.id); if (b) blobs.push([`files/${n.id}/${safe(n.name)}`, b]); else hollow.push(n.name) }
  for (const v of views) { const b = await store.getBlob(v); if (b) blobs.push([`views/${v}`, b]) }
  for (const [name, r] of site?.rows ?? []) blobs.push([name, zipped(r)])
  blobs.push(...(site?.pictures ?? []), ...(viewer?.pictures ?? []))
  for (const [name, r] of viewer?.rows ?? []) blobs.push([name, zipped(r)])
  let size = blobs.reduce((n, [, b]) => n + b.size, 0), left = 0
  if (size > MAX_FULL_BYTES) return null
  // What can be made again goes in while it fits: it never leaves somebody without a copy of what cannot.
  const more = (name: string, b: Blob): void => { if (size + b.size > MAX_FULL_BYTES) left++; else { size += b.size; blobs.push([name, b]) } }
  const { rounds, shots } = await roundRows(), of = new Set(projects.projects.flatMap((p) => p.deliveries.map((d) => d.id))), mine = (key: string): boolean => of.has(key.split('#')[0])
  for (const key of rounds.filter(mine)) { const r = key.endsWith('#was') ? await getRoundBefore(key.slice(0, -4)) : await getRound(key); if (r) more(named('rounds', key, '.gz'), zipped(r)) }
  for (const key of (await clashRows()).filter(mine)) { const r = await clashRow(key); if (r) more(named('clashes', key, '.gz'), zipped(r)) }
  for (const key of shots.filter((k) => [...of].some((id) => k.startsWith(id)))) { const s = (await getShots([key]))[key]; if (s) more(named('shots', key), new Blob([s])) }

  let photosLeft = 0
  for (const [name, get, bytes] of site?.originals ?? []) { const b = size + bytes > MAX_FULL_BYTES ? null : await get(); if (b) { size += b.size; blobs.push([name, b]) } else photosLeft++ }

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
  await add(ENTRY.rest, new Blob([JSON.stringify({ kind: KIND, v: 1, at: projects.at, person: loadPerson(), tree: tree ?? { nodes: {} }, work: one && Array.isArray(work) ? work.filter((w) => (w as WorkItem | null)?.projectId === one) : work, lists, ...(one ? { one } : {}) })]))
  for (const [name, b] of blobs) await add(name, b)
  zip.end(); flush()
  if (failed) throw failed
  return { blob: new Blob(done, { type: 'application/zip' }), at: projects.at, ...(left ? { left } : {}), ...(photosLeft ? { photosLeft } : {}), ...(site?.bare ? { photosBare: site.bare } : {}), ...(missing.length ? { missing } : {}), ...(hollow.length ? { hollow } : {}) }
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

export type FullResult = (RestoreResult & { ok: true; /** Photos of the site that were not here. */ photos?: number; /** They were here without their picture, and have it again. */ photosMended?: number; /** Photos that are not whole: there was no room, or the copy came without them. */ photosLost?: number; /** The copy itself had no picture of them. */ photosBare?: number; /** This browser had no name, and signs with the one of the copy from now on. */ signs?: string; /** With their contents. */ files: number; /** Names of the files the copy lists without their contents, and that are not here either. Absent = none. */ hollow?: string[]; /** Rounds, clashes or pictures that could not be read or did not fit. They can be made again: nothing that was decided is in them. Absent = none. */ missing?: number }) | (RestoreResult & { ok: false })

export async function restoreFullBackup(z: Blob, store: CdeStore = localCdeStore): Promise<FullResult> {
  const c = { on: null as ReturnType<typeof comes> | null }
  try { return await bringBack(z, store, c) } finally { c.on?.end() }
}
async function bringBack(z: Blob, store: CdeStore, c: { on: ReturnType<typeof comes> | null }): Promise<FullResult> {
  const bad = { ok: false, why: 'not-a-backup' } as const, full = { ok: false, why: 'no-room' } as const
  const whole = await zipEntries(z).catch(() => null), gone = new Set<string>()
  /** What has been read of it, or did not have to be. */
  const past = (which: (name: string) => boolean): void => { for (const n of whole?.keys() ?? []) if (which(n)) gone.add(n); c.on?.at(gone.size / (whole?.size || 1)) }
  const entries = whole && new Map([...whole].map(([name, get]) => [name, () => { past((n) => n === name); return get() }] as const))
  const text = async (n: string): Promise<string> => (await entries?.get(n)?.())?.text() ?? ''
  let rest: { kind?: string; person?: unknown; tree?: unknown; work?: unknown; lists?: Record<string, unknown>; one?: unknown }
  const projects = await text(ENTRY.projects)
  try { rest = JSON.parse(await text(ENTRY.rest)) } catch { return bad }
  if (rest?.kind !== KIND || !readBackup(projects)) return bad
  c.on = comes((z as { name?: string }).name ?? '')

  const here = await store.load(), me = loadPerson(), other = typeof rest.person === 'string' ? rest.person.trim().slice(0, 120) : ''
  // An empty browser is the same person on another computer; one with work in it and another name is a colleague.
  // With one project alone somebody else is always who opens it.
  const moved = !!other && !rest.one && !me && !rows(json('ifc-ws-checklists')).length && !(json(WORK) as unknown[] | null)?.length && !Object.keys(here?.nodes ?? {}).length
  if (other && !moved && other.toLowerCase() !== me.toLowerCase()) {
    const lists = rest.lists?.['ifc-ws-checklists']
    rest = { ...rest, tree: asSeenHere(rest.tree, other, me), work: asSeenHere(rest.work, other, me), lists: { ...rest.lists, 'ifc-ws-checklists': asSeenHere(lists, other, me, LIST_ME) } }
  }

  // The files first: if they do not fit, what did is taken out and nothing has changed.
  const { state, added } = mergeTree(here ?? { nodes: {} }, rest.tree)
  // In the tree and without its contents: a browser that was cleared. They come back too.
  const hollow = new Set<string>()
  for (const name of entries!.keys()) { const [dir, id] = name.split('/'); if (dir === 'files' && here && has(here.nodes, id) && !(await store.getBlob(id))) hollow.add(id) }
  const put: string[] = [], undo = async (): Promise<typeof full> => { await store.deleteBlobs(put); return full }
  const keep = async (id: string, get: () => Promise<Blob>): Promise<boolean> => {
    const b = await get(); put.push(id)
    await store.putBlob(id, new Blob([b], { type: id.startsWith('view:') ? 'image/jpeg' : '' }))
    return (await store.getBlob(id))?.size === b.size
  }
  for (const [name, get] of entries!) {
    const [dir, id] = name.split('/')
    const wanted = dir === 'files' ? added.some((f) => f.id === id) || hollow.has(id) : dir === 'views' && id?.startsWith('view:') && !(await store.getBlob(id))
    if (wanted && !(await keep(id, get))) return undo()
  }
  const was = new Map<string, string | null>()
  const write = (k: string, v: unknown): void => { was.set(k, localStorage.getItem(k)); saveText(k, JSON.stringify(v)) }
  const back = (): void => was.forEach((v, k) => { if (v === null) localStorage.removeItem(k); else saveText(k, v) })
  try {
    for (const k of LISTS) { const theirs = rows(rest.lists?.[k]); if (theirs.length) write(k, addMissing(rows(json(k)), theirs)) }
    const work = (v: unknown): WorkItem[] => (Array.isArray(v) ? v.flatMap((x) => cleanItem(x) ?? []) : []), theirs = work(rest.work)
    if (theirs.length) write(WORK, mergeWork(work(json(WORK)), theirs))
    if (added.length || Object.keys(state.nodes).length) { was.set(CDE, localStorage.getItem(CDE)); await store.save(state, here ?? undefined) }
  } catch { back(); return undo() }
  past((n) => /^(files|views)\//.test(n))
  const saved = await store.load()
  if (added.some((f) => !saved?.nodes[f.id])) { back(); return undo() }
  const r = await restoreBackup(projects)
  if (r.ok && moved) savePerson(other)
  if (!r.ok) return r
  const open = async (b: Blob): Promise<unknown> => unzipped(new Uint8Array(await b.arrayBuffer()))
  const missing = await restoreRounds(entries!) + await siteIn(entries!, open); past((n) => /^(rounds|clashes|shots)\//.test(n))
  const site = await proofsIn(entries!, loadProjects().map((p) => p.id), open)
  tellRestored()
  const theirs = new Set(Object.values((rest.tree as CdeState | null)?.nodes ?? {}).map((n) => n?.id)), empty: string[] = []
  for (const n of Object.values(saved?.nodes ?? {})) if (n.kind === 'file' && theirs.has(n.id) && !(await store.getBlob(n.id))) empty.push(n.name)
  return { ...r, files: put.filter((id) => !id.startsWith('view:')).length, ...(empty.length ? { hollow: empty } : {}), ...(missing ? { missing } : {}), ...(site.photos ? { photos: site.photos } : {}), ...(site.mended ? { photosMended: site.mended } : {}), ...(site.lost ? { photosLost: site.lost } : {}), ...(site.bare ? { photosBare: site.bare } : {}), ...(moved ? { signs: other } : {}) }
}

/** After the projects: each one goes with its delivery, and only when there is none here. How many could not be. */
async function restoreRounds(entries: ReadonlyMap<string, () => Promise<Blob>>): Promise<number> {
  const home = new Map(loadProjects().flatMap((p) => p.deliveries.map((d) => [d.id, p.id] as const)))
  let missing = 0
  for (const [name, get] of entries) {
    const m = /^(rounds|clashes|shots)\/([^/]+?)(?:\.gz)?$/.exec(name)
    if (!m) continue
    try {
      const key = decodeURIComponent(m[2]), id = key.split('#')[0], at = home.get(id)
      if (m[1] === 'shots') {
        const url = await (await get()).text()
        if (![...home.keys()].some((d) => key.startsWith(d)) || !/^data:image\/(jpeg|png|webp);base64,[\w+/=]+$/.test(url)) continue
        if (!(await getShots([key]))[key] && !(await putShot(key, url))) missing++
        continue
      }
      if (!at) continue
      const v = unzipped(new Uint8Array(await (await get()).arrayBuffer()))
      if (m[1] === 'clashes') { if (!(await restoreClashRow(key, key === id && v && typeof v === 'object' ? { ...v, projectId: at } : v))) missing++; continue }
      const r = readRound(v)
      // The one put aside is of the project it came from (../round/separate).
      if (!r || r.id !== id || (key !== id && key !== `${id}#was`)) { missing++; continue }
      if (!(await restoreRound(key, key === id && r.projectId !== at ? { ...r, projectId: at } : r))) missing++
    } catch { missing++ }
  }
  return missing
}

export const isZip = async (f: Blob): Promise<boolean> => { const b = new Uint8Array(await f.slice(0, 2).arrayBuffer()); return b[0] === 0x50 && b[1] === 0x4b }
