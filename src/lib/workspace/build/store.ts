// ─── What a file says of its days, kept ───────────────────────────────────────
// By the print of the file, so that a version is read once and the next time its
// bar is there at once. It is only a copy: with none, the file is read again.

import { BUILD_LOOK, type BuildFile } from './types'

export const BUILD_DB = 'ifc-workspace-build'
const STORE = 'files', MOST = 24
interface Row { at: number; f: BuildFile }

async function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore, out: (v: T) => void) => void): Promise<T | null> {
  if (typeof indexedDB === 'undefined') return null
  const d = await new Promise<IDBDatabase | null>((res) => {
    try {
      const r = indexedDB.open(BUILD_DB, 1)
      r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE).createIndex('at', 'at') }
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
const good = (v: unknown): v is Row => { const f = (v as Row | undefined)?.f; return !!f && f.look === BUILD_LOOK && Array.isArray(f.things) && Array.isArray(f.tasks) && f.out instanceof Int32Array && Array.isArray(f.clues) }

export async function keptBuild(sha: string): Promise<BuildFile | null> {
  const v = await run<unknown>('readonly', (s, out) => { const g = s.get(sha); g.onsuccess = () => out(g.result) })
  return good(v) ? v.f : null
}
/** The ones that nobody has opened for longest go: any of them is read again in a moment. */
export const keepBuild = async (sha: string, f: BuildFile): Promise<void> => {
  await run('readwrite', (s) => {
    s.put({ at: Date.now(), f } satisfies Row, sha)
    const n = s.count(); n.onsuccess = () => { let over = n.result - MOST; if (over <= 0) return; const c = s.index('at').openKeyCursor(); c.onsuccess = () => { if (!c.result || over-- <= 0) return; s.delete(c.result.primaryKey); c.result.continue() } }
  })
}
export const dropBuilds = async (shas: readonly string[]): Promise<void> => { if (shas.length) await run('readwrite', (s) => { for (const x of shas) s.delete(x) }) }
