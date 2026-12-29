// ─── For the tests only: the little of IndexedDB and of localStorage that the
// workspace uses, for as many browsers as a test needs.

export type Stores = Map<string, { keyPath?: string; rows: Map<unknown, unknown> }>
interface Req { result: unknown; onsuccess: (() => void) | null; onerror: (() => void) | null }
function transaction(stores: Stores, fullStores: ReadonlySet<string>): unknown {
  const t = { oncomplete: null as (() => void) | null, onabort: null as (() => void) | null, onerror: null as (() => void) | null, error: null as unknown, abort: () => { dead = true } }
  const undo: Array<() => void> = []
  let dead = false, open = 0
  // Ends when nothing is waiting, as the real one does.
  const settle = (): void => { queueMicrotask(() => { if (open) return; if (dead) { undo.reverse().forEach((f) => f()); t.onabort?.() } else t.oncomplete?.() }) }
  const ask = (f: () => unknown): Req => {
    const r: Req = { result: undefined, onsuccess: null, onerror: null }
    open++
    queueMicrotask(() => { if (!dead) { r.result = f(); r.onsuccess?.() } open--; if (!open) settle() })
    return r
  }
  const objectStore = (name: string): unknown => {
    const s = stores.get(name)!
    const set = (k: unknown, v: unknown): void => { const had = s.rows.has(k), was = s.rows.get(k); undo.push(() => { if (had) s.rows.set(k, was); else s.rows.delete(k) }); if (v === undefined) s.rows.delete(k); else s.rows.set(k, v) }
    const walk = (keys: unknown[]): Req => {
      const r: Req = { result: undefined, onsuccess: null, onerror: null }
      const step = (): void => { open++; queueMicrotask(() => { if (!dead) { const key = keys.shift(); r.result = key === undefined ? null : { key, value: structuredClone(s.rows.get(key)), update: (v: unknown) => set(key, structuredClone(v)), delete: () => set(key, undefined), continue: step }; r.onsuccess?.() } open--; if (!open) settle() }) }
      step(); return r
    }
    return {
      put: (v: unknown, k?: unknown) => ask(() => { if (fullStores.has(name)) { dead = true; return } set(k ?? (v as Record<string, unknown>)[s.keyPath!], v instanceof Blob ? v : structuredClone(v)) }),
      get: (k: unknown) => ask(() => { const v = s.rows.get(k); return v instanceof Blob ? v : structuredClone(v) }),
      getAll: () => ask(() => [...s.rows.values()].map((v) => (v instanceof Blob ? v : structuredClone(v)))),
      getAllKeys: () => ask(() => [...s.rows.keys()]),
      delete: (k: unknown) => ask(() => set(k, undefined)),
      count: () => ask(() => s.rows.size),
      openCursor: () => walk([...s.rows.keys()]),
      openKeyCursor: () => walk([...s.rows.keys()]),
      index: (path: string) => {
        const of = (k: unknown): Array<[unknown, unknown]> => [...s.rows].filter(([, v]) => (v as Record<string, unknown>)[path] === k)
        return {
          getAll: (k: unknown) => ask(() => of(k).map(([, v]) => structuredClone(v))), count: (k: unknown) => ask(() => of(k).length),
          openCursor: (k: unknown) => walk(of(k).map(([key]) => key)),
        }
      },
    }
  }
  open++; queueMicrotask(() => { open--; settle() })
  return Object.assign(t, { objectStore })
}

/** One browser's. `full`: stores that refuse to write; `shut`: databases that do not open. */
export const makeIdb = (dbs: Map<string, Stores>, fullStores: ReadonlySet<string> = new Set(), shutDbs: ReadonlySet<string> = new Set()) => ({
  open(name: string) {
    const r = { result: null as unknown, onsuccess: null as (() => void) | null, onupgradeneeded: null as (() => void) | null, onerror: null as (() => void) | null, onblocked: null }
    queueMicrotask(() => {
      if (shutDbs.has(name)) { r.onerror?.(); return }
      let stores = dbs.get(name)
      const isNew = !stores
      if (!stores) { stores = new Map(); dbs.set(name, stores) }
      const s = stores
      r.result = {
        objectStoreNames: { contains: (n: string) => s.has(n) }, close: () => undefined, transaction: () => transaction(s, fullStores),
        createObjectStore: (n: string, o?: { keyPath?: string }) => { s.set(n, { keyPath: o?.keyPath, rows: new Map() }); return { createIndex: () => undefined } },
      }
      let dropped = false
      if (isNew) { Object.assign(r, { transaction: { abort: () => { dropped = true } } }); r.onupgradeneeded?.() }
      if (dropped) { dbs.delete(name); r.onerror?.(); return }
      r.onsuccess?.()
    })
    return r
  },
})

export class MemoryStorage {
  private m = new Map<string, string>()
  max = Infinity
  get length(): number { return this.m.size }
  key = (i: number): string | null => [...this.m.keys()][i] ?? null
  dump = (): Array<[string, string]> => [...this.m]
  getItem = (k: string): string | null => this.m.get(k) ?? null
  setItem = (k: string, v: string): void => { if (v.length > this.max) throw new Error('QuotaExceededError'); this.m.set(k, String(v)) }
  removeItem = (k: string): void => { this.m.delete(k) }
  clear = (): void => { this.m.clear(); this.max = Infinity }
}
