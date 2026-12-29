// ─── Days that are not in the tasks ───────────────────────────────────────────
// From a property of the elements, or from a table: each thing with its first and
// last day. A phase without a day is an order: the first one, the second one. Pure.

import type { Day } from './days'
import { OPEN_END, type Build, type Piece } from './pieces'
import { sayDay, type Order } from './say-day'
import type { BuildFile, Clue, Span } from './types'

export function buildOfSpans(f: BuildFile, spans: ReadonlyMap<number, Span>): Build {
  const pieces: Piece[] = [], at = new Map<number, Piece>(), parts = new Map<number, number[]>()
  for (let i = 0; i < f.parts.length; i += 2) { const l = parts.get(f.parts[i]); if (l) l.push(f.parts[i + 1]); else parts.set(f.parts[i], [f.parts[i + 1]]) }
  for (const [t, s] of spans) {
    const b0 = s.s ?? s.e; if (b0 === null) continue
    const p: Piece = { t, b0, b1: s.e ?? OPEN_END, d0: -1, d1: -1, stood: false, tasks: [], via: -1, half: s.s === null || s.e === null }
    pieces.push(p); at.set(t, p)
  }
  const todo = [...pieces]
  for (let p = todo.pop(); p; p = todo.pop()) for (const k of parts.get(p.t) ?? []) if (!at.has(k)) { const q: Piece = { ...p, t: k, via: p.via >= 0 ? p.via : p.t }; pieces.push(q); at.set(k, q); todo.push(q) }
  const under = (x: number): boolean => (parts.get(x) ?? []).some((k) => at.has(k)), counted = pieces.filter((p) => f.things[p.t].shape || !under(p.t))
  const bare = f.things.flatMap((t, i) => (t.shape && !at.has(i) && !under(i) ? [i] : []))
  let first = Infinity, last = -Infinity; for (const p of counted) { first = Math.min(first, p.b0); last = Math.max(last, p.b1 < OPEN_END ? p.b1 : p.b0) }
  return { pieces: counted, bare, used: [], other: [], dayless: [], first, last, tasks: 0, idle: 0, inward: false }
}

/** Numbers in their order, and names with numbers too: "Fase 2" goes before "Fase 10". */
export const inOrder = (values: readonly string[]): number[] => values.map((_, i) => i).sort((a, b) => values[a].localeCompare(values[b], undefined, { numeric: true, sensitivity: 'base' }))
export const howMany = (c: Clue): number => { let n = 0; for (const v of c.of) if (v >= 0) n++; return n }

/** `order`: the places of the values, the first to be built first. The day is then its place in it. */
export function buildOfPhases(f: BuildFile, c: Clue, order: readonly number[]): Build {
  const at = new Map(order.map((v, i) => [v, i])), spans = new Map<number, Span>()
  for (const [t, v] of c.of.entries()) { const i = v < 0 ? undefined : at.get(v); if (i !== undefined) spans.set(t, { s: i, e: i }) }
  return buildOfSpans(f, spans)
}
/** Each value is the day when its elements are built. */
export function buildOfDays(f: BuildFile, c: Clue, order: Order): Build {
  const days = c.values.map((v): Day | null => sayDay(v, order)), spans = new Map<number, Span>()
  for (const [t, v] of c.of.entries()) { const d = v < 0 ? null : days[v]; if (d !== null) spans.set(t, { s: d, e: d }) }
  return buildOfSpans(f, spans)
}
