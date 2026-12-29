// ─── The clashes of each round, kept on this device ──────────────────────────
// A small database of its own. They can be measured again whenever, so it keeps
// the last ones only, and anything it does not understand is as if it were not there.
// Next to each run, what it saw in the files: without it nobody can say that two
// elements that do not cross any more were still there, with a shape (./versions).

import type { Seen } from './follow'
import { renamed } from './pairs'
import { CLASH_RUN_VERSION, type ClashRun } from './types'

const DB = 'ifc-workspace-round-clash', OS = 'runs'
/** The run before is what the next one is compared with: six projects of four disciplines, and the version before of each. */
export const MAX_RUNS = 50
const seenId = (id: string): string => `${id}#seen`
const isSeenId = (id: string): boolean => id.endsWith('#seen')

function db(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  return new Promise((res) => {
    try {
      const r = indexedDB.open(DB, 1)
      r.onupgradeneeded = () => { r.result.createObjectStore(OS, { keyPath: 'id' }) }
      r.onsuccess = () => res(r.result)
      r.onerror = () => res(null)
    } catch { res(null) }
  })
}
async function tx<T>(mode: IDBTransactionMode, run: (os: IDBObjectStore) => IDBRequest | void): Promise<{ ok: boolean; value: T | null }> {
  const d = await db()
  if (!d) return { ok: false, value: null }
  return new Promise((res) => {
    const end = (ok: boolean, value: T | null = null): void => { d.close(); res({ ok, value }) }
    try {
      const t = d.transaction(OS, mode), req = run(t.objectStore(OS))
      t.oncomplete = () => end(true, req ? (req.result as T) ?? null : null)
      t.onerror = t.onabort = () => end(false)
    } catch { end(false) }
  })
}

/** Whole and of this version, or null: a screen never has to doubt what it gets. */
export function checkedRun(v: unknown): ClashRun | null {
  const r = v as ClashRun | null
  if (!r || typeof r !== 'object' || r.v !== CLASH_RUN_VERSION || typeof r.id !== 'string' || typeof r.at !== 'string' || typeof r.total !== 'number') return null
  if (![r.sides, r.clashes, r.causes, r.notChecked].every(Array.isArray)) return null
  const side = (d: unknown): boolean => typeof d === 'number' && !!r.sides[d]
  if (!r.clashes.every((c) => c && side(c.a?.d) && side(c.b?.d) && Array.isArray(c.at) && c.at.length === 3 && c.at.every(Number.isFinite))) return null
  const seen = new Set<number>()
  for (const c of r.causes) {
    if (!c || !Array.isArray(c.clashes) || !Array.isArray(c.classes) || !Array.isArray(c.storeys) || !c.params || !r.clashes[c.show]) return null
    for (const i of c.clashes) { if (!r.clashes[i] || seen.has(i)) return null; seen.add(i) }
  }
  if (seen.size !== r.clashes.length) return null
  // What goes through the walls is besides: if it is not understood, nobody has looked yet.
  const h = r.holes, good = !h || (Array.isArray(h.list) && Array.isArray(h.idle) && Array.isArray(h.mute) && h.list.every((p) => p && side(p.x?.d) && side(p.host?.d) && (p.twin === undefined || !!h.list[p.twin]) && (p.layer === undefined || !!h.list[p.layer])) && h.idle.every((q) => q && side(q.d) && !!q.host))
  if (good) return r
  const { holes: _, ...rest } = r; return rest
}

export async function loadClashRun(deliveryId: string): Promise<ClashRun | null> {
  return checkedRun((await tx<unknown>('readonly', (os) => os.get(deliveryId))).value)
}

/** One row, with the ids of a file as one text: there are tens of thousands. */
interface SeenRow { id: string; at: string; files: Array<[string, string, string, string?]>; normal: string[] }
const packed = (id: string, at: string, s: Seen): SeenRow => ({ id: seenId(id), at, files: [...s.files].map(([stream, f]) => [stream, [...f.times].flatMap(([g, n]) => new Array<string>(n).fill(g)).join('\n'), [...f.noShape].join('\n'), ...(f.out ? [[...f.out].join('\n')] : [])] as SeenRow['files'][number]), normal: [...s.normal] })
export function readSeen(v: unknown): Seen | null {
  const r = v as SeenRow, list = (x: unknown): x is string[] => Array.isArray(x) && x.every((y) => typeof y === 'string')
  if (!r || typeof r !== 'object' || !list(r.normal) || !Array.isArray(r.files) || !r.files.every((f) => list(f) && (f.length === 3 || f.length === 4))) return null
  const ids = (t: string): string[] => (t ? t.split('\n') : [])
  return { files: new Map(r.files.map(([stream, all, bare, out]) => { const times = new Map<string, number>(); for (const g of ids(all)) times.set(g, (times.get(g) ?? 0) + 1); return [stream, { times, noShape: new Set(ids(bare)), ...(out ? { out: new Set(ids(out)) } : {}) }] })), normal: new Set(r.normal) }
}
/** What was in the files of a run. Null in the ones made before it was kept: then nothing is said to be solved. */
export const loadSeen = async (deliveryId: string): Promise<Seen | null> => readSeen((await tx<unknown>('readonly', (os) => os.get(seenId(deliveryId)))).value)

