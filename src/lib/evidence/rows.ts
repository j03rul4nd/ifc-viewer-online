// ─── What is said of the places of a project ─────────────────────────────────
// Levels, positions, connectors, axes, sets and walks (docs/SITE_EVIDENCE.md,
// "Places, models together and walks"). One shape for all: a thing is what was
// said of it, without what was undone. It lives in a database of its own, so
// that the code of before still opens its photos.

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import type { HandAxis } from './axis-hand'
import type { Connector } from './connectors'
import type { CoverSaid } from './covered'
import type { Level } from './levels'
import type { Position } from './positions'
import type { Route } from './route'
import type { FrozenSet } from './sets'
import type { Look } from './together'
import type { AskSaid } from '../workspace/ask/ask'
import type { OpinionSaid } from '../workspace/round/opinions'
import type { SceneSaid } from '../open-mine/scenes'
import type { GoalSaid, HandoverSaid, RoomSaid, WorkSaid } from '../workspace/work/extra'
import type { GoneSaid } from '../workspace/round-built/gone'
import type { BuiltSaid } from '../workspace/round-built/said'
import type { FirmSaid, HoursSaid } from '../workspace/hours/book'
import type { DaysSaid } from '../workspace/build/said'
import type { TalkSaid } from '../workspace/live/talk'
import type { OverSaid } from './same-place/said'
import type { GroupSaid } from '../workspace/groups/groups'
import type { PlanSaid } from '../workspace/build/plans'
import type { HoldsSaid } from '../workspace/round/holds'
import type { OwnSaid } from '../workspace/theirs/fields'
import type { PapersSaid } from '../workspace/papers/order'
import type { BroughtSaid } from './own/said'
import type { FigureSaid } from '../workspace/figures/keep'

export const PLACES_DB = 'ifc-workspace-places'
const ROWS = 'rows', BY = 'projectId'

export interface Kinds extends PapersSaid { /** A drawing on the ground, or what is said of a map or of data that was brought (./own). */ brought: BroughtSaid; /** A question that is kept with a name (../workspace/figures/keep). */ figure: FigureSaid; /** What a company writes in its own fields (../workspace/theirs/fields). */ own: OwnSaid; /** Some models with a name (../workspace/groups). */ group: GroupSaid; /** Which plan of the job counts, and why (../workspace/build/plans). */ plan: PlanSaid; /** Which version of a model holds, and why (../workspace/round/holds). */ holds: HoldsSaid; /** Three points that are the same in two photos of one place (./same-place). */ over: OverSaid; /** The conversation of the project (../workspace/live/talk). */ talk: TalkSaid; /** Where the days of a model come from (../workspace/build). */ days: DaysSaid; /** Which solution somebody prefers, and why (../workspace/round/opinions). */ opinion: OpinionSaid; level: Level; position: Position; look: Look; set: FrozenSet; connector: Connector; axis: HandAxis; route: Route; /** A version asked to somebody (../workspace/ask). */ ask: AskSaid; /** A way of seeing a model (../open-mine). */ scene: SceneSaid; /** Of one list of work (../workspace/work/extra, docs/ONE_WORK_LIST.md). */ work: WorkSaid; handover: HandoverSaid; room: RoomSaid; goal: GoalSaid; /** What somebody wrote of a visit. It goes with a photo of it: a visit has no life of its own. */ visit: { photo: string; text: string; /** Who signs its report, when somebody said it. */ sign: string; /** Of the texts that were in sight when it was written: it takes their place, and of no other (report.ts). */ after?: string[]; /** The photo does not go in the report. */ off?: boolean }; /** What is built on the site (../workspace/round-built). */ built: BuiltSaid; /** Of a version that was deleted, what is needed to go on knowing the pieces that were spoken of. */ gone: GoneSaid; /** What must not be seen of a photo (covered.ts). */ cover: CoverSaid; /** The hours somebody booked in a week, and the company they are of (../workspace/hours). */ hours: HoursSaid; firm: FirmSaid }
export type Kind = keyof Kinds
export interface Line<T> { id: string; at: string; by: string; from: 'person' | 'deduced'; set: Partial<T>; undone?: string }
export interface Row<K extends Kind = Kind> { v: 1; id: string; projectId: string; kind: K; said: Array<Line<Kinds[K]>> }

const isRow = (v: unknown): v is Row => { const r = v as Row; return !!r && typeof r === 'object' && r.v === 1 && typeof r.id === 'string' && typeof r.projectId === 'string' && typeof r.kind === 'string' && Array.isArray(r.said) }

