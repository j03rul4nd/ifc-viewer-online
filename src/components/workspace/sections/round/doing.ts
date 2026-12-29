// ─── What is being done right now ────────────────────────────────────────────
// Small notes of work in progress, so that a browser that dies does not take
// them with it: the files on their way (cut.ts) and the clashes that are being
// looked for (clash/alone.ts).

const DB = 'ifc-workspace-doing', OS = 'tabs'
/** The row of the searches. The ones with # are not of a tab; the others are one for each. */
export const DUE_ROW = '#due'

/** In a database and not in localStorage: what is written there a second before a crash is lost with it. */
export async function doing<T>(mode: IDBTransactionMode, run: (os: IDBObjectStore) => IDBRequest | void): Promise<T | null> {
  if (typeof indexedDB === 'undefined') return null
  return new Promise((res) => {
    try {
      const o = indexedDB.open(DB, 1)
      o.onupgradeneeded = () => { o.result.createObjectStore(OS, { keyPath: 'id' }) }
      o.onerror = () => res(null)
      o.onsuccess = () => {
        const d = o.result, end = (v: T | null): void => { d.close(); res(v) }
        try { const t = d.transaction(OS, mode), q = run(t.objectStore(OS)); t.oncomplete = () => end(q ? (q.result as T) ?? null : null); t.onerror = t.onabort = () => end(null) } catch { end(null) }
      }
    } catch { res(null) }
  })
}

/** Reads a row and writes what comes of it, in one go: two tabs do not step on each other. Null takes it out. */
export async function changeRow<T extends { id: string }>(id: string, f: (was: T | undefined) => T | null): Promise<void> {
  await doing('readwrite', (os) => { const q = os.get(id) as IDBRequest<T | undefined>; q.onsuccess = () => { const v = f(q.result); if (v) os.put(v); else os.delete(id) } })
}
