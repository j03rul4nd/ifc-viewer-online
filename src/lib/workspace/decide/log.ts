// ─── The log of decisions, and the only one that writes it ───────────────────
// IndexedDB on this device, one row per line. It only grows: a line is never
// edited nor deleted, but for two things that are not about what was decided:
// its project is deleted, or its version changes project (../round/separate).
//
// Every write reads the log again inside its own transaction, so two tabs are
// always one after the other, and nothing is said to be saved until the
// transaction is complete. A line this version cannot read stays where it is,
// goes in the backup, and is not trusted.

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { byTime, cleanDraft, liveOf, partsOf, readDecision, type Draft } from './line'
import { MAX_PRINTS, type Decision } from './types'

export type { Draft } from './line'

const DB = 'ifc-workspace-decisions', OS = 'decisions', BY = 'projectId'

function open(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  return new Promise((res) => {
    try {
      const r = indexedDB.open(DB, 1)
      r.onupgradeneeded = () => { r.result.createObjectStore(OS, { keyPath: 'id' }).createIndex(BY, BY) }
      r.onsuccess = () => res(r.result)
      r.onerror = r.onblocked = () => res(null)
    } catch { res(null) }
  })
}

type Row = Record<string, unknown>
/** One transaction. Not `ok`: nothing was written. */
async function run<T>(mode: IDBTransactionMode, f: (os: IDBObjectStore, out: (v: T) => void, stop: () => void) => void): Promise<{ ok: boolean; value: T | null }> {
  const d = await open()
  if (!d) return { ok: false, value: null }
  return new Promise((res) => {
    let value: T | null = null
    try {
      // 'strict': written on the disk, and not only on its way there.
      const t = d.transaction(OS, mode, { durability: 'strict' })
      t.oncomplete = () => { d.close(); res({ ok: true, value }) }
      t.onerror = t.onabort = () => { d.close(); res({ ok: false, value: null }) }
      f(t.objectStore(OS), (v) => { value = v }, () => t.abort())
    } catch { d.close(); res({ ok: false, value: null }) }
  })
}
const all = (os: IDBObjectStore, projectId: string): IDBRequest<Row[]> => os.index(BY).getAll(projectId) as IDBRequest<Row[]>

// ── Reading ───────────────────────────────────────────────────────────────────

export interface Log {
  lines: Decision[]
  /** Lines that are there and this version of the app cannot read: damaged, or of a newer one. */
  unread: number
  /** False when the storage could not be opened: then "there are none" is not true, it is not known. */
  ok: boolean
}
const readAll = (rows: readonly unknown[], ok: boolean): Log => { const lines = rows.flatMap((x) => readDecision(x) ?? []).sort(byTime); return { lines, unread: rows.length - lines.length, ok } }
export async function logOf(projectId: string): Promise<Log> {
  const { ok, value } = await run<Row[]>('readonly', (os, out) => { const r = all(os, projectId); r.onsuccess = () => out(r.result) })
  return readAll(value ?? [], ok)
}
/** Every line of a project, the ones taken back included, the oldest first. */
export const decisionsOf = async (projectId: string): Promise<Decision[]> => (await logOf(projectId)).lines

/** As they are stored, for the backup: also the ones that cannot be read here. Null when the storage could not be opened. */
export async function storedLines(): Promise<unknown[] | null> {
  const { ok, value } = await run<Row[]>('readonly', (os, out) => { const r = os.getAll() as IDBRequest<Row[]>; r.onsuccess = () => out(r.result) })
  return ok ? value ?? [] : null
}

// ── On screen ─────────────────────────────────────────────────────────────────

const cache = new Map<string, Log>(), subs = new Map<string, Set<() => void>>()
const NONE: Log = { lines: [], unread: 0, ok: false }
let channel: BroadcastChannel | null = null
/** Whoever counts decisions of many projects is told that some changed, and reads what it needs. */
const anyone = new Set<() => void>()
const show = async (id: string): Promise<void> => { const l = await logOf(id); if (subs.has(id)) { cache.set(id, l); subs.get(id)!.forEach((f) => f()) } }

/** This tab and the others read again what changed. */
async function changed(ids: Iterable<string>): Promise<void> {
  const list = [...new Set(ids)]
  if (typeof BroadcastChannel !== 'undefined') { const c = channel ?? new BroadcastChannel(DB); c.postMessage(list); if (c !== channel) c.close() }
  await Promise.all(list.filter((id) => subs.has(id)).map(show))
  anyone.forEach((f) => f())
}

