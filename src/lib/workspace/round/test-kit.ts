// ─── For the tests only: a browser small enough to run in Node ───────────────
// The real engines (web-ifc, the validator, the IDS check, the snapshot) behind
// a `Worker` that runs them here, and the little of IndexedDB the workspace
// uses. Nothing is imitated about what they find.

import { lengthUnitScale } from '../../ifc-far-coordinates'
import { IfcAPI } from 'web-ifc'
import { buildSnapshot, type SnapshotMeta } from '../../compare/snapshot'
import type { ModelSnapshot } from '../../compare/types'
import { makeIdb, MemoryStorage, type Stores } from './test-idb'

// ── IndexedDB ─────────────────────────────────────────────────────────────────

const dbs = new Map<string, Stores>()
/** Stores that refuse to write, as a full disk does. */
export const fullStores = new Set<string>()
/** Databases that do not open. */
export const shutDbs = new Set<string>()
export const clearDbs = (): void => { dbs.clear(); fullStores.clear(); shutDbs.clear() }
/** Every row of every store, to see that nothing is different. */
export const everyRow = (): Array<[string, unknown]> => [...dbs].flatMap(([db, stores]) => [...stores].flatMap(([os, s]) => [...s.rows].map(([k, v]): [string, unknown] => [`${db}/${os}/${String(k)}`, v]))).sort(([a], [b]) => (a < b ? -1 : 1))
/** The databases there are, with their stores. */
export const everyStore = (): Array<[string, string[]]> => [...dbs].map(([db, stores]) => [db, [...stores.keys()]])
export const rowsOf = (db: string, store: string): Map<unknown, unknown> => dbs.get(db)?.get(store)?.rows ?? new Map()

const idb = makeIdb(dbs, fullStores, shutDbs)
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
