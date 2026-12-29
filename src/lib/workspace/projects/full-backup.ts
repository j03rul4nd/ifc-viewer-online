// ─── Everything, to take to another computer ─────────────────────────────────
// The projects backup (backup.ts) is small and is for every week. This one is a
// ZIP with that same file plus the rest of the workspace: the files themselves,
// their folders, scenes, tasks, client pages, checklists, goals, and the rounds,
// their clashes and their pictures. When it does not fit in one it goes in parts
// (copy/parts.ts, copy/open.ts). Restoring only adds: what is already in this
// browser wins, and nothing is doubled.

import { localCdeStore, type CdeStore } from '../cde/store'
import type { CdeFile, CdeNode, CdeState } from '../cde/model'
import { saveText } from '../keep/keep'
import { canOpen, tellRestored } from '../keep/state'
import { comes } from '../keep/coming'
import { cleanItem, WORK_CAME } from '../work/store'
import type { WorkItem } from '../work/model'
import { restoreClashRow } from '../round-clash/store'
import { laterRound } from '../round/stale'
import { getShots, putShot, readRound, restoreKnownIds, restoreRound, restoreRules, restoreSnapshot } from '../round/store'
import { hash, MOST_PRINT, proofsIn, sortOf } from '../../evidence/copy'
import { evidenceRows, keepSiteModel, siteModelKept, type SiteModel } from '../../evidence/store'
import { viewsIn } from '../../covers/store'
import { NO_PROJECT } from '../work/extra'
import { bcfIn } from '../bcf/store'
import { notBefore, storedIssues } from '../issues/store'
import { siteIn } from '../../site/site-copy'
import { loadPerson, namesCame, personThen, savePerson } from './gate'
import { inItsPlace, movedOptions } from './lines-join'
import { loadProjects } from './store'
import { addMissing, asSeenHere, json, joinLog, LIST_ME, LISTS, mergeWork, policyIn, rows, WORK } from './written'
import type { Agreed } from '../share/twice'
import { both, NOTHING, workAside } from './unkept'
import { readBackup, restoreBackup, type Backup, type Lacking, type RestoreResult } from './backup'
import { awaitedOf, gatherParts, lacksOf, type Came, type Lacks, type Short } from './copy/open'
import { ONE as ENTRY, planOf, prepareCopy } from './copy/parts'
import { collect, GROUNDS, keyOf, KIND, treeOf, unflat, type Named } from './copy/things'
import { bytesOf, Damaged, MAX_FULL_BYTES, roomOf, unzipped, zipEntries, zipped } from './copy/zip'

const CDE = 'ifc:workspace-cde:v1'
export { addMissing, asSeenHere, mergeWork, MAX_FULL_BYTES, prepareCopy, treeOf, unzipped, zipEntries, zipped }

const has = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k)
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

export interface Gathered { projects: Backup; /** The rest of the workspace that is text. */ rest: Record<string, unknown>; /** Each thing by its name in the copy. */ blobs: Array<[string, Blob]>; hollow: string[]; missing: Lacking[] }
/** What there is of everything, or of one project (`one`), without putting it in a file (../share). Null when it is more than `most` bytes. */
export async function gather(store: CdeStore = localCdeStore, one?: string, most = MAX_FULL_BYTES): Promise<Gathered | null> {
  const got = await collect(store, one), blobs = [...got.base]
  if (got.things.reduce((n, t) => n + t.size + roomOf(t.name), 0) > most) return null
  for (const t of got.things) { const b = await t.get(); if (b) blobs.push([t.name, b]) }
  return { projects: got.projects, rest: got.rest, blobs, hollow: got.hollow.map((h) => h.name), missing: got.missing }
}

