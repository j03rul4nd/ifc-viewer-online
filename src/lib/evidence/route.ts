// ─── A walk: where somebody went, and when ───────────────────────────────────
// Pure. First the way is drawn, level by level, and then the hour is said at a
// few points of it. Between two of them, the seconds that it moved are spread
// over the metres; the ones it was still are taken out. What comes out is said
// with how far off it may be.

import { saidOf, seconds, whenOf } from './facts'
import type { Joined } from './connectors'
import type { Row } from './rows'
import { valueOf } from './rows'
import type { PlanPoint, Proof } from './types'

export interface Leg {
  /** Null on a connector: it goes from one of its stops to another. */
  level: string | null; via: string | null
  path: Array<[x: number, y: number]>
}
/** At this second it was at this metre of this leg. On a connector `s` goes from 0 to 1. */
export interface Pin { t: number; leg: number; s: number }
export interface Route {
  name: string; day: string
  /** The set of models that counted that day. */
  set: string | null
  /** Seconds from the first one. */
  shots: Array<{ proof: string; t: number }>
  legs: Leg[]; pins: Pin[]
  /** From a second to another it did not move. */
  still: Array<[from: number, to: number]>
  /** What is added to the direction of the camera to have the one of the plan. */
  north: number | null
  looks?: Record<string, number>
  off?: true
}
export interface Walked extends Route { id: string }
export const routesOf = (rows: readonly Row[]): Walked[] => rows.flatMap((r) => { if (r.kind !== 'route') return []; const v = valueOf(r as Row<'route'>); return !v || v.off || !Array.isArray(v.shots) || !v.shots.length ? [] : [{ name: '', day: '', set: null, legs: [], pins: [], still: [], north: null, ...v, shots: v.shots, id: r.id }] }).sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : a.id < b.id ? -1 : 1))

/** The hours of its pictures, from the first one. The ones with no hour are left out. */
export function shotsOf(proofs: readonly Proof[]): Route['shots'] {
  const l = proofs.flatMap((p) => { const w = whenOf(p); return w && w.value.length > 10 ? [{ proof: p.id, at: seconds(w.value) }] : [] }).filter((x) => Number.isFinite(x.at)).sort((a, b) => a.at - b.at || (a.proof < b.proof ? -1 : 1))
  return l.map((x) => ({ proof: x.proof, t: x.at - l[0].at }))
}

/** Nobody draws where they were better than this, in metres. The same as walk.ts. */
export const DRAWN_M = 3
/** Of the metres to the nearest point with an hour, how many it may be off. Measured with the station, see route.test.ts. */
export const DRIFT = 0.35
/** On a connector, in seconds and as a length, when nobody says its hours: slow for a stair, right for an escalator. */
const VIA_M = 12

const far = (a: readonly number[], b: readonly number[]): number => Math.hypot(a[0] - b[0], a[1] - b[1])
export const lengthOf = (l: Leg): number => (l.via ? VIA_M : l.path.reduce((s, p, i) => (i ? s + far(l.path[i - 1], p) : 0), 0))
/** Metres from the beginning, at the beginning of each leg and at the end. */
const starts = (legs: readonly Leg[]): number[] => legs.reduce((l, g) => [...l, l[l.length - 1] + lengthOf(g)], [0])

export interface At { leg: number; /** Null: on a connector. */ level: string | null; via: string | null; at: PlanPoint | null; /** On a connector, from 0 to 1. */ part: number; margin: number; /** The way it goes there, in degrees clockwise from the y of the project. Null: it has no metres. */ going: number | null }

function pointOn(legs: readonly Leg[], from: readonly number[], s: number, joined: readonly Joined[]): Omit<At, 'margin'> {
  let i = 0; while (i < legs.length - 1 && s >= from[i + 1]) i++
  const g = legs[i], left = Math.max(0, s - from[i])
  if (g.via) {
    const part = Math.min(1, left / VIA_M), c = joined.find((x) => x.id === g.via), stop = (level: string | null | undefined): PlanPoint | null => { const x = c?.at.find((y) => level && y.floor.ids.includes(level)); return x ? { x: x.x, y: x.y } : null }
    const end = (k: number, first: boolean): PlanPoint | null => { const l = legs[k]; if (!l) return null; const p = first ? l.path[0] : l.path[l.path.length - 1]; return stop(l.level) ?? (p ? { x: p[0], y: p[1] } : null) }
    const a = end(i - 1, false), b = end(i + 1, true)
    return { leg: i, level: null, via: g.via, part, going: null, at: a && b ? { x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part } : a ?? b }
  }
  let d = left
  for (let k = 1; k < g.path.length; k++) { const a = g.path[k - 1], b = g.path[k], m = far(a, b); if (d <= m || k === g.path.length - 1) { const u = m ? Math.min(1, d / m) : 0; return { leg: i, level: g.level, via: null, part: 0, at: { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u }, going: m ? ((Math.atan2(b[0] - a[0], b[1] - a[1]) * 180) / Math.PI + 360) % 360 : null } } d -= m }
  const p = g.path[0]; return { leg: i, level: g.level, via: null, part: 0, at: p ? { x: p[0], y: p[1] } : null, going: null }
}

