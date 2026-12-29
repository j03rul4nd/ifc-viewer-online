// ─── A walk: where somebody went, and when ───────────────────────────────────
// Pure. First the way is drawn, level by level, and then the hour is said at a
// few points of it. Between two of them, the seconds that it moved are spread
// over the metres; the ones it was still are taken out. What comes out is said
// with how far off it may be.

import type { Show } from './covers'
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
export interface Pin { t: number; leg: number; s: number; /** Where somebody pressed, and on which level: the way is drawn by hand and may go by one side. */ at?: [x: number, y: number]; on?: string }
export interface Route {
  name: string; day: string
  /** The set of models that counted that day. */
  set: string | null
  /** Seconds from the first one. */
  shots: Array<{ proof: string; t: number }>
  legs: Leg[]; pins: Pin[]
  /** From a second to another it did not move. Null: nobody has looked for it. */
  still: Array<[from: number, to: number]> | null
  /** What is added to the direction of the camera to have the one of the plan. */
  north: number | null
  looks?: Record<string, number>
  /** Of these it was only said that they look as another one, of which nobody knew it. */
  alike?: string[]
  /** The video that its pictures come from, that is not kept. `id`: to know it if it is dropped again. `began`: the hour that was said for its first picture. */
  video?: { id: string; name: string; seconds: number; began: string }
  /** What is given to somebody else (covers.ts). Read with showOf. */
  show?: Show
  /** What somebody did not know, or left as it is: it is not asked again. A picture, or a foot of a stair (`leg|end`). Another way begins anew. */
  left?: string[]
  off?: true
}
export interface Walked extends Route { id: string }
export const routesOf = (rows: readonly Row[]): Walked[] => rows.flatMap((r) => { if (r.kind !== 'route') return []; const v = valueOf(r as Row<'route'>); return !v || v.off || !Array.isArray(v.shots) || !v.shots.length ? [] : [{ name: '', day: '', set: null, legs: [], pins: [], still: null, north: null, ...v, shots: v.shots, id: r.id }] }).sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : a.id < b.id ? -1 : 1))

/** What is said of a walk when it begins. Without its stops: nobody has looked, and a person that says "none" would win over what is found later. */
export const begun = (day: string, set: string | null, shots: Route['shots']): Partial<Route> => ({ name: '', day, set, shots, legs: [], pins: [], north: null })

/** The hours of its pictures, from the first one. The ones with no hour are left out. */
export function shotsOf(proofs: readonly Proof[]): Route['shots'] {
  const l = proofs.flatMap((p) => { const w = whenOf(p); return w && w.value.length > 10 ? [{ proof: p.id, at: seconds(w.value) }] : [] }).filter((x) => Number.isFinite(x.at)).sort((a, b) => a.at - b.at || (a.proof < b.proof ? -1 : 1))
  return l.map((x) => ({ proof: x.proof, t: x.at - l[0].at }))
}

/** Nobody draws where they were better than this, in metres. The same as walk.ts. With the corners up to 4 m off,
 *  99 of 100 pictures of the station are inside; with 3 they were 95, and somebody who looked found two outside. */
export const DRAWN_M = 4.5
/** Where somebody pressed. The same as a photo that is put by hand. */
const PRESSED_M = 0.5
/** Of the metres to the nearest point with an hour, how many it may be off. Measured with the two walks
 *  of the station (route.test.ts): what goes wrong is a stop that nobody knows of. */
export const DRIFT = 0.35, DRIFT_BLIND = 0.8
/** On a connector, in seconds and as a length, when nobody says its hours: slow for a stair, right for an escalator. */
const VIA_M = 12

const far = (a: readonly number[], b: readonly number[]): number => Math.hypot(a[0] - b[0], a[1] - b[1])
export const lengthOf = (l: Leg): number => (l.via ? VIA_M : l.path.reduce((s, p, i) => (i ? s + far(l.path[i - 1], p) : 0), 0))
/** Between two levels with nothing said of how it went from one to the other there was a stair all the same, and it took its time. */
const jump = (a: Leg | undefined, b: Leg | undefined): number => (a?.level && b?.level && a.level !== b.level ? VIA_M : 0)
/** Metres from the beginning, at the beginning of each leg and at the end. */
const starts = (legs: readonly Leg[]): number[] => legs.reduce((l, g, i) => [...l, l[l.length - 1] + lengthOf(g) + jump(g, legs[i + 1])], [0])

export interface At { leg: number; /** Null: on a connector. */ level: string | null; via: string | null; at: PlanPoint | null; /** On a connector, from 0 to 1. */ part: number; margin: number; /** The way it goes there, in degrees clockwise from the y of the project. Null: it has no metres. */ going: number | null }