/** False when it could not be kept (private window, no room). The run is still good on screen. */
export async function keepClashRun(run: ClashRun, seen?: Seen): Promise<boolean> {
  const { ok } = await tx('readwrite', (os) => {
    os.put(run)
    if (seen) os.put(packed(run.id, run.at, seen))
    // The oldest ones out.
    os.getAllKeys().onsuccess = function () {
      if (this.result.filter((k) => !isSeenId(String(k))).length <= MAX_RUNS) return
      const old: Array<{ id: string; at: string }> = []
      os.openCursor().onsuccess = function () {
        const c = this.result
        if (c) { if (!isSeenId(String(c.key))) old.push({ id: String(c.key), at: String((c.value as ClashRun | null)?.at ?? '') }); c.continue(); return }
        old.sort((p, q) => (p.at < q.at ? -1 : 1)).slice(0, old.length - MAX_RUNS).forEach((x) => { if (x.id !== run.id) { os.delete(x.id); os.delete(seenId(x.id)) } })
      }
    }
  })
  return ok
}

/** A run put aside while its versions are in two projects (../round/separate). */
export const asideId = (deliveryId: string): string => `${deliveryId}#was`
/** Writes a run under this id, and nowhere else. What it saw goes with it. */
export const moveClashRun = async (run: ClashRun, id: string): Promise<boolean> => (await tx('readwrite', (os) => {
  if (run.id !== id) {
    const r = os.get(seenId(run.id))
    r.onsuccess = () => { if (r.result) { os.delete(seenId(run.id)); os.put({ ...(r.result as SeenRow), id: seenId(id) }) } }
    os.delete(run.id)
  }
  os.put({ ...run, id })
})).ok

/** A version that became an option has another name, and what was measured of it is the same: in its search, and in the ones that others asked for. */
export async function callSide(ids: readonly string[], deliveryId: string, now: { stream: string; label: string }): Promise<void> {
  if (ids.length) await tx('readwrite', (os) => { for (const id of ids) {
    const q = os.get(id)
    q.onsuccess = () => {
      const run = checkedRun(q.result), was = run?.sides.find((s) => s.deliveryId === deliveryId)
      if (!run || !was) return
      os.put({ ...run, sides: run.sides.map((s) => (s === was ? { ...s, ...now } : s)) })
      const n = os.get(seenId(id))
      n.onsuccess = () => { const v = readSeen(n.result) && (n.result as SeenRow); if (v) os.put({ ...v, files: v.files.map((f) => (f[0] === was.stream ? [now.stream, ...f.slice(1)] : f)), normal: v.normal.map((x) => renamed(x, was.stream, now.stream)) }) }
    }
  } })
}

export async function dropClashRuns(deliveryIds: readonly string[]): Promise<void> {
  if (deliveryIds.length) await tx('readwrite', (os) => { for (const id of deliveryIds) for (const x of [id, asideId(id)]) { os.delete(x); os.delete(seenId(x)) } })
}

/** The ids of everything kept, for a full copy: a run, one put aside, or what one saw. */
export const clashRows = async (): Promise<string[]> => ((await tx<IDBValidKey[]>('readonly', (os) => os.getAllKeys())).value ?? []).map(String)
export const clashRow = async (id: string): Promise<unknown> => (await tx<unknown>('readonly', (os) => os.get(id))).value
/** One came from somewhere else, a copy or a colleague: whoever has it on the screen reads it again. */
export const CLASH_CAME = 'ifc:clash-came'
/** A row from a copy, checked, when there is none here or `takes` says that it is a later one. False = no room. */
export async function restoreClashRow(id: string, v: unknown, takes?: (at: { mine: string; theirs: string }) => boolean): Promise<boolean> {
  const row = isSeenId(id) ? (readSeen(v) ? (v as { id: string }) : null) : checkedRun(v)
  if (!row || row.id !== id) return true
  let put = false
  const { ok } = await tx('readwrite', (os) => { const r = os.get(id); r.onsuccess = () => { const at = (x: unknown): string => String((x as { at?: unknown } | null)?.at ?? ''); if (!r.result || takes?.({ mine: at(r.result), theirs: at(row) })) { put = true; os.put(row) } } })
  if (ok && put && typeof dispatchEvent === 'function' && typeof CustomEvent === 'function') dispatchEvent(new CustomEvent(CLASH_CAME, { detail: id }))
  return ok
}
