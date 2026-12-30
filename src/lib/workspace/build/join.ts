// ─── Several models on one bar ────────────────────────────────────────────────
// The files that are open, read as if they were one: the page, the lists and the
// 3D go on asking one file and its pieces. Each model has its own source of days;
// the ones that stand still and the ones that are not seen are drawn and not
// counted: a number of the bar is always of what moves in sight. Pure.
// docs/JOB_IN_TIME.md, truth 1.

import type { Day } from './days'
import type { Build, Piece } from './pieces'
import type { Shown } from './said'
import { AWAY, packed, STILL } from './state'
import type { BuildFile } from './types'

export interface One {
  stream: string; delivery: string; name: string
  f: BuildFile
  /** Null: nothing says when it is built. */
  shown: Shown | null
  /** It is on the screen; and it goes up with the days, or stands there whole. */
  seen: boolean; moves: boolean
}
export interface Part extends One { /** Where its things and its tasks begin in the joined file. */ t0: number; k0: number }
export interface Job { f: BuildFile; shown: Shown | null; parts: Part[]; /** Of all that have days, seen or not: the bar does not change its length when one is hidden. */ first: Day; last: Day }

/** Only an order of steps has no days: it moves when it is the only one that does. */
export const canMove = (x: Pick<One, 'shown'>): boolean => !!x.shown && !x.shown.names
export const isMoving = (x: One): boolean => x.seen && x.moves && !!x.shown
/** With some that have days, the ones that only have an order stand still; and of several orders, one at a time. */
const settled = (l: readonly One[]): One[] => { const on = l.filter(isMoving), days = on.some(canMove), first = on[0]; return l.map((x) => (x.moves && x.shown?.names && (days || x !== first) ? { ...x, moves: false } : x)) }

export function joined(all: readonly One[]): Job {
  const ones = settled(all); let t0 = 0, k0 = 0, s0 = 0, first = Infinity, last = -Infinity
  const parts = ones.map((x): Part => { const p = { ...x, t0, k0 }; t0 += x.f.things.length; k0 += x.f.tasks.length; return p })
  for (const x of parts) if (x.shown && !x.shown.names) { first = Math.min(first, x.shown.build.first); last = Math.max(last, x.shown.build.last) }
  if (parts.length === 1) { const x = parts[0], b = x.shown?.build; return { f: x.f, shown: isMoving(x) ? x.shown : null, parts, first: b?.first ?? 0, last: b?.last ?? 0 } }
  const pairs = (of: 'out' | 'into' | 'parts'): Int32Array => { const out = new Int32Array(parts.reduce((n, x) => n + x.f[of].length, 0)); let o = 0; for (const x of parts) { const l = x.f[of], a = of === 'parts' ? x.t0 : x.k0; for (let i = 0; i < l.length; i += 2) { out[o++] = l[i] + a; out[o++] = l[i + 1] + x.t0 } } return out }
  const f: BuildFile = {
    look: parts[0]?.f.look ?? 0, schema: parts[0]?.f.schema ?? '', things: parts.flatMap((x) => x.f.things), schedules: parts.flatMap((x) => x.f.schedules), clues: [],
    tasks: parts.flatMap((x) => { const at = s0; s0 += x.f.schedules.length; return x.k0 || at ? x.f.tasks.map((t) => ({ ...t, up: t.up < 0 ? -1 : t.up + x.k0, in: t.in.map((s) => s + at) })) : x.f.tasks }),
    waits: parts.flatMap((x) => (x.k0 ? x.f.waits.map((w) => ({ ...w, a: w.a + x.k0, b: w.b + x.k0 })) : x.f.waits)),
    out: pairs('out'), into: pairs('into'), parts: pairs('parts'), places: parts.reduce((n, x) => n + x.f.places, 0), early: parts.reduce((n, x) => n + x.f.early, 0),
  }
  const on = parts.filter(isMoving); if (!on.length) return { f, shown: null, parts, first, last }
  if (on.length === 1 && on[0].shown!.names) { const b = on[0].shown!.build; first = b.first; last = b.last }
  return { f, shown: together(on), parts, first, last }
}
function together(on: readonly Part[]): Shown {
  const all = on.map((x) => x.shown!), builds = on.map((x) => shifted(x.shown!.build, x.t0, x.k0)), sum = (k: 'tasks' | 'idle'): number => builds.reduce((n, b) => n + b[k], 0), flat = (k: 'bare' | 'used' | 'other' | 'dayless'): number[] => builds.flatMap((b) => b[k])
  const build: Build = { pieces: builds.flatMap((b) => b.pieces), bare: flat('bare'), used: flat('used'), other: flat('other'), dayless: flat('dayless'), first: Math.min(...builds.map((b) => b.first)), last: Math.max(...builds.map((b) => b.last)), tasks: sum('tasks'), idle: sum('idle'), inward: builds.some((b) => b.inward) }
  const same = all.every((s) => s.from === all[0].from && !!s.real === !!all[0].real), { from, real, names } = all[0]
  return { build, from, ...(names ? { names } : {}), ...(same ? real ? { real } : {} : { mixed: true as const }), label: [...new Set(all.map((s) => s.label).filter(Boolean))].join(', '), away: all.reduce((n, s) => n + s.away, 0) }
}
const shifted = (b: Build, t0: number, k0: number): Build => { if (!t0 && !k0) return b; const m = (l: readonly number[]): number[] => l.map((t) => t + t0); return { ...b, pieces: b.pieces.map((p): Piece => ({ ...p, t: p.t + t0, via: p.via < 0 ? -1 : p.via + t0, tasks: p.tasks.map((k) => k + k0) })), bare: m(b.bare), used: m(b.used), other: m(b.other), dayless: m(b.dayless) } }

/** The model that a thing is of. */
export function partOf(parts: readonly Part[], t: number): Part { let at = parts[0]; for (const p of parts) { if (p.t0 > t) break; at = p } return at }
/** Of each model, its things that have something to see: they stand in a row, and `at` is the first one of the row. */
export interface Row { delivery: string; at: number; ids: Int32Array }
export function drawnOf(job: Job): { order: number[]; rows: Row[] } {
  const order: number[] = [], rows = job.parts.map((p): Row => { const at = order.length, ids: number[] = []; p.f.things.forEach((x, i) => { if (x.shape) { order.push(p.t0 + i); ids.push(x.id) } }); return { delivery: p.delivery, at, ids: Int32Array.from(ids) } })
  return { order, rows }
}
/** What the 3D is told of each one that is drawn (lib/build/look). `build`: another plan for the same pieces. */
export function packedJob(job: Job, d: { order: readonly number[]; rows: readonly Row[] }, base: Day, build = job.shown?.build): Float32Array {
  const out = packed(build?.pieces ?? [], d.order, base)
  job.parts.forEach((p, i) => { if (p.seen && isMoving(p)) return; const { at, ids } = d.rows[i]; out.fill(p.seen ? STILL : AWAY, at * 4, (at + ids.length) * 4) })
  return out
}
