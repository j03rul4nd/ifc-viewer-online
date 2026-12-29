// ─── From tasks to pieces ─────────────────────────────────────────────────────
// Each element with the days that somebody gave it, and where they come from.
// The rules are written in docs/BUILD_TIMELINE.md, "How it is counted", and the
// test compares them with a reader that shares nothing with this one. Pure.

import type { Day } from './days'
import type { BuildFile, Span, Task } from './types'

/** Begun, and nobody said that it ended. */
export const OPEN_END = 0x3fffffff
export interface Piece {
  /** Its place in `things`. */
  t: number
  /** Put up from, to. −1 in `b0`: it is only taken down, or it is only being renewed: it was there. */
  b0: Day; b1: Day
  /** Taken down from, to; −1 when it stays. */
  d0: Day; d1: Day
  /** It stood before anybody worked on it. */
  stood: boolean
  tasks: number[]
  /** The whole that gave it its days, by its place in `things`; −1, they are its own. */
  via: number
  /** The file gives only one of the two days. */
  half: boolean
}
export interface Build {
  pieces: Piece[]
  /** With a shape, and no task names them. */
  bare: number[]
  /** A task uses them, and none says when they go up. */
  used: number[]
  /** Their tasks only move them, check them or look after them. */
  other: number[]
  /** They have a task that has no days (for what is really built: that nobody has begun yet). */
  dayless: number[]
  first: Day; last: Day
  /** Tasks, without the ones that are only a title, and how many of them name no element. */
  tasks: number; idle: number
  /** The file writes all its elements as going into a task: they are read as what it builds. */
  inward: boolean
}
export type Which = 'plan' | 'real'

const pairsOf = (l: Int32Array): Map<number, number[]> => { const m = new Map<number, number[]>(); for (let i = 0; i < l.length; i += 2) { const o = m.get(l[i + 1]); if (!o) m.set(l[i + 1], [l[i]]); else if (!o.includes(l[i])) o.push(l[i]) } return m }

/** A title has the days of the tasks inside it when it gives none. */
function spanOf(tasks: readonly Task[], kids: ReadonlyMap<number, number[]>, i: number, which: Which): Span | null {
  const own = tasks[i][which]; if (own || !tasks[i].title) return own
  const l = (kids.get(i) ?? []).flatMap((k) => spanOf(tasks, kids, k, which) ?? []); if (!l.length) return null
  const s = l.flatMap((x) => x.s ?? []), e = l.flatMap((x) => x.e ?? [])
  return { s: s.length ? Math.min(...s) : null, e: e.length === l.length ? Math.max(...e) : null }
}

/** `schedule`: only the tasks of that one, by its place in `schedules`. */
export function piecesOf(f: BuildFile, o: { which?: Which; schedule?: number } = {}): Build {
  const which = o.which ?? 'plan', { tasks, things } = f, mine = (t: number): boolean => o.schedule === undefined || tasks[t].in.includes(o.schedule)
  const kids = new Map<number, number[]>(); for (const [i, t] of tasks.entries()) if (t.up >= 0) { const l = kids.get(t.up); if (l) l.push(i); else kids.set(t.up, [i]) }
  const spans = tasks.map((_, i) => spanOf(tasks, kids, i, which)), out = pairsOf(f.out), into = pairsOf(f.into), inward = !out.size && into.size > 0, links = new Map(out), used: number[] = []
  for (const [x, l] of into) {
    const take = inward ? l : l.filter((t) => tasks[t].does === 'down')
    if (take.length) links.set(x, [...new Set([...(links.get(x) ?? []), ...take])]); else if (!links.has(x) && l.some(mine)) used.push(x)
  }
  const inside = (t: number, of: number): boolean => { for (let u = tasks[t].up; u >= 0; u = tasks[u].up) if (u === of) return true; return false }
  const idle = new Set<number>(); for (const [i, t] of tasks.entries()) if (!t.title && mine(i)) idle.add(i)
  const count = idle.size, pieces: Piece[] = [], at = new Map<number, Piece>(), other: number[] = [], dayless: number[] = []
  for (const l of [...out.values(), ...into.values()]) for (const t of l) if (!inward || !tasks[t].title) idle.delete(t)
  for (const [x, l] of links) {
    const all = l.filter(mine); if (!all.length) continue
    const its = all.filter((t) => !tasks[t].title || !all.some((k) => k !== t && inside(k, t))), up = its.filter((t) => tasks[t].does === 'up'), down = its.filter((t) => tasks[t].does === 'down')
    if (!up.length && !down.length) { other.push(x); continue }
    const p = piece(x, up, down, spans, tasks); if (!p) { dayless.push(x); continue }
    pieces.push(p); at.set(x, p)
  }
  // A whole gives its days to the parts that have none.
  const parts = new Map<number, number[]>(); for (let i = 0; i < f.parts.length; i += 2) { const l = parts.get(f.parts[i]); if (l) l.push(f.parts[i + 1]); else parts.set(f.parts[i], [f.parts[i + 1]]) }
  const todo = [...pieces]
  for (let p = todo.pop(); p; p = todo.pop()) for (const k of parts.get(p.t) ?? []) if (!at.has(k)) { const q: Piece = { ...p, t: k, via: p.via >= 0 ? p.via : p.t }; pieces.push(q); at.set(k, q); todo.push(q) }
  // One without a shape whose parts are here would be counted twice.
  const counted = pieces.filter((p) => things[p.t].shape || !(parts.get(p.t) ?? []).some((k) => at.has(k)))
  const said = new Set([...used, ...other, ...dayless]), under = (x: number): boolean => (parts.get(x) ?? []).some((k) => at.has(k))
  const bare = things.flatMap((t, i) => (t.shape && !at.has(i) && !said.has(i) && !under(i) ? [i] : []))
  let first = Infinity, last = -Infinity
  for (const [i, s] of spans.entries()) if (s && !tasks[i].title && mine(i)) { first = Math.min(first, s.s ?? s.e!); last = Math.max(last, s.e ?? s.s!) }
  if (first > last) for (const p of counted) { first = Math.min(first, p.b0 >= 0 ? p.b0 : p.d0); last = Math.max(last, p.d1 >= 0 ? p.d1 : p.b1 < OPEN_END ? p.b1 : p.b0) }
  return { pieces: counted, bare, used, other, dayless, first, last, tasks: count, idle: idle.size, inward }
}

function piece(t: number, up: number[], down: number[], spans: ReadonlyArray<Span | null>, tasks: readonly Task[]): Piece | null {
  const reach = (l: number[]): { a: Day; b: Day; half: boolean } | null => {
    const s = l.flatMap((x) => spans[x] ?? []); if (!s.length) return null
    // Only one of the two days: what begins goes on until somebody says; what ends, on that day.
    return { a: Math.min(...s.map((x) => x.s ?? x.e!)), b: Math.max(...s.map((x) => x.e ?? OPEN_END)), half: s.some((x) => x.s === null || x.e === null) }
  }
  const b = reach(up), d = reach(down); if (!b && !d) return null
  return { t, b0: b?.a ?? -1, b1: b?.b ?? -1, d0: d?.a ?? -1, d1: d?.b ?? -1, stood: !b || up.every((x) => tasks[x].type === 'RENOVATION'), tasks: [...up, ...down], via: -1, half: !!b?.half || !!d?.half }
}