/** In one file, for whoever cannot choose: null when it does not fit in one, not even without the originals of the photos. The window (FullCopy.tsx) makes it in parts. */
export async function makeFullBackup(store: CdeStore = localCdeStore, one?: string): Promise<{ blob: Blob; at: string; /** Photos of the site that go without their original, only with the working copy. Absent = none. */ photosLeft?: number; /** Photos of the site that go without any picture, because this browser has none. */ photosBare?: number; /** What this browser did not let us read. Absent = nothing. */ missing?: Lacking[]; /** Files, documents, videos and scans whose contents this browser no longer has: their names are in the copy, they are not. Absent = none. */ hollow?: string[] } | null> {
  const got = await collect(store, one), whole = planOf(got), copy = whole.parts.length > 1 || whole.left.some((l) => l.why === 'too-big') ? planOf(got, { light: true }) : whole
  if (copy.parts.length > 1 || copy.left.some((l) => l.why === 'too-big')) return null
  const blob = await copy.make(1), { missing } = copy, away = copy.left.filter((l) => l.why === 'not-here'), photos = away.filter((l) => l.sort === 'photo').length, hollow = away.flatMap((l) => (l.sort === 'photo' ? [] : [l.name])), asked = copy.left.filter((l) => l.why === 'asked').length
  return { blob, at: copy.at, ...(asked ? { photosLeft: asked } : {}), ...(photos ? { photosBare: photos } : {}), ...(missing.length ? { missing } : {}), ...(hollow.length ? { hollow } : {}) }
}

// ── In ────────────────────────────────────────────────────────────────────────

export type FullResult = (RestoreResult & { ok: true; /** Photos of the site that were not here. */ photos?: number; /** They were here without their picture, and have it again. */ photosMended?: number; /** Photos that are not whole: there was no room, or the copy came without them. */ photosLost?: number; /** The copy itself had no picture of them. */ photosBare?: number; /** This browser had no name, and signs with the one of the copy from now on. */ signs?: string; /** With their contents. */ files: number; /** Names of the files the copy lists without their contents, and that are not here either. Absent = none. */ hollow?: string[]; /** Rounds, clashes or pictures that could not be read or did not fit. They can be made again: nothing that was decided is in them. Absent = none. */ missing?: number; /** New documents, and videos and scans. Absent = none. */ documents?: number; heavy?: number; /** What is not whole here, by name. Absent = nothing. */ short?: Short[]; /** Parts of the copy that have not come, with what is in them and is not here. Absent = none. */ lacks?: Lacks[]; /** Files that were chosen and are not a copy, or are cut short. Absent = none. */ shut?: string[]; /** The list of the ZIP is damaged: there was more in it. */ cut?: true }) | (RestoreResult & { ok: false }) | { ok: false; /** Its text is damaged, or its files are of two different copies: nothing changed. */ why: 'damaged' | 'two-copies' }

