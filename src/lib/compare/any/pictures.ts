// ─── The picture of a version ────────────────────────────────────────────────
// Made when it is seen in the comparison, and kept in this browser by what the
// file is, not by its name. It is a help to recognise it and nothing else: it can
// be lost, and it does not travel. VersionPicture.tsx is the only one that asks.

const DB = 'ifc-version-pictures', STORE = 'pictures', MAX = 200
const memory = new Map<string, string>(), subs = new Set<() => void>()

async function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  if (typeof indexedDB === 'undefined') return null
  return new Promise((res) => {
    try {
      const o = indexedDB.open(DB, 1)
      o.onupgradeneeded = () => { o.result.createObjectStore(STORE) }
      o.onerror = o.onblocked = () => res(null)
      o.onsuccess = () => {
        const d = o.result, t = d.transaction(STORE, mode), r = f(t.objectStore(STORE))
        t.oncomplete = () => { d.close(); res(r.result) }
        t.onerror = t.onabort = () => { d.close(); res(null) }
      }
    } catch { res(null) }
  })
}
export const pictureNow = (key: string): string | undefined => memory.get(key)
export async function pictureOf(key: string): Promise<string | null> {
  const had = memory.get(key)
  if (had) return had
  const got = await run<string>('readonly', (s) => s.get(key))
  if (typeof got === 'string') { memory.set(key, got); return got }
  return null
}
export async function keepPicture(key: string, url: string): Promise<void> {
  memory.set(key, url); subs.forEach((f) => f())
  // What is on screen, or dropped, has no name that lasts.
  if (!key.startsWith('sha:')) return
  const all = await run<IDBValidKey[]>('readonly', (s) => s.getAllKeys())
  if (all && all.length >= MAX) await run('readwrite', (s) => s.delete(all[0]))
  await run('readwrite', (s) => s.put(url, key))
}
export const onPicture = (f: () => void): (() => void) => { subs.add(f); return () => { subs.delete(f) } }