function listen(): void {
  if (channel || typeof BroadcastChannel === 'undefined') return
  channel = new BroadcastChannel(DB)
  channel.onmessage = (e) => { if (!Array.isArray(e.data)) return; for (const x of e.data) if (subs.has(x)) void show(x); anyone.forEach((f) => f()) }
}
function rest(): void { if (!subs.size && !anyone.size) { channel?.close(); channel = null } }

function subscribe(id: string, cb: () => void): () => void {
  const mine = subs.get(id) ?? new Set()
  mine.add(cb); subs.set(id, mine)
  listen()
  if (!cache.has(id)) void show(id)
  return () => {
    mine.delete(cb)
    if (!mine.size) { subs.delete(id); cache.delete(id) }
    rest()
  }
}

/** The same, with what could not be read. 'loading' until it is known. */
export function useLog(projectId: string | null | undefined): Log | 'loading' {
  const sub = useCallback((cb: () => void) => (projectId ? subscribe(projectId, cb) : () => undefined), [projectId])
  return useSyncExternalStore(sub, () => (projectId ? cache.get(projectId) ?? 'loading' : NONE), () => 'loading')
}
/** A number that changes when any decision does, in this tab or in another. */
export function useDecisionsChanged(): number {
  const [n, set] = useState(0)
  useEffect(() => { const f = (): void => set((x) => x + 1); anyone.add(f); listen(); return () => { anyone.delete(f); rest() } }, [])
  return n
}
/** 'loading' until they are read: say so, never "nothing was decided". The same array until something changes. */
export const useDecisions = (projectId: string | null | undefined): Decision[] | 'loading' => { const l = useLog(projectId); return l === 'loading' ? l : l.lines }

// ── Writing ───────────────────────────────────────────────────────────────────

const newId = (): string => `${Date.now().toString(36)}-${Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => b.toString(36).padStart(2, '0')).join('')}`
/**
 * When the last word is said, it is the last: a clock that went back, or another
 * tab in the same millisecond, would leave the older decision holding.
 */
function nextTime(rows: readonly Row[]): string {
  const last = rows.reduce((m, r) => { const d = readDecision(r); return d && d.at > m ? d.at : m }, ''), now = new Date().toISOString()
  return now > last ? now : new Date(Date.parse(last) + 1).toISOString()
}

/**
 * Saves them all or none; null = not saved, and what the person wrote has to
 * stay on screen. Null too for one that cannot be: accepting without a reason,
 * or something nobody has seen. More than MAX_PRINTS go in several lines, which
 * are one decision: undoDecision() takes back all of them.
 */
export async function decide(lines: readonly Draft[]): Promise<Decision[] | null> {
  const clean = lines.map(cleanDraft)
  if (!clean.length || clean.some((d) => !d)) return null
  const drafts = clean as Draft[], projects = [...new Set(drafts.map((d) => d.projectId))]
  const { ok, value } = await run<Decision[]>('readwrite', (os, out) => {
    const rows: Row[] = []
    let left = projects.length
    for (const p of projects) all(os, p).onsuccess = function () {
      rows.push(...this.result)
      if (--left) return
      const at = nextTime(rows), made = drafts.flatMap((d): Decision[] => {
        const id = newId(), n = Math.max(1, Math.ceil(d.prints.length / MAX_PRINTS))
        return Array.from({ length: n }, (_, k) => ({ ...d, v: 1, id: n > 1 ? `${id}.${k + 1}-${n}` : id, at, prints: d.prints.slice(k * MAX_PRINTS, (k + 1) * MAX_PRINTS) }))
      })
      for (const d of made) os.put(d)
      out(made)
    }
  })
  if (!ok || !value) return null
  await changed(projects)
  return value
}