/** `z`: a copy, or the parts of one, all or some, in any order. */
export async function restoreFullBackup(z: Blob | readonly Blob[], store: CdeStore = localCdeStore): Promise<FullResult> {
  const files: readonly Blob[] = Array.isArray(z) ? z as readonly Blob[] : [z as Blob], c = await gatherParts(files)
  if (typeof c === 'string') return { ok: false, why: c }
  const on = { on: null as ReturnType<typeof comes> | null }, damaged = new Set<string>()
  try {
    const r = await bringEntries(c.entries, store, on, () => { on.on = comes((files[0] as { name?: string }).name ?? '') }, { damaged, awaited: awaitedOf(c) })
    return r.ok ? await said(r, c, store, damaged) : r
  } finally { on.on?.end() }
}
/** What is not here of all that the copy has, by name. */
async function said(r: FullResult & { ok: true }, c: Came, store: CdeStore, damaged: ReadonlySet<string>): Promise<FullResult> {
  const { lacks, short } = await lacksOf(c, store, damaged), all: Short[] = c.lines ? short : await namesOf(damaged), bare = (r.short ?? []).filter((x) => !all.some((y) => y.name === x.name && y.sort === x.sort))
  delete r.short
  return { ...r, ...(all.length || bare.length ? { short: [...all, ...bare] } : {}), ...(lacks.length ? { lacks } : {}), ...(c.shut.length ? { shut: c.shut } : {}), ...(c.cut ? { cut: true as const } : {}) }
}
/** A copy of before has no list of its own: a photo is called as its record says. */
async function namesOf(damaged: ReadonlySet<string>): Promise<Short[]> {
  const out = new Map<string, Short>(), of = new Map<string, unknown>()
  if ([...damaged].some((n) => n.startsWith('photos/'))) for (const id of [...loadProjects().map((p) => p.id), NO_PROJECT]) { const e = await evidenceRows(id); if (e && e !== 'none') for (const p of e.proofs) of.set(encodeURIComponent(String((p as { id?: unknown } | null)?.id)), p) }
  for (const n of damaged) {
    const [dir, id, ...rest] = n.split('/'), p = of.get(id) as { name?: string; bytes?: number } | undefined, what: Named = dir === 'photos' && p ? { sort: sortOf(p), name: p.name ?? id, size: p.bytes ?? 0 } : dir === 'files' ? { sort: /\.ifc\w*$/i.test(n) ? 'model' : 'document', name: rest.join('/') || id, size: 0 } : { sort: 'rest', name: n, size: 0 }
    out.set(`${dir}/${id}`, { ...what, why: 'damaged' })
  }
  return [...out.values()]
}
/** The same from things that are not in a file: each one is asked for only when it is needed here. `o.damaged` is filled with the names of what is not as it was put in; `o.awaited`: what comes later. */
export async function bringEntries(whole: ReadonlyMap<string, () => Promise<Blob>> | null, store: CdeStore = localCdeStore, c: { on: ReturnType<typeof comes> | null } = { on: null }, ours: () => void = () => undefined, { damaged = new Set(), awaited = new Set(), agreed, still }: { damaged?: Set<string>; awaited?: ReadonlySet<string>; /** What both had the last time (../share/twice). */ agreed?: Agreed; /** In a project that several share: nobody has changed that thing here since then. */ still?: (name: string) => boolean } = {}): Promise<FullResult> {
  const bad = { ok: false, why: 'not-a-backup' } as const, full = { ok: false, why: 'no-room' } as const, gone = new Set<string>()
  /** What has been read of it, or did not have to be. */
  const past = (which: (name: string) => boolean): void => { for (const n of whole?.keys() ?? []) if (which(n)) gone.add(n); c.on?.at(gone.size / (whole?.size || 1)) }
  const entries = whole && new Map([...whole].map(([name, get]) => [name, () => { past((n) => n === name); return get().catch((e: unknown) => { if (e instanceof Damaged) damaged.add(name); throw e }) }] as const))
  const text = async (n: string): Promise<string> => (await entries?.get(n)?.())?.text() ?? ''
  let rest: { kind?: string; person?: unknown; tree?: unknown; work?: unknown; lists?: Record<string, unknown>; log?: unknown; policy?: unknown; one?: unknown; covers?: unknown; number?: unknown; grounds?: unknown; names?: unknown }, projects: string
  try { projects = await text(ENTRY.projects); rest = JSON.parse(await text(ENTRY.rest)) } catch (e) { if (damaged.size) return { ok: false, why: 'damaged' }; if (e instanceof SyntaxError) return bad; throw e }
  if (rest?.kind !== KIND || !readBackup(projects)) return bad
  ours()

  const here = await store.load(), me = loadPerson(), other = typeof rest.person === 'string' ? rest.person.trim().slice(0, 120) : ''
  // An empty browser is the same person on another computer; one with work in it and another name is a colleague.
  // With one project alone somebody else is always who opens it.
  const moved = !!other && !rest.one && !me && !rows(json('ifc-ws-checklists')).length && !(json(WORK) as unknown[] | null)?.length && !Object.keys(here?.nodes ?? {}).length
  if (other && !moved && other.toLowerCase() !== me.toLowerCase()) {
    const lists = rest.lists?.['ifc-ws-checklists'], then = personThen(rest.names, other)
    rest = { ...rest, tree: asSeenHere(rest.tree, other, me, undefined, then), work: asSeenHere(rest.work, other, me, undefined, then), lists: { ...rest.lists, 'ifc-ws-checklists': asSeenHere(lists, other, me, LIST_ME, then) } }
  }

  // The files first: if they do not fit, what did is taken out and nothing has changed.
  const { state, added } = mergeTree(here ?? { nodes: {} }, rest.tree)
  // In the tree and without its contents: a browser that was cleared. They come back too.
  const hollow = new Set<string>()
  for (const name of entries!.keys()) { const [dir, id] = name.split('/'); if (dir === 'files' && here && has(here.nodes, id) && !(await store.getBlob(id))) hollow.add(id) }
  // What each model was when it was delivered: one that somebody changed inside the ZIP is not that version.
  const prints = new Map(readBackup(projects)!.projects.flatMap((p) => p.deliveries.flatMap((d) => (d.fileId && /^[0-9a-f]{64}$/.test(d.sha256) && /\.ifc$/i.test(d.fileName) ? [[d.fileId, d] as const] : []))))
  const put: string[] = [], undo = async (): Promise<typeof full> => { await store.deleteBlobs(put); return full }
  const keep = async (id: string, get: () => Promise<Blob>): Promise<boolean> => {
    // One that is damaged stays without its contents, and is named; the others come in.
    const b = await get().catch((e: unknown) => { if (e instanceof Damaged) return null; throw e })
    if (!b) return true
    const d = prints.get(id)
    if (d && b.size === d.size && b.size <= MOST_PRINT && (await hash(b)) !== d.sha256) { for (const n of entries!.keys()) if (n.startsWith(`files/${id}/`)) damaged.add(n); return true }
    put.push(id)
    await store.putBlob(id, new Blob([b], { type: id.startsWith('view:') ? 'image/jpeg' : '' }))
    return (await store.getBlob(id))?.size === b.size
  }
  for (const [name, get] of entries!) {
    const [dir, id] = name.split('/')
    const wanted = dir === 'files' ? added.some((f) => f.id === id) || hollow.has(id) : dir === 'views' && id?.startsWith('view:') && !(await store.getBlob(id))
    if (wanted && !(await keep(id, get))) return undo()
  }
  let aside = NOTHING
  const was = new Map<string, string | null>()
  const write = (k: string, v: unknown): void => { was.set(k, localStorage.getItem(k)); saveText(k, JSON.stringify(v)) }
  const back = (): void => was.forEach((v, k) => { if (v === null) localStorage.removeItem(k); else saveText(k, v) })
  try {
    for (const k of LISTS) { const theirs = rows(rest.lists?.[k]); if (theirs.length) write(k, addMissing(rows(json(k)), theirs)) }
    const work = (v: unknown): WorkItem[] => (Array.isArray(v) ? v.flatMap((x) => cleanItem(x) ?? []) : []), theirs = work(rest.work)
    if (theirs.length) { const here = work(json(WORK)), all = mergeWork(here, theirs, agreed, me); aside = workAside(here, theirs, all); write(WORK, all) }
    if (added.length || Object.keys(state.nodes).length) { was.set(CDE, localStorage.getItem(CDE)); await store.save(state, here ?? undefined) }
  } catch { back(); return undo() }
  past((n) => /^(files|views)\//.test(n))
  const saved = await store.load()
  if (added.some((f) => !saved?.nodes[f.id])) { back(); return undo() }
  const came = was.has(WORK) && was.get(WORK) !== localStorage.getItem(WORK)
  const first = !(await storedIssues())?.length, r = await restoreBackup(projects, agreed)
  if (r.ok && moved) { savePerson(other); namesCame(rest.names) }
  if (!r.ok) return r
  if (aside.unkept.length || aside.renumbered.length) r.aside = both(r.aside ?? NOTHING, aside)
  // The tasks and the conversations came in their own place.
  const without = r.without?.filter((q) => q !== 'work'); if (without?.length) r.without = without; else delete r.without
  joinLog(rest.log); policyIn(rest.policy); await viewsIn(rest.covers)
  if (first && typeof rest.number === 'number') await notBefore(rest.number)
  const grounds = rows(rest.grounds), had = rows(json(GROUNDS)); if (grounds.length && addMissing(had, grounds).length > had.length) try { localStorage.setItem(GROUNDS, JSON.stringify(addMissing(had, grounds))) } catch { /* each project has its own */ }
  if (came && typeof dispatchEvent === 'function') dispatchEvent(new Event(WORK_CAME))
  const open = async (b: Blob): Promise<unknown> => unzipped(new Uint8Array(await b.arrayBuffer()))
  const missing = await restoreRounds(entries!, still) + await siteIn(entries!, open) + await bcfIn(entries!, new Set((await storedIssues())?.map((i) => i.guid))); past((n) => /^(rounds|clashes|shots|rules|ids|snapshots|plans)\//.test(n))
  const site = await proofsIn(entries!, [...loadProjects().map((p) => p.id), NO_PROJECT], open, awaited, damaged)
  tellRestored()
  const theirs = new Set(Object.values((rest.tree as CdeState | null)?.nodes ?? {}).map((n) => n?.id)), empty: string[] = []
  for (const n of Object.values(saved?.nodes ?? {})) if (n.kind === 'file' && theirs.has(n.id) && !(await store.getBlob(n.id)) && !awaited.has(`files/${n.id}`) && ![...damaged].some((d) => keyOf(d) === `files/${n.id}`)) empty.push(n.name)
  return { ...r, files: put.filter((id) => !id.startsWith('view:')).length, ...(empty.length ? { hollow: empty } : {}), ...(missing ? { missing } : {}), ...(site.photos ? { photos: site.photos } : {}), ...(site.mended ? { photosMended: site.mended } : {}), ...(site.lost ? { photosLost: site.lost } : {}), ...(site.bare ? { photosBare: site.bare } : {}), ...(site.documents ? { documents: site.documents } : {}), ...(site.heavy ? { heavy: site.heavy } : {}), ...(site.short ? { short: site.short.map(({ bare, ...x }): Short => ({ ...x, why: bare ? 'not-in-copy' : 'not-kept' })) } : {}), ...(moved ? { signs: other } : {}) }
}

/** After the projects: each one goes with its delivery, when there is none here or the one of here is of before (../round/store, `later`). How many could not be. */
async function restoreRounds(entries: ReadonlyMap<string, () => Promise<Blob>>, still?: (name: string) => boolean): Promise<number> {
  const home = new Map(loadProjects().flatMap((p) => p.deliveries.map((d) => [d.id, p.id] as const)))
  const moved = movedOptions(loadProjects())
  let missing = 0
  for (const [name, get] of entries) {
    const m = /^(rounds|clashes|shots|rules|ids|snapshots|plans)\/([^/]+?)(?:\.gz)?$/.exec(name)
    if (!m) continue
    try {
      const key = decodeURIComponent(m[2]), id = key.split('#')[0], at = home.get(id)
      if (m[1] === 'shots') {
        const url = await (await get()).text()
        if (![...home.keys()].some((d) => key.startsWith(d)) || !/^data:image\/(jpeg|png|webp);base64,[\w+/=]+$/.test(url)) continue
        if (!(await getShots([key]))[key] && !(await putShot(key, url))) missing++
        continue
      }
      if (m[1] === 'rules') { if (!(await restoreRules(key, unzipped(await bytesOf(await get()))))) missing++; continue }
      if (!at) continue
      if (m[1] === 'snapshots') { if (!(await restoreSnapshot(key, new Blob([await get()])))) missing++; continue }
      const v = unzipped(await bytesOf(await get()))
      if (m[1] === 'ids') { if (!(await restoreKnownIds(key, v))) missing++; continue }
      if (m[1] === 'plans') { if (!(await siteModelKept(key)) && !(await keepSiteModel(key, unflat(v) as SiteModel))) missing++; continue }
      if (m[1] === 'clashes') { if (!(await restoreClashRow(key, key === id && v && typeof v === 'object' ? { ...v, projectId: at, ...(Array.isArray((v as { sides?: unknown }).sides) ? { sides: (v as { sides: Array<{ deliveryId: string }> }).sides.map((x) => (x ? inItsPlace(x, moved) : x)) } : {}) } : v, still && ((at) => still(name) || at.theirs > at.mine)))) missing++; continue }
      const r = readRound(v)
      // The one put aside is of the project it came from (../round/separate).
      if (!r || r.id !== id || (key !== id && key !== `${id}#was`)) { missing++; continue }
      const p = loadProjects().find((x) => x.id === at)
      if (!(await restoreRound(key, key === id ? { ...r, projectId: at, stream: inItsPlace({ deliveryId: id, stream: r.stream }, moved).stream } : r, key === id && p ? laterRound(p, still && (() => still(name))) : undefined))) missing++
    } catch { missing++ }
  }
  return missing
}

export const isZip = async (f: Blob): Promise<boolean> => { const b = new Uint8Array(await f.slice(0, 2).arrayBuffer()); return b[0] === 0x50 && b[1] === 0x4b }
