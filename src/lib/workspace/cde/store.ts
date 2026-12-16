// ─── Where the CDE keeps its data ─────────────────────────────────────────────
// `CdeStore` is the seam: the preview keeps the tree in localStorage and file
// contents in IndexedDB, on this device only. The paid backend implements the
// same interface later (tree in the database, contents in object storage)
// without the screen changing.

import { emptyState, type CdeState } from './model'
import type { Cover } from './preview'

export interface CdeStore {
  load(): Promise<CdeState | null>
  save(state: CdeState): Promise<void>
  putBlob(id: string, data: Blob): Promise<void>
  getBlob(id: string): Promise<Blob | null>
  deleteBlobs(ids: string[]): Promise<void>
  /** Covers (thumbnails) cached by file id; dropped with the file's contents. */
  getCover(id: string): Promise<{ v: number; cover: Cover } | null>
  putCover(id: string, v: number, cover: Cover): Promise<void>
}

const KEY = 'ifc:workspace-cde:v1'
const DB = 'ifc-workspace-cde', OS = 'blobs', COVERS = 'covers'

function db(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  return new Promise((res) => {
    const r = indexedDB.open(DB, 2)
    r.onupgradeneeded = () => {
      if (!r.result.objectStoreNames.contains(OS)) r.result.createObjectStore(OS)
      if (!r.result.objectStoreNames.contains(COVERS)) r.result.createObjectStore(COVERS)
    }
    r.onsuccess = () => res(r.result)
    r.onerror = () => res(null)
  })
}

async function tx<T>(mode: IDBTransactionMode, run: (os: IDBObjectStore) => IDBRequest | void, store = OS): Promise<T | null> {
  const d = await db()
  if (!d) return null
  return new Promise((res) => {
    const t = d.transaction(store, mode), req = run(t.objectStore(store))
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
  async deleteBlobs(ids) {
    if (!ids.length) return
    await tx('readwrite', (os) => { ids.forEach((id) => os.delete(id)) })
    await tx('readwrite', (os) => { ids.forEach((id) => os.delete(id)) }, COVERS)
  },
  async getCover(id) { return tx<{ v: number; cover: Cover }>('readonly', (os) => os.get(id), COVERS) },
  async putCover(id, v, cover) { await tx('readwrite', (os) => { os.put({ v, cover }, id) }, COVERS) },
}

/** In-memory store for tests and server render. */
export function memoryCdeStore(initial: CdeState = emptyState()): CdeStore {
  let state = initial
  const blobs = new Map<string, Blob>()
  const covers = new Map<string, { v: number; cover: Cover }>()
  return {
    async load() { return state },
    async save(s) { state = s },
    async putBlob(id, b) { blobs.set(id, b) },
    async getBlob(id) { return blobs.get(id) ?? null },
    async deleteBlobs(ids) { ids.forEach((id) => { blobs.delete(id); covers.delete(id) }) },
    async getCover(id) { return covers.get(id) ?? null },
    async putCover(id, v, cover) { covers.set(id, { v, cover }) },
  }
}