function pointOn(legs: readonly Leg[], from: readonly number[], s: number, joined: readonly Joined[]): Omit<At, 'margin'> {
  let i = 0; while (i < legs.length - 1 && s >= from[i + 1]) i++
  // On a stair that nobody marked: it is drawn at the end that is nearer.
  const over = s - from[i] - lengthOf(legs[i]), gap = jump(legs[i], legs[i + 1]); if (gap && over > gap / 2) { i++; s = from[i] }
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
export function moving(still: Route['still'], t: number, from = 0): number { let m = t - from; for (const [a, b] of still ?? []) m -= Math.max(0, Math.min(t, b) - Math.max(from, a)); return Math.max(0, m) }

const NO_SIDE: readonly [number, number] = [0, 0]
/** From the way to where somebody pressed. */
function asideOf(g: Leg, p: Pin): readonly [number, number] {
  if (!p.at || g.via || !g.level || p.on !== g.level) return NO_SIDE
  const q = pointOn([g], [0, lengthOf(g)], p.s, []).at; return q ? [p.at[0] - q.x, p.at[1] - q.y] : NO_SIDE
}
/** Metres into a stair that nobody marked, from its nearer end. */
function unmarked(legs: readonly Leg[], from: readonly number[], s: number): number { for (let i = 0; i < legs.length - 1; i++) { const a = from[i] + lengthOf(legs[i]); if (s > a && s < from[i + 1]) return Math.min(s - a, from[i + 1] - s) } return 0 }
type Known = { s: number; leg: number; by: readonly [number, number] }
/** Beside a point that somebody pressed the way goes by there too, less and less up to the next one or to the end of its level. What was pressed on one level says nothing of another. */
function aside(a: Known, b: Known, s: number, u: number, leg: number, from: number, to: number): readonly [number, number] {
  const lo = Math.max(a.s, from), hi = Math.min(b.s, to), k = hi - lo > 1e-6 ? (s - lo) / (hi - lo) : u, A = a.leg === leg ? a.by : NO_SIDE, B = b.leg === leg ? b.by : NO_SIDE
  return [A[0] * (1 - k) + B[0] * k, A[1] * (1 - k) + B[1] * k]
}

/** Where it was at each second. Null: the way is not drawn yet. */
export function placeAt(r: Pick<Route, 'legs' | 'pins' | 'still' | 'shots'>, joined: readonly Joined[] = []): ((t: number) => At) | null {
  const drift = r.still ? DRIFT : DRIFT_BLIND, from = starts(r.legs), all = from[from.length - 1], last = r.shots[r.shots.length - 1]?.t ?? 0
  if (!r.legs.length || !(all > 0)) return null
  // The first picture is at the beginning and the last one at the end, while nobody says another thing.
  const said = r.pins.filter((p) => r.legs[p.leg]).map((p) => ({ t: p.t, leg: p.leg, s: from[p.leg] + (r.legs[p.leg].via ? Math.min(1, Math.max(0, p.s)) * VIA_M : Math.min(lengthOf(r.legs[p.leg]), Math.max(0, p.s))), by: asideOf(r.legs[p.leg], p) })).sort((a, b) => a.t - b.t || a.s - b.s)
  const pins = [...(said[0]?.t === 0 ? [] : [{ t: 0, leg: 0, s: 0, by: NO_SIDE }]), ...said, ...(said[said.length - 1]?.t === last && said.length ? [] : [{ t: last, leg: r.legs.length - 1, s: all, by: NO_SIDE }])]
  // In a lift the picture does not change, and it moves.
  return (t) => {
    let i = 0; while (i < pins.length - 2 && t > pins[i + 1].t) i++
    const a = pins[i], b = pins[i + 1] ?? a, still = r.legs[pointOn(r.legs, from, (a.s + b.s) / 2, joined).leg].via && b.s - a.s <= VIA_M + 1e-6 ? null : r.still, whole = moving(still, b.t, a.t), now = moving(still, Math.min(b.t, Math.max(a.t, t)), a.t), u = whole > 0 ? now / whole : t >= b.t ? 1 : 0, s = a.s + (b.s - a.s) * u
    // The ends that nobody said count as points: that is where the way was drawn from and to.
    const on = pointOn(r.legs, from, s, joined), side = on.level && on.at ? aside(a, b, s, u, on.leg, from[on.leg], from[on.leg] + lengthOf(r.legs[on.leg])) : NO_SIDE
    return { ...on, at: on.at && { x: on.at.x + side[0], y: on.at.y + side[1] }, margin: Math.min(DRAWN_M, ...[a, b].map((x) => (x.by === NO_SIDE || x.leg !== on.leg ? DRAWN_M : PRESSED_M + Math.abs(s - x.s)))) + unmarked(r.legs, from, s) + drift * Math.min(Math.abs(s - a.s), Math.abs(b.s - s)) }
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
export function doubtful(r: Pick<Route, 'legs' | 'pins' | 'still' | 'shots'>, joined: readonly Joined[] = [], over = DRAWN_M + 3): { proof: string; margin: number } | null {
  const at = placeAt(r, joined); if (!at) return null
  const l = r.shots.map((s) => ({ proof: s.proof, margin: at(s.t).margin })).sort((a, b) => b.margin - a.margin)[0]
  return l && l.margin > over ? l : null
}

/** The nearest walk in time whose way can be used again: every level and every stair of it is still there. Only to propose. */
export function sameWay(r: Pick<Walked, 'id' | 'day'>, all: readonly Walked[], levels: ReadonlySet<string>, joined: readonly Joined[]): Walked | null {
  const away = (x: Walked): number => Math.abs(Date.parse(x.day) - Date.parse(r.day)) || 0
  return all.filter((x) => x.id !== r.id && x.legs.length > 0 && x.legs.every((g) => (g.via ? joined.some((c) => c.id === g.via) : !!g.level && levels.has(g.level)))).sort((a, b) => away(a) - away(b) || (a.id < b.id ? -1 : 1))[0] ?? null
}

// ── Drawing the way ───────────────────────────────────────────────────────────

/** A corner more on this level. Another level without a connector begins again there. */
export function addCorner(legs: readonly Leg[], level: string, p: PlanPoint): Leg[] {
  const l = legs[legs.length - 1], at: [number, number] = [p.x, p.y]
  return l && l.level === level ? [...legs.slice(0, -1), { ...l, path: [...l.path, at] }] : [...legs, { level, via: null, path: [at] }]
}
/** It takes a stair, and goes on where it arrives. */
export function takeJoin(legs: readonly Leg[], c: Joined, from: string, to: string): Leg[] {
  const stop = (level: string): PlanPoint | undefined => c.at.find((s) => s.floor.key === level), a = stop(from), b = stop(to)
  return a && b ? [...addCorner(legs, from, a), { level: null, via: c.id, path: [] }, { level: to, via: null, path: [[b.x, b.y]] }] : [...legs]
}
/** The last corner back. A stair goes whole, with the corner at its foot. */
export function dropCorner(legs: readonly Leg[]): Leg[] {
  const l = legs[legs.length - 1]; if (!l) return []
  if (l.path.length > 1) return [...legs.slice(0, -1), { ...l, path: l.path.slice(0, -1) }]
  return legs[legs.length - 2]?.via ? dropCorner(legs.slice(0, -2)) : legs.slice(0, -1)
}
/** The hours that still have a way under them. */
export const pinsOn = (legs: readonly Leg[], pins: readonly Pin[]): Pin[] => pins.filter((p) => legs[p.leg] && p.s <= (legs[p.leg].via ? 1 : lengthOf(legs[p.leg])) + 0.01)
/** One hour for each second: the last one said. */
export const withPin = (pins: readonly Pin[], p: Pin): Pin[] => [...pins.filter((x) => Math.abs(x.t - p.t) > 0.01 && !(x.leg === p.leg && x.s === p.s)), p].sort((a, b) => a.t - b.t)

/** An hour that somebody says now takes off the ones that go against it. */
export function agreed(legs: readonly Leg[], pins: readonly Pin[], p: Pin): { pins: Pin[]; off: number } {
  const from = starts(legs), at = (x: Pin): number => from[x.leg] + (legs[x.leg]?.via ? x.s * VIA_M : x.s), l = withPin(pinsOn(legs, pins), p), keep = l.filter((x) => x === p || (x.t < p.t ? at(x) <= at(p) + 0.01 : at(x) >= at(p) - 0.01))
  return { pins: keep, off: l.length - keep.length }
}

/** What is pressed, on the way. Where it goes twice by the same place, the one nearest to where it was thought to be. */
export function onWay(legs: readonly Leg[], levels: readonly string[], p: PlanPoint, near: { leg: number; s: number } | null): { leg: number; s: number; off: number } | null {
  const from = starts(legs), was = near && from[near.leg] + near.s, all: Array<{ leg: number; s: number; off: number; apart: number }> = []
  legs.forEach((g, leg) => {
    if (!g.level || !levels.includes(g.level)) return
    let done = 0
    g.path.forEach((b, i) => { const a = g.path[Math.max(0, i - 1)], m = far(a, b), u = m ? Math.max(0, Math.min(1, ((p.x - a[0]) * (b[0] - a[0]) + (p.y - a[1]) * (b[1] - a[1])) / (m * m))) : 0, s = done + m * u; done += m; all.push({ leg, s, off: Math.hypot(a[0] + (b[0] - a[0]) * u - p.x, a[1] + (b[1] - a[1]) * u - p.y), apart: was === null ? 0 : Math.abs(from[leg] + s - was) }) })
  })
  const best = Math.min(...all.map((x) => x.off)), l = all.filter((x) => x.off < best + 1).sort((a, b) => a.apart - b.apart || a.off - b.off)[0]
  return l ? { leg: l.leg, s: l.s, off: l.off } : null
}

// ── Which way it looks ────────────────────────────────────────────────────────

const turn = (d: number): number => ((d % 360) + 360) % 360, apart = (a: number, b: number): number => Math.abs(((a - b + 540) % 360) - 180)
/** What the camera says and where it walked, one against the other: people look where they go. Null when they do not agree. */
export function northBy(heads: ReadonlyArray<number | null>, going: ReadonlyArray<number | null>): number | null {
  const l = heads.flatMap((h, i) => (h === null || going[i] === null || going[i] === undefined ? [] : [turn(going[i]! - h)])); if (l.length < 5) return null
  const mid = l.reduce((best, a) => { const w = l.reduce((s, b) => s + apart(a, b), 0); return w < best.w ? { a, w } : best }, { a: 0, w: Infinity }).a
  return l.filter((x) => apart(x, mid) <= 35).length >= l.length * 0.7 ? mid : null
}
/** The way it went, there or just before: on a stair it is not known. */
export function goingAt(places: ReadonlyArray<Pick<At, 'going'> | null>, k: number): number | null {
  for (let j = k; j >= 0; j--) { const g = places[j]?.going; if (g !== null && g !== undefined) return g }
  return places.find((p) => p?.going != null)?.going ?? null
}
export type LookBy = 'said' | 'alike' | 'corrected' | 'camera' | 'going'
/** The middle of each picture, in degrees clockwise from the y of the project. `north`: what the file and the map say together, when they do. */
export function centresOf(r: Pick<Route, 'shots' | 'north' | 'looks' | 'alike'>, heads: ReadonlyArray<number | null>, going: ReadonlyArray<number | null>, north: number | null): Array<{ deg: number; by: LookBy }> {
  // On a stair it looks as just before it.
  const ways: number[] = []; let last = going.find((g) => g !== null) ?? 0; for (const g of going) { if (g !== null) last = g; ways.push(last) }
  const guess = north ?? northBy(heads, going) ?? 0
  return r.shots.map((s, i) => { const said = r.looks?.[s.proof], h = heads[i]; return said !== undefined ? { deg: turn(said), by: r.alike?.includes(s.proof) ? 'alike' as const : 'said' as const } : { deg: turn((h ?? ways[i] ?? 0) + (r.north ?? (h === null ? 0 : guess))), by: r.north !== null ? 'corrected' as const : h === null ? 'going' as const : 'camera' as const } })
}
/** Degrees that a direction may be wrong by, when it is said by pressing something that is `far` metres from a place that may be `margin` off. */
export const aimError = (margin: number, far: number): number => (margin <= 0 ? 0 : margin >= far ? 180 : (Math.asin(margin / far) * 180) / Math.PI)
/** More than this, and its place has to be said before where it looks. */
export const AIM_MAX = 15
/** Somebody says that the middle of a picture looks there. Only of that one do they know it: with `all`, the rest turns as much, and what was said of any other one before stays. */
/** `sure` false: it was put to look as another picture, and of that one it is only supposed. */
export function turnWalk(r: Pick<Route, 'looks' | 'alike'>, proof: string, deg: number, all: { head: number | null; going: number | null } | null, sure = true): Partial<Route> {
  const alike = [...(r.alike ?? []).filter((x) => x !== proof), ...(sure ? [] : [proof])]
  return { ...(alike.length || r.alike ? { alike } : {}), looks: { ...r.looks, [proof]: turn(deg) }, ...(all ? { north: northFor(deg, all.head, all.going) } : {}) }
}
export const northFor = (deg: number, head: number | null, going: number | null): number => turn(deg - (head ?? going ?? 0))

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
export function stillOf(shots: ReadonlyArray<{ t: number; small: Uint8Array | null }>, same: number): Array<[number, number]> {
  const out: Array<[number, number]> = []
  for (let i = 1; i < shots.length; i++) { const a = shots[i - 1], b = shots[i]; if (!a.small || !b.small || unlike(a.small, b.small) > same) continue; const l = out[out.length - 1]; if (l && l[1] === a.t) l[1] = b.t; else out.push([a.t, b.t]) }
  return out
}

/** A photo that somebody put by hand is not moved by a walk. */
export const free = (p: Pick<Proof, 'said'>): boolean => !saidOf(p, 'where')