/** In the order it was said. Two at the same moment go by their name, that is the same in every computer: without it each one would say its own. */
export const inOrder = (a: { at: string; id: string }, b: { at: string; id: string }): number => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
/** What counts of it: a person before a deduction, and of each the last. Null: all of it was undone. */
export function valueOf<K extends Kind>(r: Row<K>): Partial<Kinds[K]> | null {
  const l = r.said.filter((s) => !s.undone)
  if (!l.length) return null
  return Object.assign({}, ...l.filter((s) => s.from !== 'person').sort(inOrder).map((s) => s.set), ...l.filter((s) => s.from === 'person').sort(inOrder).map((s) => s.set)) as Partial<Kinds[K]>
}

/** Two copies of one row: what was said in either counts, and what was undone in either stays undone. */
export function joinRows<R extends Pick<Row, 'said'>>(a: R, b: R): R {
  const undone = new Map([...b.said, ...a.said].flatMap((s) => (s.undone ? [[s.id, s.undone] as const] : []))), have = new Set(a.said.map((s) => s.id))
  return { ...a, said: [...a.said, ...b.said.filter((s) => !have.has(s.id))].map((s) => (undone.has(s.id) && !s.undone ? { ...s, undone: undone.get(s.id)! } : s)).sort(inOrder) }
}

function open(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  return new Promise((res) => {
    try {
      const r = indexedDB.open(PLACES_DB, 1)
      r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(ROWS)) r.result.createObjectStore(ROWS).createIndex(BY, BY) }
      r.onsuccess = () => res(r.result)
      r.onerror = r.onblocked = () => res(null)
    } catch { res(null) }
  })
}
/** Whether anything was ever said here: asking must not make the storage. */
const there = (): Promise<boolean> => new Promise((res) => {
  if (typeof indexedDB === 'undefined') { res(false); return }
  try {
    const r = indexedDB.open(PLACES_DB); let none = false
    r.onupgradeneeded = () => { none = true; r.transaction?.abort() }
    r.onsuccess = () => { r.result.close(); res(true) }
    r.onerror = () => res(!none)
    r.onblocked = () => res(true)
  } catch { res(true) }
})
async function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore, out: (v: T) => void, stop: () => void) => void): Promise<{ ok: boolean; value: T | null }> {
  const d = await open()
  if (!d) return { ok: false, value: null }
  return new Promise((res) => {
    let value: T | null = null
    try {
      const t = d.transaction([ROWS], mode, { durability: 'strict' })
      t.oncomplete = () => { d.close(); res({ ok: true, value }) }
      t.onerror = t.onabort = () => { d.close(); res({ ok: false, value: null }) }
      f(t.objectStore(ROWS), (v) => { value = v }, () => t.abort())
    } catch { d.close(); res({ ok: false, value: null }) }
  })
}
const keyOf = (projectId: string, id: string): string => `${projectId}|${id}`

// ── Changes, here and in the other tabs ───────────────────────────────────────

const subs = new Map<string, Set<() => void>>(), turn = new Map<string, number>()
let channel: BroadcastChannel | null = null
/** Whatever the project: no project has this name. */
export const ANY_PLACE = '*'
const tell = (projectId: string): void => { for (const k of [projectId, ANY_PLACE]) { turn.set(k, (turn.get(k) ?? 0) + 1); subs.get(k)?.forEach((f) => f()) } }
function listen(): BroadcastChannel | null { if (!channel && typeof BroadcastChannel !== 'undefined') { channel = new BroadcastChannel(PLACES_DB); channel.onmessage = (e: MessageEvent<string>) => tell(e.data) } return channel }
function changed(projectId: string): void { listen()?.postMessage(projectId); tell(projectId) }

