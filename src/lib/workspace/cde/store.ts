// ─── Where the CDE keeps its data ─────────────────────────────────────────────
// `CdeStore` is the seam: the preview keeps the tree in localStorage and file
// contents in IndexedDB, on this device only. The paid backend implements the
// same interface later (tree in the database, contents in object storage)
// without the screen changing.

import { emptyState, type CdeState } from './model'

export interface CdeStore {
  load(): Promise<CdeState | null>
  save(state: CdeState): Promise<void>
  putBlob(id: string, data: Blob): Promise<void>
  getBlob(id: string): Promise<Blob | null>
  deleteBlobs(ids: string[]): Promise<void>
}

const KEY = 'ifc:workspace-cde:v1'
const DB = 'ifc-workspace-cde', OS = 'blobs'

function db(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  return new Promise((res) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(OS)
    r.onsuccess = () => res(r.result)
    r.onerror = () => res(null)
  })
}

async function tx<T>(mode: IDBTransactionMode, run: (os: IDBObjectStore) => IDBRequest | void): Promise<T | null> {
  const d = await db()
  if (!d) return null
  return new Promise((res) => {
    const t = d.transaction(OS, mode), req = run(t.objectStore(OS))
    t.oncomplete = () => { res(req ? (req.result as T) ?? null : null); d.close() }
    t.onerror = t.onabort = () => { res(null); d.close() }
  })
}

export const localCdeStore: CdeStore = {
  async load() {
    try { const raw = localStorage.getItem(KEY); return raw ? (JSON.parse(raw) as CdeState) : null } catch { return null }
  },
  async save(state) {
    try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* quota: the tree stays in memory */ }
  },
  async putBlob(id, data) { await tx('readwrite', (os) => { os.put(data, id) }) },
  async getBlob(id) { return tx<Blob>('readonly', (os) => os.get(id)) },
  async deleteBlobs(ids) { if (ids.length) await tx('readwrite', (os) => { ids.forEach((id) => os.delete(id)) }) },
}

/** In-memory store for tests and server render. */
export function memoryCdeStore(initial: CdeState = emptyState()): CdeStore {
  let state = initial
  const blobs = new Map<string, Blob>()
  return {
    async load() { return state },
    async save(s) { state = s },
    async putBlob(id, b) { blobs.set(id, b) },
    async getBlob(id) { return blobs.get(id) ?? null },
    async deleteBlobs(ids) { ids.forEach((id) => blobs.delete(id)) },
  }
}
