// ─── How far each piece is, as it was written down in the viewer ─────────────
// The viewer has kept it for longer than the projects have, by the name of the
// file. It is found by the identifiers of the pieces, so another name does not
// hide it. Pure: it only proposes, and a person brings it.

import type { Piece } from './pieces'
import type { BuiltOne, BuiltSaid, BuiltState } from './said'

export interface Kept { records: readonly unknown[]; /** Milliseconds. */ updatedAt: number }
type Told = Pick<BuiltSaid, 'state' | 'ids' | 'day'> & { note?: string }
const STATE: Record<string, BuiltState> = { done: 'done', in_progress: 'part', not_started: 'none' }
const DAY = /^\d{4}-\d\d-\d\d$/
const dayOf = (ms: number): string => { const d = new Date(ms); return new Date(ms - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10) }

/** What is there and nobody has said here: a piece with a later word, or one of the same day, is left alone. `n`: pieces. */
export function olderFor(kept: readonly Kept[], pieces: readonly Piece[], of: ReadonlyMap<string, BuiltOne>, today: string): { told: Told[]; n: number } {
  const owner = new Map<string, Piece>(), last = new Map<string, { state: BuiltState; day: string; note: string; ms: number }>()
  for (const p of pieces) for (const g of p.ids) owner.set(g, p)
  for (const k of kept) for (const x of k.records) {
    const r = x as { globalId?: unknown; status?: unknown; date?: unknown; percent?: unknown } | null
    if (!r || typeof r.globalId !== 'string' || typeof r.status !== 'string' || !STATE[r.status]) continue
    const p = owner.get(r.globalId)
    // What is said of a part is not of the whole: a flight of a stair is not the stair.
    if (!p || p.g !== r.globalId) continue
    const day = typeof r.date === 'string' && DAY.test(r.date) ? r.date : k.updatedAt ? dayOf(k.updatedAt) : ''
    if (!day || day > today) continue
    const was = last.get(p.g), had = of.get(p.g)
    if ((had && had.day >= day) || (was && (was.day > day || (was.day === day && was.ms > k.updatedAt)))) continue
    const pct = r.status === 'in_progress' && typeof r.percent === 'number' && r.percent > 0 && r.percent < 100 ? `${Math.round(r.percent)} %` : ''
    last.set(p.g, { state: STATE[r.status], day, note: pct, ms: k.updatedAt })
  }
  const by = new Map<string, Told>()
  let n = 0
  for (const p of pieces) {
    const l = last.get(p.g)
    // "Not started" says nothing new of a piece that nobody has said anything of.
    if (!l || (l.state === 'none' && !of.has(p.g))) continue
    const key = `${l.state}|${l.day}|${l.note}`, t = by.get(key) ?? { state: l.state, day: l.day, ids: [], ...(l.note ? { note: l.note } : {}) }
    t.ids.push(...p.ids); by.set(key, t); n++
  }
  return { told: [...by.values()], n }
}
