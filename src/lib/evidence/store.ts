// ─── Where the proofs live ───────────────────────────────────────────────────
// IndexedDB on this device. A photo of the site cannot be made again, so:
//   - its record is written before anything else, and nothing is said to be
//     kept until the disk says it;
//   - what somebody says of it is added inside one transaction, so two tabs
//     never tread on each other;
//   - a record this version cannot read stays where it is, is counted, and goes
//     in the backup.
// The pictures are apart, by what they are: two projects share them.

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import type { GeorefExtraction } from '../geo/geo-types'
import type { Axes } from './axis-read'
import { dropCuts } from './cuts'
import { dropFaces } from '../workspace/papers/faces-store'
import { dropNote } from './left-out'
import type { FitFacts } from './fit-read'
import type { CountedStorey, Plan } from './plan'
import type { Room } from './rooms'
import { dropRows } from './rows'
import type { Link, Proof, Said, SiteMap } from './types'
import type { VisitNote } from './visits'

export const EVIDENCE_DB = 'ifc-workspace-evidence'
const PROOFS = 'proofs', FILES = 'files', NOTES = 'notes', PLANS = 'plans', MAPS = 'maps', BY = 'projectId'
export type Size = 'thumb' | 'work' | 'original'
const keyOf = (projectId: string, id: string): string => `${projectId}|${id}`, fileKey = (id: string, s: Size): string => `${id}|${s}`

function open(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  return new Promise((res) => {
    try {
      const r = indexedDB.open(EVIDENCE_DB, 2)
      r.onupgradeneeded = () => {
        const d = r.result, no = (n: string): boolean => !d.objectStoreNames.contains(n)
        if (no(PROOFS)) d.createObjectStore(PROOFS).createIndex(BY, BY)
        if (no(FILES)) d.createObjectStore(FILES)
        if (no(NOTES)) d.createObjectStore(NOTES, { keyPath: 'id' }).createIndex(BY, BY)
        if (no(PLANS)) d.createObjectStore(PLANS)
        if (no(MAPS)) d.createObjectStore(MAPS, { keyPath: BY })
      }
      r.onsuccess = () => res(r.result)
      r.onerror = r.onblocked = () => res(null)
    } catch { res(null) }
  })
}

/** One transaction. Not `ok`: nothing of it was written. */
async function run<T>(stores: string[], mode: IDBTransactionMode, f: (os: (name: string) => IDBObjectStore, out: (v: T) => void, stop: () => void) => void): Promise<{ ok: boolean; value: T | null }> {
  const d = await open()
  if (!d) return { ok: false, value: null }
  return new Promise((res) => {
    let value: T | null = null
    try {
      const t = d.transaction(stores, mode, { durability: 'strict' })
      t.oncomplete = () => { d.close(); res({ ok: true, value }) }
      t.onerror = t.onabort = () => { d.close(); res({ ok: false, value: null }) }
      f((n) => t.objectStore(n), (v) => { value = v }, () => t.abort())
    } catch { d.close(); res({ ok: false, value: null }) }
  })
}

const isProof = (v: unknown): v is Proof => { const p = v as Proof; return !!p && typeof p === 'object' && p.v === 1 && typeof p.id === 'string' && typeof p.name === 'string' && p.read?.v === 1 && Array.isArray(p.said) && !!p.kept }

export const isPaper = (p: Pick<Proof, 'kind'>): boolean => p.kind === 'document' || p.kind === 'scan'

export interface Evidence { /** Photos and videos. */ proofs: Proof[]; /** Plans, pictures of plans and documents. */ papers: Proof[]; notes: Array<VisitNote & { id: string }>; /** There, and not readable by this version of the app. */ unread: number; /** False: the storage did not open, so "there are none" is not known. */ ok: boolean }
const NONE: Evidence = { proofs: [], papers: [], notes: [], unread: 0, ok: true }

export async function evidenceOf(projectId: string): Promise<Evidence> {
  const { ok, value } = await run<{ p: unknown[]; n: unknown[] }>([PROOFS, NOTES], 'readonly', (os, out) => {
    const v: { p: unknown[]; n: unknown[] } = { p: [], n: [] }; out(v)
    const a = os(PROOFS).index(BY).getAll(projectId); a.onsuccess = () => { v.p = a.result }
    const b = os(NOTES).index(BY).getAll(projectId); b.onsuccess = () => { v.n = b.result }
  })
  if (!ok || !value) return { ...NONE, ok: false }
  const all = value.p.filter(isProof).sort((a, b) => (a.addedAt + a.name < b.addedAt + b.name ? -1 : 1))
  return { proofs: all.filter((p) => !isPaper(p)), papers: all.filter(isPaper), notes: value.n as Evidence['notes'], unread: value.p.length - all.length, ok: true }
}