/** Takes back a line, and the others it was split in. Taking back an `undo` leaves the decision as it was. The line that did it when it was already taken back. */
export const undoDecision = async (id: string, by: string): Promise<Decision | null> => (await undoDecisions([id], by))?.[0] ?? null
/** Several of one project in one go: all of them or none. One answer for each, in their order. */
export async function undoDecisions(ids: readonly string[], by: string): Promise<Decision[] | null> {
  if (!ids.length) return null
  const { ok, value } = await run<Decision[]>('readwrite', (os, out, stop) => {
    os.get(ids[0]).onsuccess = function () {
      const d = readDecision(this.result)
      if (!d) { stop(); return }
      all(os, d.projectId).onsuccess = function () {
        const lines = this.result.flatMap((x) => readDecision(x) ?? []), live = new Set(liveOf(lines, true).map((x) => x.id)), at = nextTime(this.result), told: Decision[] = []
        for (const id of ids) {
          const have = lines.find((x) => x.what === 'undo' && x.of === id && live.has(x.id))
          if (have) { told.push(have); continue }
          const parts = partsOf(id), base = newId(), made = lines.filter((x) => parts.includes(x.id) && live.has(x.id))
            .map((x, k, l): Decision => ({ v: 1, id: l.length > 1 ? `${base}.${k + 1}-${l.length}` : base, projectId: x.projectId, stream: x.stream, deliveryId: x.deliveryId, label: x.label, at, by: by.slice(0, 120), what: 'undo', of: x.id, prints: [] }))
          if (!made.length) { stop(); return }
          for (const u of made) os.put(u)
          told.push(made.find((u) => u.of === id) ?? made[0])
        }
        out(told)
      }
    }
  })
  if (!ok || !value) return null
  await changed([value[0].projectId])
  return value
}

// ── The two exceptions, and the backup ────────────────────────────────────────

/** Only when their project is deleted. A deleted version leaves its decisions. */
export async function dropDecisions(projectIds: readonly string[]): Promise<void> {
  if (!projectIds.length) return
  const { ok } = await run('readwrite', (os) => { for (const p of projectIds) all(os, p).onsuccess = function () { for (const r of this.result) os.delete(r.id as IDBValidKey) } })
  if (ok) await changed(projectIds)
}

/** Its version changed project, discipline or label: the line says where it is now. Never what was decided, by whom or when. False = nothing changed. */
export async function moveDecisions(projectIds: readonly string[], place: (d: Pick<Decision, 'projectId' | 'deliveryId'>) => (Pick<Decision, 'projectId'> & Partial<Pick<Decision, 'stream' | 'label'>>) | null, ends: (stream: string) => string = (s) => s): Promise<boolean> {
  // Nowhere to keep them: there are none to move.
  if (typeof indexedDB === 'undefined') return true
  const moved = new Set<string>()
  const { ok } = await run('readwrite', (os) => {
    for (const p of projectIds) all(os, p).onsuccess = function () {
      for (const r of this.result) {
        const put = typeof r.deliveryId === 'string' ? place(r as unknown as Decision) : null, to = put && { stream: String(r.stream ?? ''), label: String(r.label ?? ''), ...put }
        if (!to || (to.projectId === r.projectId && to.stream === r.stream && to.label === r.label)) continue
        const from = ends(String(r.stream ?? '')), now = ends(to.stream), d = from === now ? null : readDecision(r)
        // The end of a clash that is of this version is named by its discipline, which may be called otherwise there.
        const prints = d?.prints.map((x) => { if (x.k !== 'clash') return x; const end = (e: typeof x.a): typeof x.a => (e.s === from ? { ...e, s: now } : e); return { ...x, a: end(x.a), b: end(x.b) } })
        os.put({ ...r, projectId: to.projectId, stream: to.stream, label: to.label, ...(prints ? { prints } : {}) })
        moved.add(String(r.projectId)); moved.add(to.projectId)
      }
    }
  })
  if (ok && moved.size) await changed(moved)
  return ok
}

/** Adds the lines that are not here, by their id: joining never replaces one. False = not saved, none of them. */
export async function joinDecisions(lines: readonly unknown[]): Promise<boolean> {
  const rows = lines.filter((x): x is Row => !!x && typeof x === 'object' && typeof (x as Row).id === 'string' && typeof (x as Row).projectId === 'string')
  if (!rows.length) return true
  const { ok } = await run('readwrite', (os) => { os.getAllKeys().onsuccess = function () { const have = new Set(this.result.map(String)); for (const r of rows) if (!have.has(r.id as string)) { have.add(r.id as string); os.put(r) } } })
  if (ok) await changed(rows.map((r) => r.projectId as string))
  return ok
}