/** `ok` false: they could not be read, which is not the same as none. `unread`: of another version of the app. */
export interface Places { rows: Row[]; unread: number; ok: boolean }
export async function placesOf(projectId: string): Promise<Places> {
  if (!(await there())) return { rows: [], unread: 0, ok: true }
  const { ok, value } = await run<unknown[]>('readonly', (s, out) => { const r = s.index(BY).getAll(projectId); r.onsuccess = () => out(r.result) })
  if (!ok || !value) return { rows: [], unread: 0, ok: false }
  const rows = value.filter(isRow)
  return { rows, unread: value.length - rows.length, ok: true }
}
/** It changes each time something is said of the places of a project, here or in another tab. With '' it asks for nothing. */
export const usePlacesTurn = (projectId: string): number => useSyncExternalStore(useCallback((f: () => void) => { if (!projectId) return () => {}; listen(); const s = subs.get(projectId) ?? new Set(); s.add(f); subs.set(projectId, s); return () => { s.delete(f) } }, [projectId]), () => turn.get(projectId) ?? 0, () => 0)
export function usePlaces(projectId: string): Places | 'loading' {
  const n = usePlacesTurn(projectId), [v, set] = useState<{ of: string; p: Places } | null>(null)
  useEffect(() => { let on = true; void placesOf(projectId).then((p) => { if (on) set({ of: projectId, p }) }); return () => { on = false } }, [projectId, n])
  return v && v.of === projectId ? v.p : 'loading'
}

const newId = (): string => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`)
export interface Telling<K extends Kind = Kind> { id: string; kind: K; set: Partial<Kinds[K]> }
/** Several things at once, taken back together with the id it gives. Null: nothing was saved. What is deduced is said once: again, the same changes nothing. */
const after = (at: string, last: string | undefined): string => (last && at <= last ? new Date(Date.parse(last) + 1).toISOString() : at)
export async function tellRows(projectId: string, by: string, from: Line<unknown>['from'], what: readonly Telling[]): Promise<string | null> {
  if (!what.length) return ''
  const id = newId(), at = new Date().toISOString(); let wrote = false
  const { ok } = await run('readwrite', (s, _out, stop) => {
    for (const w of what) {
      const g = s.get(keyOf(projectId, w.id))
      g.onsuccess = () => {
        // One of another version of the app is not written over.
        if (g.result && !isRow(g.result)) { stop(); return }
        const had = g.result as Row | undefined, now = had && valueOf(had) as Record<string, unknown> | null
        if (from === 'deduced' && now && Object.entries(w.set).every(([k, v]) => JSON.stringify(now[k]) === JSON.stringify(v))) return
        wrote = true
        s.put({ ...(had ?? { v: 1, id: w.id, projectId, kind: w.kind, said: [] }), said: [...(had?.said ?? []), { id, /* Never before what is there: the clock of a colleague may be ahead. */ at: after(at, had?.said[had.said.length - 1]?.at), by, from, set: w.set }] }, keyOf(projectId, w.id))
      }
    }
  })
  if (ok && wrote) changed(projectId)
  return ok ? id : null
}
export async function untellRows(projectId: string, id: string): Promise<boolean> {
  const at = new Date().toISOString()
  const { ok } = await run('readwrite', (s) => {
    const c = s.index(BY).openCursor(projectId)
    c.onsuccess = () => { const x = c.result; if (!x) return; if (isRow(x.value) && x.value.said.some((l) => l.id === id && !l.undone)) x.update({ ...x.value, said: x.value.said.map((l) => (l.id === id && !l.undone ? { ...l, undone: at } : l)) }); x.continue() }
  })
  if (ok) changed(projectId)
  return ok
}

// ── For the full copy, and for deleting ───────────────────────────────────────

/** As they are stored, with the ones this version cannot read. Null: they cannot be read. */
export async function rowsOut(projectId: string): Promise<unknown[] | null> {
  if (!(await there())) return []
  const { ok, value } = await run<unknown[]>('readonly', (s, out) => { const r = s.index(BY).getAll(projectId); r.onsuccess = () => out(r.result) })
  return ok ? value ?? [] : null
}
/** What is here stays, and what was said in the copy is added. False: nothing was written. */
export async function rowsIn(projectId: string, rows: readonly unknown[]): Promise<boolean> {
  if (!rows.length) return true
  const { ok } = await run('readwrite', (s) => {
    for (const x of rows) {
      const id = (x as { id?: unknown } | null)?.id
      if (typeof id !== 'string' || !id || id.includes('|')) continue
      const k = keyOf(projectId, id), g = s.get(k)
      g.onsuccess = () => { if (!g.result) s.put({ ...(x as object), projectId }, k); else if (isRow(g.result) && isRow(x)) s.put(joinRows(g.result, x), k) }
    }
  })
  if (ok) changed(projectId)
  return ok
}
export async function dropRows(projectId: string): Promise<boolean> {
  if (!(await there())) return true
  const { ok } = await run('readwrite', (s) => { const c = s.index(BY).openCursor(projectId); c.onsuccess = () => { if (c.result) { c.result.delete(); c.result.continue() } } })
  if (ok) changed(projectId)
  return ok
}