// ── Changes, here and in the other tabs ───────────────────────────────────────

const subs = new Map<string, Set<() => void>>(), turn = new Map<string, number>()
let channel: BroadcastChannel | null = null
const tell = (projectId: string): void => { turn.set(projectId, (turn.get(projectId) ?? 0) + 1); subs.get(projectId)?.forEach((f) => f()) }
export function changed(projectId: string): void { channel ??= typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(EVIDENCE_DB); channel?.postMessage(projectId); tell(projectId) }

/** The same for who looks at several projects at once. */
export function onEvidence(projectId: string, f: () => void): () => void {
  if (!channel && typeof BroadcastChannel !== 'undefined') channel = new BroadcastChannel(EVIDENCE_DB)
  if (channel) channel.onmessage = (e: MessageEvent<string>) => tell(e.data)
  const s = subs.get(projectId) ?? new Set(); s.add(f); subs.set(projectId, s)
  return () => { s.delete(f) }
}

export function useEvidence(projectId: string | undefined): Evidence | 'loading' {
  const sub = useCallback((f: () => void) => {
    return projectId ? onEvidence(projectId, f) : () => undefined
  }, [projectId])
  const n = useSyncExternalStore(sub, () => turn.get(projectId ?? '') ?? 0, () => 0), [v, set] = useState<{ of: string; e: Evidence } | null>(null)
  useEffect(() => { let on = true; if (projectId) void evidenceOf(projectId).then((e) => { if (on) set({ of: projectId, e }) }); return () => { on = false } }, [projectId, n])
  return v && v.of === projectId ? v.e : 'loading'
}

// ── Adding ────────────────────────────────────────────────────────────────────

export type Added = 'new' | 'had' | 'had-half'
/** Never writes over one that is there: with it are the corrections of a person. `had-half`: its picture is missing, and it can be put now. */
export async function addProofs(list: readonly Proof[], /** Whoever adds many says it once in a while: each time, the page reads all of them again. */ quiet = false): Promise<Added[] | null> {
  if (!list.length) return []
  const { ok, value } = await run<Added[]>([PROOFS], 'readwrite', (os, out) => {
    const r: Added[] = list.map(() => 'new'), s = os(PROOFS); out(r)
    list.forEach((p, i) => {
      const g = s.get(keyOf(p.projectId, p.id))
      g.onsuccess = () => {
        if (!g.result) { s.put(p, keyOf(p.projectId, p.id)); return }
        r[i] = isProof(g.result) && !(g.result.kept.work && g.result.kept.original) ? 'had-half' : 'had'
      }
    })
  })
  if (ok && !quiet) changed(list[0].projectId)
  return ok ? value : null
}

/** Whoever is waiting for the picture of one photo: it comes seconds after its record, and the page is not read again for each one. */
const hoping = new Map<string, Set<() => void>>()
export function onPicture(id: string, f: () => void): () => void { const s = hoping.get(id) ?? new Set(); s.add(f); hoping.set(id, s); return () => { s.delete(f); if (!s.size && hoping.get(id) === s) hoping.delete(id) } }

/** The picture and what the record says of it, together or none. False = there is no room. */
export async function keepFile(projectId: string, id: string, files: Partial<Record<Size, Blob>>): Promise<boolean> {
  const { ok } = await run([PROOFS, FILES], 'readwrite', (os, _out, stop) => {
    const s = os(PROOFS), g = s.get(keyOf(projectId, id))
    g.onsuccess = () => {
      if (!isProof(g.result)) { stop(); return }
      for (const [size, b] of Object.entries(files)) if (b) os(FILES).put(b, fileKey(id, size as Size))
      s.put({ ...g.result, kept: { work: g.result.kept.work || !!files.work, original: g.result.kept.original || !!files.original } }, keyOf(projectId, id))
    }
  })
  if (ok && (files.work || files.thumb)) hoping.get(id)?.forEach((f) => f())
  return ok
}

