// ─── For the tests only: a browser small enough to run in Node ───────────────
// The real engines (web-ifc, the validator, the IDS check, the snapshot) behind
// a `Worker` that runs them here, and the little of IndexedDB the workspace
// uses. Nothing is imitated about what they find.

import { lengthUnitScale } from '../../ifc-far-coordinates'
import { IfcAPI } from 'web-ifc'
import { buildSnapshot, type SnapshotMeta } from '../../compare/snapshot'
import type { ModelSnapshot } from '../../compare/types'

// ── IndexedDB ─────────────────────────────────────────────────────────────────

type Stores = Map<string, { keyPath?: string; rows: Map<unknown, unknown> }>
const dbs = new Map<string, Stores>()
/** Stores that refuse to write, as a full disk does. */
export const fullStores = new Set<string>()
/** Databases that do not open. */
export const shutDbs = new Set<string>()
export const clearDbs = (): void => { dbs.clear(); fullStores.clear(); shutDbs.clear() }
export const rowsOf = (db: string, store: string): Map<unknown, unknown> => dbs.get(db)?.get(store)?.rows ?? new Map()

interface Req { result: unknown; onsuccess: (() => void) | null; onerror: (() => void) | null }
function transaction(stores: Stores): unknown {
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
      const step = (): void => { open++; queueMicrotask(() => { if (!dead) { const key = keys.shift(); r.result = key === undefined ? null : { value: structuredClone(s.rows.get(key)), update: (v: unknown) => set(key, structuredClone(v)), delete: () => set(key, undefined), continue: step }; r.onsuccess?.() } open--; if (!open) settle() }) }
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

const idb = {
  open(name: string) {
    const r = { result: null as unknown, onsuccess: null as (() => void) | null, onupgradeneeded: null as (() => void) | null, onerror: null as (() => void) | null, onblocked: null }
    queueMicrotask(() => {
      if (shutDbs.has(name)) { r.onerror?.(); return }
      let stores = dbs.get(name)
      const isNew = !stores
      if (!stores) { stores = new Map(); dbs.set(name, stores) }
      const s = stores
      r.result = {
        objectStoreNames: { contains: (n: string) => s.has(n) }, close: () => undefined, transaction: () => transaction(s),
        createObjectStore: (n: string, o?: { keyPath?: string }) => { s.set(n, { keyPath: o?.keyPath, rows: new Map() }); return { createIndex: () => undefined } },
      }
      let dropped = false
      if (isNew) { Object.assign(r, { transaction: { abort: () => { dropped = true } } }); r.onupgradeneeded?.() }
      if (dropped) { dbs.delete(name); r.onerror?.(); return }
      r.onsuccess?.()
    })
    return r
  },
}

class MemoryStorage {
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
export const storage = new MemoryStorage()

// ── Engines ───────────────────────────────────────────────────────────────────

let api: Promise<IfcAPI> | null = null
export async function snapshotOf(bytes: Uint8Array, name = 'a.ifc', meta: Partial<SnapshotMeta> = {}): Promise<ModelSnapshot> {
  const a = await (api ??= (async () => { const x = new IfcAPI(); await x.Init(); return x })())
  const id = a.OpenModel(bytes)
  try { return await buildSnapshot(a, id, { id: name, fileName: name, sourceBytes: bytes.length, geometry: true, ...(meta.exact ? { unit: lengthUnitScale(bytes) } : {}), ...meta }) } finally { a.CloseModel(id) }
}

/** How many times each engine started, and a way to break or hold one. */
export const engines = { started: [] as string[], fail: {} as Record<string, string | undefined>, hold: null as Promise<unknown> | null, /** Changes what the validator answers: to see a rule that failed. */ edit: null as ((m: unknown) => unknown) | null }

type Handler = (e: { data: unknown }) => void
const handlers = new Map<string, Handler>(), waiting = new Map<string, (m: unknown) => void>()

/** Call once, before importing what uses them. `load` imports the worker modules, which take over `onmessage`. */
export async function installBrowser(load: { validator: () => Promise<unknown>; ids: () => Promise<unknown> }): Promise<void> {
  const g = globalThis as unknown as Record<string, unknown>
  g.self = globalThis
  g.postMessage = (m: { id?: string }) => { if (m.id) waiting.get(m.id)?.(m) }
  for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(globalThis, k, { value: k === 'localStorage' ? storage : new MemoryStorage(), configurable: true, writable: true })
  g.indexedDB = idb
  for (const k of ['validator', 'ids'] as const) { await load[k](); handlers.set(k, g.onmessage as Handler) }
  g.Worker = class {
    onmessage: ((e: { data: unknown }) => void) | null = null
    onerror: ((e: { message: string }) => void) | null = null
    private kind: string
    private heard = new Map<string, Array<(e: { data: unknown }) => void>>()
    private dead = false
    constructor(url: URL) { this.kind = /(validator|ids|snapshot)\.worker/.exec(String(url))?.[1] ?? ''; engines.started.push(this.kind) }
    addEventListener(k: string, f: (e: { data: unknown }) => void): void { this.heard.set(k, [...(this.heard.get(k) ?? []), f]) }
    removeEventListener(k: string, f: (e: { data: unknown }) => void): void { this.heard.set(k, (this.heard.get(k) ?? []).filter((x) => x !== f)) }
    terminate(): void { this.dead = true }
    private say(data: unknown): void { if (this.dead) return; this.onmessage?.({ data }); this.heard.get('message')?.forEach((f) => f({ data })) }
    postMessage(m: { type: string; id: string; buffer: ArrayBuffer; meta?: SnapshotMeta }): void {
      void (async () => {
        await engines.hold
        if (this.dead) return
        const broken = engines.fail[this.kind]
        if (broken) return this.say({ type: 'error', id: m.id, message: broken })
        if (this.kind === 'snapshot') return this.say({ type: 'result', id: m.id, snapshot: await snapshotOf(new Uint8Array(m.buffer), m.meta!.fileName, m.meta) })
        waiting.set(m.id, (x) => this.say(this.kind === 'validator' && engines.edit ? engines.edit(x) : x))
        handlers.get(this.kind)!({ data: m })
      })().catch((e: unknown) => this.say({ type: 'error', id: m.id, message: String(e) }))
    }
  }
}
