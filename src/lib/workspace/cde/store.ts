// ─── Where the CDE keeps its data ─────────────────────────────────────────────
// `CdeStore` is the seam: the preview keeps the tree in localStorage and file
// contents in IndexedDB, on this device only. The paid backend implements the
// same interface later (tree in the database, contents in object storage)
// without the screen changing.

import { join3, same } from '../keep/merge'
import { saveText } from '../keep/keep'
import { emptyState, type CdeState } from './model'
import type { Cover } from './preview'

export interface CdeStore {
  load(): Promise<CdeState | null>
  /**
   * `from`: the tree `state` was made from. When what is stored is not that one any more (another tab, or a version
   * being taken in while Files is open), the two are joined: a file somebody else kept meanwhile does not go out. Gives what was saved.
   */
  save(state: CdeState, from?: CdeState): Promise<CdeState>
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
  async save(state, from) {
    let next = state
    try {
      const now = from && (JSON.parse(localStorage.getItem(KEY) ?? 'null') as CdeState | null)
      if (now?.nodes && !same(now, from)) next = join3(from, state, now) as CdeState
    } catch { /* it cannot be read: saveText puts it apart */ }
    try { saveText(KEY, JSON.stringify(next)) } catch { /* quota: the tree stays in memory */ }
    return next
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
    async save(s, from) { state = from && !same(state, from) ? (join3(from, s, state) as CdeState) : s; return state },
    async putBlob(id, b) { blobs.set(id, b) },
    async getBlob(id) { return blobs.get(id) ?? null },
    async deleteBlobs(ids) { ids.forEach((id) => { blobs.delete(id); covers.delete(id) }) },
    async getCover(id) { return covers.get(id) ?? null },
    async putCover(id, v, cover) { covers.set(id, { v, cover }) },
  }
}
