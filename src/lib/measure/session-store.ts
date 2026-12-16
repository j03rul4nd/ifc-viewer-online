// ─── session-store ────────────────────────────────────────────────────────────
// Where the last session of measurements lives in this browser, and what
// happens when the browser says no.
//
//   1. localStorage   Written in one synchronous call, so it still lands while
//                     the page is being closed or frozen (pagehide gives no
//                     time for anything asynchronous).
//   2. IndexedDB      When localStorage is full or blocked: it has its own,
//                     far larger quota.
//   3. Nowhere        Private windows can refuse both. The measurements stay on
//                     screen, and the caller is told so it can say "save a file".
//
// The two copies can disagree (a full localStorage keeps its old text), so each
// carries the time it was written and the newest readable one wins.

const PREFIX = 'pv.measure.session:'
const DB = 'ifc-measure'
const STORE = 'sessions'

export type SaveOutcome = 'local' | 'indexed' | 'failed'

export interface SessionBackend {
  local(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null
  idb(): IDBFactory | null
}

const browser: SessionBackend = {
  local: () => { try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null } },
  idb: () => { try { return typeof indexedDB === 'undefined' ? null : indexedDB } catch { return null } },
}

/** A transaction that never answers (a blocked upgrade, a suspended disk) must not hang the caller. */
const IDB_TIMEOUT_MS = 4000

function withStore<T>(factory: IDBFactory, mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('indexeddb timeout')), IDB_TIMEOUT_MS)
    const fail = (e: unknown): void => { clearTimeout(timer); reject(e instanceof Error ? e : new Error(String(e))) }
    let req: IDBOpenDBRequest
    try { req = factory.open(DB, 1) } catch (e) { fail(e); return }
    req.onupgradeneeded = () => { req.result.createObjectStore(STORE) }
    req.onerror = () => fail(req.error)
    req.onblocked = () => fail('blocked')
    req.onsuccess = () => {
      const db = req.result
      try {
        const tx = db.transaction(STORE, mode)
        const r = run(tx.objectStore(STORE))
        tx.oncomplete = () => { clearTimeout(timer); db.close(); resolve(r.result) }
        tx.onerror = tx.onabort = () => { db.close(); fail(tx.error) }
      } catch (e) { db.close(); fail(e) }
    }
  })
}

const savedAt = (raw: string): string => /"savedAt":\s*"([^"]+)"/.exec(raw.slice(0, 400))?.[1] ?? ''

/** Synchronous half of a save. True when the text is safely in localStorage. */
export function saveSessionNow(key: string, text: string, b: SessionBackend = browser): boolean {
  try {
    const ls = b.local()
    if (!ls) return false
    ls.setItem(PREFIX + key, text)
    return ls.getItem(PREFIX + key) === text
  } catch { return false }
}

export async function saveSession(key: string, text: string, b: SessionBackend = browser): Promise<SaveOutcome> {
  if (saveSessionNow(key, text, b)) return 'local'
  const idb = b.idb()
  if (!idb) return 'failed'
  try {
    await withStore(idb, 'readwrite', (s) => s.put(text, PREFIX + key))
    return 'indexed'
  } catch { return 'failed' }
}

/** Every copy that can be read, newest first: if the newest is damaged the caller tries the next. */
export async function loadSession(key: string, b: SessionBackend = browser): Promise<string[]> {
  const found: string[] = []
  try { const v = b.local()?.getItem(PREFIX + key); if (v) found.push(v) } catch { /* blocked */ }
  const idb = b.idb()
  if (idb) {
    try { const v = await withStore(idb, 'readonly', (s) => s.get(PREFIX + key) as IDBRequest<unknown>); if (typeof v === 'string') found.push(v) } catch { /* blocked */ }
  }
  return found.sort((x, y) => savedAt(y).localeCompare(savedAt(x)))
}

export async function eraseSession(key: string, b: SessionBackend = browser): Promise<void> {
  try { b.local()?.removeItem(PREFIX + key) } catch { /* blocked */ }
  const idb = b.idb()
  if (idb) { try { await withStore(idb, 'readwrite', (s) => s.delete(PREFIX + key)) } catch { /* blocked */ } }
}
