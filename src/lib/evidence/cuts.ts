// ─── The drawing of a scan, kept ─────────────────────────────────────────────
// A scan is read whole, twice, to draw one of its floors: with a big one it is a
// minute, each time that the page is opened. What came out is a picture and a few
// numbers. It is only a copy: with none, or with one of an older drawing, the
// scan is read again. It goes when its scan goes.

import type { ScanFacts } from './scan-cut'

export const CUTS_DB = 'ifc-workspace-cuts'
const STORE = 'cuts'
/** Raise it when a cut is drawn in another way: the ones kept are of no use then. */
export const CUT_LOOK = 1
export interface KeptCut { look: number; png: Blob; tall: number; facts: ScanFacts; walls: Float32Array; ground: Float32Array }
const keyOf = (scan: string, page: number): string => `${scan}|${page}`

/** Null: this browser keeps nothing now, or it did not come out. */
async function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore, out: (v: T) => void) => void): Promise<T | null> {
  if (typeof indexedDB === 'undefined') return null
  const d = await new Promise<IDBDatabase | null>((res) => {
    try {
      const r = indexedDB.open(CUTS_DB, 1)
      r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE) }
      r.onsuccess = () => res(r.result); r.onerror = r.onblocked = () => res(null)
    } catch { res(null) }
  })
  if (!d) return null
  return new Promise((res) => {
    let value: T | null = null
    try {
      const t = d.transaction(STORE, mode)
      t.oncomplete = () => { d.close(); res(value) }
      t.onerror = t.onabort = () => { d.close(); res(null) }
      f(t.objectStore(STORE), (v) => { value = v })
    } catch { d.close(); res(null) }
  })
}

const isCut = (v: unknown): v is KeptCut => { const c = v as KeptCut; return !!c && c.look === CUT_LOOK && c.png instanceof Blob && c.png.size > 0 && c.walls instanceof Float32Array && c.ground instanceof Float32Array && Array.isArray(c.facts?.floors) && c.facts.wide > 0 && c.tall > 0 }
export async function cutOf(scan: string, page: number): Promise<KeptCut | null> {
  const v = await run<unknown>('readonly', (s, out) => { const g = s.get(keyOf(scan, page)); g.onsuccess = () => out(g.result) })
  return isCut(v) ? v : null
}
export const keepCut = async (scan: string, page: number, c: Omit<KeptCut, 'look'>): Promise<void> => { await run('readwrite', (s) => { s.put({ look: CUT_LOOK, ...c } satisfies KeptCut, keyOf(scan, page)) }) }
/** Every floor of these scans. */
export const dropCuts = async (scans: Iterable<string>): Promise<void> => {
  const gone = new Set(scans); if (!gone.size) return
  await run('readwrite', (s) => { const all = s.getAllKeys(); all.onsuccess = () => { for (const k of all.result.map(String)) if (gone.has(k.slice(0, k.lastIndexOf('|')))) s.delete(k) } })
}
