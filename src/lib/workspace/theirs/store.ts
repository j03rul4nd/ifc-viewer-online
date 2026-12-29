// ─── What a company changed, kept cell by cell ──────────────────────────────
// Its words, steps, fields and the order of its screens. Each small answer is a
// cell with the time it was given: two copies join cell by cell, the newest one
// stays, and nothing is taken away for good (docs/YOURS.md). A cell of a project
// begins with `p/<id>/`, and says more than the one of the company.

import type { KvStore } from '../../brand/company-brand'

export const THEIRS_KEY = 'ifc:workspace-theirs:v1', MINE_KEY = 'ifc:workspace-theirs-me:v1', THEIRS_EVENT = 'ifc-theirs'
export type Cell = readonly [value: unknown, at: number]
export type Cells = Readonly<Record<string, Cell>>
/** `null` as a value: it goes back to what it was before (ours, or the one of the company). */
export type Changes = Record<string, unknown>
const MOST = 4000, BIG = 2000

const kv = (s?: KvStore): KvStore | null => { if (s) return s; try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null } }
/** Anything that comes from outside: only cells with a time, and not too big. */
export function readCells(v: unknown): Cells {
  const from = (v as { cells?: unknown } | null)?.cells
  if (!from || typeof from !== 'object' || Array.isArray(from)) return {}
  return Object.fromEntries(Object.entries(from).flatMap(([k, c]): Array<[string, Cell]> => (k.length < 200 && k !== '__proto__' && Array.isArray(c) && Number.isFinite(c[1]) && c[0] !== undefined && JSON.stringify(c[0]).length <= BIG ? [[k, [c[0], c[1] as number]]] : [])).slice(0, MOST))
}
/** The newest of each cell. The same in any order, and as many times as wanted. */
export function joinCells(a: Cells, b: Cells): Cells {
  const out: Record<string, Cell> = { ...a }
  for (const [k, c] of Object.entries(b)) { const had = out[k]; if (!had || c[1] > had[1] || (c[1] === had[1] && JSON.stringify(c[0]) > JSON.stringify(had[0]))) out[k] = c }
  return out
}

const kept = new Map<string, { raw: string | null; cells: Cells }>()
export function loadCells(key = THEIRS_KEY, s?: KvStore): Cells {
  let raw: string | null = null
  try { raw = kv(s)?.getItem(key) ?? null } catch { /* a browser that keeps nothing */ }
  const had = kept.get(key)
  if (!s && had && had.raw === raw) return had.cells
  let cells: Cells = {}
  try { cells = readCells(JSON.parse(raw ?? 'null')) } catch { /* it was not ours */ }
  if (!s) kept.set(key, { raw, cells })
  return cells
}
/** False: it did not fit in this browser, and nothing changed. What the other tab wrote is kept. */
export function change(changes: Changes, key = THEIRS_KEY, s?: KvStore, now = Date.now()): boolean {
  const had = loadCells(key, s), last = Object.keys(changes).reduce((m, k) => Math.max(m, (had[k]?.[1] ?? 0) + 1), now)
  return putCells(Object.fromEntries(Object.entries(changes).map(([k, v]) => [k, [v ?? null, last] as Cell])), key, s)
}
export function putCells(more: Cells, key = THEIRS_KEY, s?: KvStore): boolean {
  try {
    const store = kv(s); if (!store) return false
    const next = joinCells(loadCells(key, s), more)
    if (Object.keys(next).length > MOST) return false
    store.setItem(key, JSON.stringify({ v: 1, cells: next }))
  } catch { return false }
  if (!s && typeof window !== 'undefined') window.dispatchEvent(new Event(THEIRS_EVENT))
  return true
}
/** The value, or undefined when nobody said anything or it was put back. */
export const cell = <T>(c: Cells, k: string): T | undefined => (c[k]?.[0] ?? undefined) as T | undefined
/** What puts things as they were before `changes`. */
export const undoOf = (before: Cells, changes: Changes): Changes => Object.fromEntries(Object.keys(changes).map((k) => [k, before[k]?.[0] ?? null]))
/** The ids of a list: `field/<id>/name` gives the ids of `field/`. */
export const idsOf = (c: Cells, list: string): string[] => [...new Set(Object.keys(c).filter((k) => k.startsWith(list)).map((k) => k.slice(list.length).split('/')[0]!))]
export const newId = (): string => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4)
/** What somebody writes to name a thing: one line of text, not too long. */
export const oneLine = (v: unknown, most = 40): string => (typeof v === 'string' ? v.normalize('NFC').replace(/[\u0000-\u001f\u007f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, most) : '')
/** Another tab or this one changed something. */
export function onTheirs(f: () => void): () => void {
  const other = (e: StorageEvent): void => { if (!e.key || e.key === THEIRS_KEY || e.key === MINE_KEY) f() }
  window.addEventListener(THEIRS_EVENT, f); window.addEventListener('storage', other)
  return () => { window.removeEventListener(THEIRS_EVENT, f); window.removeEventListener('storage', other) }
}