export const fileOf = async (id: string, size: Size): Promise<Blob | null> => { const v = (await run<unknown>([FILES], 'readonly', (os, out) => { const r = os(FILES).get(fileKey(id, size)); r.onsuccess = () => out(r.result) })).value; return v instanceof Blob ? v : null }

/** What there is of each of these, and how big, in one go: a picture says its size without being read. Null: it could not be asked. */
export async function sizesOf(ids: readonly string[]): Promise<Map<string, Partial<Record<Size, number>>> | null> {
  if (!ids.length || !(await there())) return new Map()
  const { ok, value } = await run<Map<string, Partial<Record<Size, number>>>>([FILES], 'readonly', (os, out) => {
    const all = new Map<string, Partial<Record<Size, number>>>(), s = os(FILES); out(all)
    for (const id of new Set(ids)) for (const z of ['thumb', 'work', 'original'] as const) { const r = s.get(fileKey(id, z)); r.onsuccess = () => { if (r.result instanceof Blob) all.set(id, { ...all.get(id), [z]: r.result.size }) } }
  })
  return ok ? value : null
}
/** From a copy, the pictures of a record that this version cannot read: put where there is none, and its record says already that it has them. */
export const keepLoose = async (id: string, files: Partial<Record<Size, Blob>>): Promise<boolean> => (await run([FILES], 'readwrite', (os) => { for (const [z, b] of Object.entries(files)) if (b) { const k = fileKey(id, z as Size), r = os(FILES).get(k); r.onsuccess = () => { if (!r.result) os(FILES).put(b, k) } } })).ok

// ── What somebody says of them ────────────────────────────────────────────────

