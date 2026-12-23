// ─── The clashes of each round, kept on this device ──────────────────────────
// A small database of its own. They can be measured again whenever, so it keeps
// the last ones only, and anything it does not understand is as if it were not there.

import { CLASH_RUN_VERSION, type ClashRun } from './types'

const DB = 'ifc-workspace-round-clash', OS = 'runs'
export const MAX_RUNS = 20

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
  return seen.size === r.clashes.length ? r : null
}

export async function loadClashRun(deliveryId: string): Promise<ClashRun | null> {
  return checkedRun((await tx<unknown>('readonly', (os) => os.get(deliveryId))).value)
}

/** False when it could not be kept (private window, no room). The run is still good on screen. */
export async function keepClashRun(run: ClashRun): Promise<boolean> {
  const { ok } = await tx('readwrite', (os) => {
    os.put(run)
    // The oldest ones out.
    os.count().onsuccess = function () {
      if (this.result <= MAX_RUNS) return
      const seen: Array<{ id: string; at: string }> = []
      os.openCursor().onsuccess = function () {
        const c = this.result
        if (c) { seen.push({ id: String(c.key), at: String((c.value as ClashRun | null)?.at ?? '') }); c.continue(); return }
        seen.sort((p, q) => (p.at < q.at ? -1 : 1)).slice(0, seen.length - MAX_RUNS).forEach((x) => { if (x.id !== run.id) os.delete(x.id) })
      }
    }
  })
  return ok
}

/** A run put aside while its versions are in two projects (../round/separate). */
export const asideId = (deliveryId: string): string => `${deliveryId}#was`
/** Writes a run under this id, and nowhere else. */
export const moveClashRun = async (run: ClashRun, id: string): Promise<boolean> => (await tx('readwrite', (os) => { if (run.id !== id) os.delete(run.id); os.put({ ...run, id }) })).ok

export async function dropClashRuns(deliveryIds: readonly string[]): Promise<void> {
  if (deliveryIds.length) await tx('readwrite', (os) => { for (const id of deliveryIds) { os.delete(id); os.delete(asideId(id)) } })
}