/** Seconds that it moved, up to `t`. */
export function moving(still: Route['still'], t: number, from = 0): number { let m = t - from; for (const [a, b] of still) m -= Math.max(0, Math.min(t, b) - Math.max(from, a)); return Math.max(0, m) }

/** Where it was at each second. Null: the way is not drawn yet. */
export function placeAt(r: Pick<Route, 'legs' | 'pins' | 'still' | 'shots'>, joined: readonly Joined[] = []): ((t: number) => At) | null {
  const from = starts(r.legs), all = from[from.length - 1], last = r.shots[r.shots.length - 1]?.t ?? 0
  if (!r.legs.length || !(all > 0)) return null
  // The first picture is at the beginning and the last one at the end, while nobody says another thing.
  const said = r.pins.filter((p) => r.legs[p.leg]).map((p) => ({ t: p.t, s: from[p.leg] + (r.legs[p.leg].via ? Math.min(1, Math.max(0, p.s)) * VIA_M : Math.min(lengthOf(r.legs[p.leg]), Math.max(0, p.s))), sure: true })).sort((a, b) => a.t - b.t || a.s - b.s)
  const pins = [...(said[0]?.t === 0 ? [] : [{ t: 0, s: 0, sure: false }]), ...said, ...(said[said.length - 1]?.t === last && said.length ? [] : [{ t: last, s: all, sure: false }])]
  return (t) => {
    let i = 0; while (i < pins.length - 2 && t > pins[i + 1].t) i++
    const a = pins[i], b = pins[i + 1] ?? a, whole = moving(r.still, b.t, a.t), now = moving(r.still, Math.min(b.t, Math.max(a.t, t)), a.t), u = whole > 0 ? now / whole : t >= b.t ? 1 : 0, s = a.s + (b.s - a.s) * u
    // The ends that nobody said count as points: that is where the way was drawn from and to.
    return { ...pointOn(r.legs, from, s, joined), margin: DRAWN_M + DRIFT * Math.min(Math.abs(s - a.s), Math.abs(b.s - s)) }
  }
}

/** Two hours that go against the way: the second is earlier than the first and farther on. */
export function crossed(r: Pick<Route, 'legs' | 'pins'>): Pin[] {
  const from = starts(r.legs), l = [...r.pins].map((p) => ({ p, s: from[p.leg] + p.s })).sort((a, b) => a.p.t - b.p.t)
  return l.flatMap((x, i) => (i && x.s < l[i - 1].s - 1e-6 ? [x.p] : []))
}

/** The feet of the connectors that have no hour yet, in the order of the walk: what is always asked. */
export const missingFeet = (r: Pick<Route, 'legs' | 'pins'>): Array<{ leg: number; end: 0 | 1 }> => r.legs.flatMap((g, i) => (g.via ? ([0, 1] as const).filter((e) => !r.pins.some((p) => p.leg === i && Math.abs(p.s - e) < 0.01)).map((end) => ({ leg: i, end })) : []))
/** Where another hour would help most: the picture that is farthest from any that has one. */
export function doubtful(r: Pick<Route, 'legs' | 'pins' | 'still' | 'shots'>, joined: readonly Joined[] = [], over = 6): { proof: string; margin: number } | null {
  const at = placeAt(r, joined); if (!at) return null
  const l = r.shots.map((s) => ({ proof: s.proof, margin: at(s.t).margin })).sort((a, b) => b.margin - a.margin)[0]
  return l && l.margin > over ? l : null
}

// ── Stops, from the pictures ──────────────────────────────────────────────────

/** Two small pictures (the same number of greys) are nearly the same. A camera on a helmet turns: they are compared at every turn. */
export const SMALL = { w: 48, h: 24 }
export function unlike(a: Uint8Array | readonly number[], b: Uint8Array | readonly number[], { w, h } = SMALL): number {
  let best = Infinity
  // The floor and the ceiling say little, and the head of who carries it is always there.
  const y0 = Math.round(h * 0.2), y1 = Math.round(h * 0.75), mean = (p: ArrayLike<number>): number => { let s = 0; for (let i = y0 * w; i < y1 * w; i++) s += p[i]; return s / ((y1 - y0) * w) }, ma = mean(a), mb = mean(b)
  for (let turn = 0; turn < w; turn++) { let d = 0; for (let y = y0; y < y1; y++) for (let x = 0; x < w; x++) d += Math.abs(a[y * w + x] - ma - (b[y * w + ((x + turn) % w)] - mb)); best = Math.min(best, d / ((y1 - y0) * w)) }
  return best
}
/** Of the pictures in order, from when to when it was still. `same`: how unlike two may be. */
export function stillOf(shots: ReadonlyArray<{ t: number; small: Uint8Array | null }>, same: number): Route['still'] {
  const out: Route['still'] = []
  for (let i = 1; i < shots.length; i++) { const a = shots[i - 1], b = shots[i]; if (!a.small || !b.small || unlike(a.small, b.small) > same) continue; const l = out[out.length - 1]; if (l && l[1] === a.t) l[1] = b.t; else out.push([a.t, b.t]) }
  return out
}

/** A photo that somebody put by hand is not moved by a walk. */
export const free = (p: Pick<Proof, 'said'>): boolean => !saidOf(p, 'where')