const newId = (): string => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`)
type Saying = Said extends infer S ? (S extends Said ? Omit<S, 'id' | 'at' | 'by' | 'undone'> : never) : never

/** One thing for each photo, all with one id: they are taken back together. Null = nothing was saved. */
export async function say(projectId: string, by: string, what: ReadonlyMap<string, readonly Saying[]>): Promise<string | null> {
  const id = newId(), at = new Date().toISOString()
  const { ok } = await run([PROOFS], 'readwrite', (os, _out, stop) => {
    const s = os(PROOFS)
    for (const [photo, list] of what) {
      const g = s.get(keyOf(projectId, photo))
      g.onsuccess = () => { if (!isProof(g.result)) { stop(); return } s.put({ ...g.result, said: [...g.result.said, ...list.map((x) => ({ ...x, id, at, by }) as Said)] }, keyOf(projectId, photo)) }
    }
  })
  if (ok) changed(projectId)
  return ok ? id : null
}

/** What was said with that id stays written, and counts no more. */
export async function unsay(projectId: string, id: string): Promise<boolean> {
  const at = new Date().toISOString()
  const { ok } = await run([PROOFS], 'readwrite', (os) => {
    const c = os(PROOFS).index(BY).openCursor(projectId)
    c.onsuccess = () => { const x = c.result; if (!x) return; if (isProof(x.value) && x.value.said.some((s) => s.id === id && !s.undone)) x.update({ ...x.value, said: x.value.said.map((s) => (s.id === id && !s.undone ? { ...s, undone: at } : s)) }); x.continue() }
  })
  if (ok) changed(projectId)
  return ok
}

/** What a person put for one photo, taken back: what the file says counts again. Gives what `putBack` needs. */
export async function takeBack(projectId: string, photo: string, what: ReadonlyArray<Said['what']>): Promise<string | null> {
  const at = new Date().toISOString(), k = keyOf(projectId, photo)
  const { ok } = await run([PROOFS], 'readwrite', (os, _out, stop) => { const s = os(PROOFS), g = s.get(k); g.onsuccess = () => { if (!isProof(g.result)) { stop(); return } s.put({ ...g.result, said: g.result.said.map((x) => (what.includes(x.what) && !x.undone ? { ...x, undone: at } : x)) }, k) } })
  if (ok) changed(projectId)
  return ok ? at : null
}
/** One of its links, taken back; the others stay. Gives what `putBack` needs. */
export async function dropLinks(projectId: string, photo: string, which: (v: Link) => boolean): Promise<string | null> {
  const at = new Date().toISOString(), k = keyOf(projectId, photo)
  const { ok } = await run([PROOFS], 'readwrite', (os, _out, stop) => { const s = os(PROOFS), g = s.get(k); g.onsuccess = () => { if (!isProof(g.result)) { stop(); return } s.put({ ...g.result, said: g.result.said.map((x) => (x.what === 'link' && !x.undone && which(x.value) ? { ...x, undone: at } : x)) }, k) } })
  if (ok) changed(projectId)
  return ok ? at : null
}
export async function putBack(projectId: string, photo: string, at: string): Promise<boolean> {
  const k = keyOf(projectId, photo)
  const { ok } = await run([PROOFS], 'readwrite', (os, _out, stop) => { const s = os(PROOFS), g = s.get(k); g.onsuccess = () => { if (!isProof(g.result)) { stop(); return } s.put({ ...g.result, said: g.result.said.map((x) => { if (x.undone !== at) return x; const { undone: _u, ...rest } = x; return rest as Said }) }, k) } })
  if (ok) changed(projectId)
  return ok
}

// ── The map of a project ──────────────────────────────────────────────────────

const isMap = (v: unknown): v is SiteMap => { const m = v as SiteMap; return !!m && typeof m === 'object' && m.v === 1 }
/** Null: nobody has touched the map of this project, or it is of a newer version of the app. */
export const mapOf = async (projectId: string): Promise<SiteMap | null> => { const v = (await run<unknown>([MAPS], 'readonly', (os, out) => { const r = os(MAPS).get(projectId); r.onsuccess = () => out(r.result) })).value; return isMap(v) ? v : null }
/** What changes goes over what there is at that moment, also if another tab wrote it. False: nothing was saved. */
export async function setMap(projectId: string, what: Partial<Omit<SiteMap, 'v' | 'projectId'>> | ((m: SiteMap) => Partial<Omit<SiteMap, 'v' | 'projectId'>>)): Promise<boolean> {
  const { ok } = await run([MAPS], 'readwrite', (os, _out, stop) => {
    const r = os(MAPS).get(projectId)
    r.onsuccess = () => { if (r.result && !isMap(r.result)) { stop(); return } const m: SiteMap = { v: 1, base: null, ...r.result, projectId }; os(MAPS).put({ ...m, ...(typeof what === 'function' ? what(m) : what), projectId }) }
  })
  if (ok) changed(projectId)
  return ok
}
export function useMap(projectId: string): SiteMap | null | 'loading' {
  const n = useSyncExternalStore(useCallback((f: () => void) => { const s = subs.get(projectId) ?? new Set(); s.add(f); subs.set(projectId, s); return () => { s.delete(f) } }, [projectId]), () => turn.get(projectId) ?? 0, () => 0), [v, set] = useState<{ of: string; m: SiteMap | null } | null>(null)
  useEffect(() => { let on = true; void mapOf(projectId).then((m) => { if (on) set({ of: projectId, m }) }); return () => { on = false } }, [projectId, n])
  return v && v.of === projectId ? v.m : 'loading'
}

// ── For the full copy ─────────────────────────────────────────────────────────

/** As they are stored, with the ones this version cannot read. */
export interface Rows { proofs: unknown[]; notes: unknown[]; /** The one of the project, or none. Copies from before the map have no list. */ maps?: unknown[]; /** Levels and the rest of rows.ts, from their own database. Copies from before them have no list. */ places?: unknown[] }
/** Whether anything was ever kept here: asking must not make the storage. */
const there = (): Promise<boolean> => new Promise((res) => {
  if (typeof indexedDB === 'undefined') { res(false); return }
  try {
    const r = indexedDB.open(EVIDENCE_DB); let none = false
    r.onupgradeneeded = () => { none = true; r.transaction?.abort() }
    r.onsuccess = () => { r.result.close(); res(true) }
    r.onerror = () => res(!none)
    r.onblocked = () => res(true)
  } catch { res(true) }
})

/** 'none': no photo was ever kept in this browser. Null: it cannot be read. */
export async function evidenceRows(projectId: string): Promise<Rows | 'none' | null> {
  if (!(await there())) return 'none'
  const { ok, value } = await run<Rows>([PROOFS, NOTES, MAPS], 'readonly', (os, out) => {
    const v: Rows = { proofs: [], notes: [], maps: [] }; out(v)
    const m = os(MAPS).get(projectId); m.onsuccess = () => { if (m.result) v.maps = [m.result] }
    const a = os(PROOFS).index(BY).getAll(projectId); a.onsuccess = () => { v.proofs = a.result }
    const b = os(NOTES).index(BY).getAll(projectId); b.onsuccess = () => { v.notes = b.result }
  })
  return ok ? value : null
}

/** How many photos there are in this browser, or of one project. Zero also when it cannot be read: only for what is said besides. */
export async function proofCount(projectId?: string): Promise<number> {
  if (!(await there())) return 0
  return (await run<number>([PROOFS], 'readonly', (os, out) => { const r = projectId ? os(PROOFS).index(BY).getAll(projectId) : os(PROOFS).getAll(); r.onsuccess = () => out((r.result as unknown[]).filter((p) => !isProof(p) || !isPaper(p)).length) })).value ?? 0
}
export function useProofCount(projectId: string): number {
  const [n, set] = useState(0)
  useEffect(() => { let on = true; void proofCount(projectId).then((x) => { if (on) set(x) }); return () => { on = false } }, [projectId])
  return n
}

/** Of the same photo in two places: what was said in either, and what was taken back in either stays taken back. */
function together(here: Proof, came: Proof): Proof {
  const undone = new Map([...came.said, ...here.said].flatMap((s) => (s.undone ? [[s.id, s.undone] as const] : []))), key = (s: Said): string => `${s.id}|${s.what}|${JSON.stringify(s.value)}`, have = new Set(here.said.map(key))
  const said = [...here.said, ...came.said.filter((s) => !have.has(key(s)))].map((s) => (undone.has(s.id) && !s.undone ? { ...s, undone: undone.get(s.id)! } : s)).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))
  return { ...here, said }
}

/** `want`: the photos of the copy, with what of each is here already. Null = nothing was written. */
export async function putRows(projectId: string, rows: Rows): Promise<{ fresh: number; /** Photos that were here already. */ here: Set<string>; want: Map<string, Proof['kept']> } | null> {
  const { ok, value } = await run<{ fresh: number; here: Set<string>; want: Map<string, Proof['kept']> }>([PROOFS, NOTES, MAPS], 'readwrite', (os, out) => {
    const r = { fresh: 0, here: new Set<string>(), want: new Map<string, Proof['kept']>() }, s = os(PROOFS), n = os(NOTES); out(r)
    for (const p of rows.proofs) {
      const id = (p as { id?: unknown } | null)?.id
      if (typeof id !== 'string' || !id || id.includes('|')) continue
      const g = s.get(keyOf(projectId, id))
      g.onsuccess = () => {
        // Of a newer version of the app: kept as it is, it will know.
        if (!isProof(p)) { if (!g.result) s.put({ ...(p as object), projectId }, keyOf(projectId, id)); return }
        if (g.result && !isProof(g.result)) return
        const had = g.result ? g.result.kept : { work: false, original: false }
        r.want.set(id, had)
        // A plan is kept with the photos, and nobody calls it one.
        if (p.kind !== 'document') { if (g.result) r.here.add(id); else r.fresh++ }
        s.put(g.result ? together(g.result, p) : { ...p, projectId, kept: had }, keyOf(projectId, id))
      }
    }
    // What is here stays as it is; the sheets and zones that only the copy has come back.
    const map = rows.maps?.[0], here = map && typeof map === 'object' ? os(MAPS).get(projectId) : null
    if (here) here.onsuccess = () => { 
      const had: unknown = here.result, more = map as Partial<SiteMap>, plus = <T extends { id: string }>(a: T[] | undefined, b: T[] | undefined): T[] => [...(a ?? []), ...(Array.isArray(b) ? b : []).filter((x) => !a?.some((y) => y.id === x.id))]
      if (!had) os(MAPS).put({ ...more, projectId }); else if (isMap(had)) os(MAPS).put({ ...had, over: plus(had.over, more.over), zones: plus(had.zones, more.zones), own: plus(had.own, more.own), land: plus(had.land, more.land) })
    }
    for (const x of rows.notes) { const id = (x as { id?: unknown } | null)?.id; if (typeof id !== 'string') continue; const g = n.get(id); g.onsuccess = () => { if (!g.result) n.put({ ...(x as object), projectId }) } }
  })
  if (ok) changed(projectId)
  return ok ? value : null
}

/** Neither its picture nor its original is here: only what it says. It happens when the page was closed while they were being kept. */
export const isBare = (p: Pick<Proof, 'kept'>): boolean => !p.kept.work && !p.kept.original

// ── What was taken from each version: it can be made again ────────────────────

/** The storeys of a version, their plans, its rooms and its place on the map. `v` goes up when they are made another way. */
export interface SiteModel { v: 1; storeys: CountedStorey[]; plans: Plan[]; rooms: Room[]; geo: GeorefExtraction | null; /** Its joints, abutments and piers were asked for: absent in the ones kept before. */ kinds?: true; /** Absent in the ones that were kept before it was read. */ fit?: FitFacts; /** Of a road, a railway or a bridge. */ axes?: Axes }
export const siteModelKept = async (deliveryId: string): Promise<SiteModel | null> => { const v = (await run<SiteModel>([PLANS], 'readonly', (os, out) => { const r = os(PLANS).get(deliveryId); r.onsuccess = () => out(r.result) })).value; return v?.v === 1 && Array.isArray(v.storeys) && Array.isArray(v.plans) && Array.isArray(v.rooms) ? v : null }
export const keepSiteModel = async (deliveryId: string, m: SiteModel): Promise<boolean> => (await run([PLANS], 'readwrite', (os) => { os(PLANS).put(m, deliveryId) })).ok
export const dropSiteModels = async (deliveryIds: readonly string[]): Promise<void> => { if (deliveryIds.length && await there()) await run([PLANS], 'readwrite', (os) => { for (const id of deliveryIds) os(PLANS).delete(id) }) }

// ── Taking away ───────────────────────────────────────────────────────────────

/** Of these photos (all, without a list). Their pictures go too, unless another project has them. */
export async function dropProofs(projectId: string, ids?: readonly string[]): Promise<boolean> {
  if (!ids && !(await dropRows(projectId))) return false
  if (!ids) dropNote(projectId)
  if (!(await there())) return true
  const gone: string[] = []
  const { ok } = await run([PROOFS, FILES, NOTES, MAPS], 'readwrite', (os) => {
    const s = os(PROOFS), all = s.getAllKeys()
    all.onsuccess = () => {
      const keys = all.result.map(String), mine = keys.filter((k) => k.startsWith(`${projectId}|`) && (!ids || ids.includes(k.slice(projectId.length + 1))))
      const left = new Set(keys.filter((k) => !mine.includes(k)).map((k) => k.slice(k.lastIndexOf('|') + 1)))
      for (const k of mine) { s.delete(k); const id = k.slice(k.lastIndexOf('|') + 1); if (left.has(id)) continue; gone.push(id); for (const z of ['thumb', 'work', 'original'] as const) os(FILES).delete(fileKey(id, z)) }
      if (!ids) { os(MAPS).delete(projectId); const c = os(NOTES).index(BY).openCursor(projectId); c.onsuccess = () => { if (c.result) { c.result.delete(); c.result.continue() } } }
    }
  })
  if (ok) { await dropCuts(gone); await dropFaces(gone) }
  if (ok) changed(projectId)
  return ok
}

/** What the originals of these photos take that can be left free: only the ones whose copy to look at is here. */
const isSpare = (p: Proof): boolean => p.kept.original && p.kept.work && !isPaper(p)
export const spareOf = (proofs: readonly Proof[]): { n: number; bytes: number } => { const l = proofs.filter(isSpare); return { n: l.length, bytes: l.reduce((n, p) => n + p.bytes, 0) } }
/** The originals go; the copy to look at, the data, what was said and the links stay. In every project that has them, because there is one of each. */
export async function dropOriginals(projectId: string): Promise<boolean> {
  if (!(await there())) return true
  const touched = new Set<string>(), { ok } = await run([PROOFS, FILES], 'readwrite', (os) => {
    const s = os(PROOFS), mine = s.index(BY).getAll(projectId)
    mine.onsuccess = () => {
      const ids = new Set((mine.result as unknown[]).filter(isProof).filter(isSpare).map((p) => p.id)), c = s.openCursor()
      c.onsuccess = () => {
        const x = c.result; if (!x) { for (const id of ids) os(FILES).delete(fileKey(id, 'original')); return }
        const p: unknown = x.value
        if (isProof(p) && ids.has(p.id)) { touched.add(p.projectId); x.update({ ...p, kept: { ...p.kept, original: false } }) }
        x.continue()
      }
    }
  })
  if (ok) for (const id of touched) changed(id)
  return ok
}
