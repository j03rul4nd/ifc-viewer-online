// A model exported with another north is the same building, turned: every piece is
// in another place, its box has other sides, and nobody has changed anything. Said
// from points that turn with their piece (the middle of its volume, of its
// corners), one from each version. Pure. IFC axes: x east, y north, z up.

import type { ModelSnapshot, SnapElement } from '../../compare/types'
import { placed, turnedBack, type Placing } from '../../evidence/fit'

export type Point = readonly [number, number, number]
export interface Turn { /** What takes the version before to where this one is, around the middle of what both have. */ p: Placing; /** How many go with it. */ n: number }

/** Metres a piece can be off and still go with the rest. */
export const WITH_IT = 0.01
const LEAST_DEG = 0.02, ENOUGH = 8, NEARLY_ALL = 0.8, FAR = 2, MOST = 4000
const angle = (v: number): number => ((v + 540) % 360) - 180
const mid = (l: number[]): number => l.sort((a, b) => a - b)[l.length >> 1] ?? 0

export function turnOf(pairs: ReadonlyArray<readonly [was: Point, is: Point]>): Turn | null {
  if (pairs.length < ENOUGH) return null
  // The direction from one piece to another one that is not beside it, in each version.
  const step = Math.max(1, Math.floor(pairs.length / MOST)), some = pairs.filter((_, i) => i % step === 0), half = some.length >> 1, turns: number[] = []
  for (const k of [half, Math.max(1, some.length >> 2), 1]) for (let i = 0; i < some.length; i++) {
    const [a, x] = some[i], [b, y] = some[(i + k) % some.length], u = [b[0] - a[0], b[1] - a[1]], v = [y[0] - x[0], y[1] - x[1]]
    if (Math.hypot(u[0], u[1]) >= FAR && Math.abs(Math.hypot(u[0], u[1]) - Math.hypot(v[0], v[1])) <= 2 * WITH_IT) turns.push(angle(((Math.atan2(v[1], v[0]) - Math.atan2(u[1], u[0])) * 180) / Math.PI))
  }
  if (turns.length < ENOUGH) return null
  // The densest degree of them, also across the half turn, and then the middle.
  turns.sort((a, b) => a - b)
  const round = [...turns, ...turns.map((v) => v + 360)]; let best = 0, n = 0
  for (let i = 0, j = 0; i < turns.length; i++) { if (j < i) j = i; while (j < round.length && round[j] - round[i] <= 1) j++; if (j - i > n) { n = j - i; best = i } }
  let turnDeg = angle(mid(round.slice(best, best + n))); if (Math.abs(turnDeg) < LEAST_DEG) return null

  const c: [number, number] = [0, 0]; for (const [a] of pairs) { c[0] += a[0] / pairs.length; c[1] += a[1] / pairs.length }
  const by = (deg: number, l: typeof pairs): Placing => { const at = l.map(([a, x]) => { const [i, j] = placed({ dx: 0, dy: 0, dz: 0, turnDeg: deg, pivot: c }, a[0], a[1]); return [x[0] - i, x[1] - j, x[2] - a[2]] }); return { dx: mid(at.map((v) => v[0])), dy: mid(at.map((v) => v[1])), dz: mid(at.map((v) => v[2])), turnDeg: deg, pivot: c } }
  const off = (p: Placing, [a, x]: readonly [Point, Point]): number => { const [i, j] = placed(p, a[0], a[1]); return Math.hypot(x[0] - i, x[1] - j, x[2] - a[2] - p.dz) }
  // Around the middle, with the ones that go together: a thousandth of a degree is a millimetre at 60 m.
  let p = by(turnDeg, pairs)
  for (const near of [0.5, 0.05, WITH_IT]) {
    const l = pairs.filter((x) => off(p, x) <= near); if (l.length < ENOUGH) return null
    const k = l.length, m = [0, 0, 0, 0]; for (const [a, x] of l) { m[0] += a[0] / k; m[1] += a[1] / k; m[2] += x[0] / k; m[3] += x[1] / k }
    let cross = 0, dot = 0; for (const [a, x] of l) { const u = a[0] - m[0], v = a[1] - m[1], q = x[0] - m[2], w = x[1] - m[3]; cross += u * w - v * q; dot += u * q + v * w }
    turnDeg = (Math.atan2(cross, dot) * 180) / Math.PI; p = by(turnDeg, l)
  }
  const with_ = pairs.filter((x) => off(p, x) <= WITH_IT).length
  return with_ >= ENOUGH && with_ >= pairs.length * NEARLY_ALL && Math.abs(turnDeg) >= LEAST_DEG ? { p, n: with_ } : null
}

/** What is kept of it. */
export const turnSaid = ({ p }: Turn): number => Math.round(p.turnDeg * 1000) / 1000 + 0
/** A point of this version, where it would be without the turn. */
export function before(t: Turn, [x, y, z]: Point): [number, number, number] { const b = turnedBack(t.p), [i, j] = placed(b, x, y); return [i, j, z + b.dz] }

// ── The two lists of elements ─────────────────────────────────────────────────
// Kept with the box of each one, in the axes of the 3D: x east, y up, north at -z.

type Geo = NonNullable<SnapElement['geo']>
const middle = (g: Geo | null | undefined): Point | null => (g?.m && g.w ? [g.m[0] + g.w[0], -(g.m[2] + g.w[2]), g.m[1] + g.w[1]] : null)
/** The same piece whatever way it looks: as much of it, and as high. */
const alike = (a: Geo, b: Geo): boolean => a.v !== undefined && b.v !== undefined && Math.abs(a.v - b.v) <= 1e-4 * Math.max(a.v, b.v, 1e-3) && !!a.s && !!b.s && Math.abs(a.s[1] - b.s[1]) <= 0.001
/** Its box is one that the box of before can have once it is turned: a piece with another plan and the same volume does not hide. */
function boxed(a: Geo, b: Geo, deg: number): boolean {
  const t = (deg * Math.PI) / 180, c = Math.abs(Math.cos(t)), s = Math.abs(Math.sin(t)), [x, , z] = a.s!, [u, , w] = b.s!
  return u <= x * c + z * s + 0.005 && w <= x * s + z * c + 0.005
}

/** The sides it had before the turn, when it went with the axes of the building, as nearly all of them do. Turned by half a right angle all of them look the same: then nobody knows. */
function sidesBefore(s: Point, deg: number): Point | null {
  const t = (deg * Math.PI) / 180, c = Math.abs(Math.cos(t)), n = Math.abs(Math.sin(t)), by = c * c - n * n; if (Math.abs(by) < 0.05) return null
  const x = (s[0] * c - s[2] * n) / by, z = (s[2] * c - s[0] * n) / by; return x > 0.001 && z > 0.001 ? [x, s[1], z] : null
}

/**
 * The version of now without the turn, to be compared piece by piece. The ones that
 * only turned are as they were; one that moved besides is where it would be; and of
 * one of another size its volume and its height are compared, that its box says nothing.
 */
export function straight(was: ModelSnapshot, is: ModelSnapshot, same: ReadonlyMap<string, string> = new Map()): { is: ModelSnapshot; turn: Turn | null } {
  const old = new Map<string, SnapElement | null>()
  for (const e of was.elements) if (e.globalId) { const g = same.get(e.globalId) ?? e.globalId; old.set(g, old.has(g) ? null : e) }
  const turn = turnOf(is.elements.flatMap((e) => { const a = middle((e.globalId ? old.get(e.globalId) : null)?.geo), b = middle(e.geo); return a && b ? [[a, b] as const] : [] }))
  if (!turn) return { is, turn }
  const deg = turn.p.turnDeg, t = (-deg * Math.PI) / 180, cos = Math.cos(t), sin = Math.sin(t), point = (v: Point): [number, number, number] => { const [x, y, z] = before(turn, [v[0], -v[2], v[1]]); return [x, z, -y] }
  const way = ([x, y, z]: Point): [number, number, number] => [x * cos + z * sin, y, -x * sin + z * cos]
  const elements = is.elements.map((e): SnapElement => {
    const g = e.geo, a = (e.globalId ? old.get(e.globalId) : null)?.geo, now = middle(g); if (!g) return e
    const c = point(g.c), x = g.x && { x: way(g.x) }, at = now && before(turn, now)
    if (a && at && alike(a, g) && boxed(a, g, deg)) {
      const from = middle(a)!, by = [at[0] - from[0], at[2] - from[2], from[1] - at[1]]
      if (Math.hypot(...by) <= WITH_IT) return { ...e, geo: a }
      // Turned around itself too: that is not told by where its middle is.
      return { ...e, geo: { ...a, h: g.h, c: a.c.map((v, k) => v + by[k]) as [number, number, number], m: a.m!.map((v, k) => v + by[k]) as [number, number, number], ...x } }
    }
    const { m: _m, s, w: _w, ...rest } = g
    // Another volume: how high it is now is known, and of its sides on the plan nothing is said.
    if (a?.s && s && a.v !== undefined && g.v !== undefined && !alike(a, { ...g, s: a.s })) return { ...e, geo: { ...rest, c, ...x, s: [a.s[0], s[1], a.s[2]] } }
    if (!at || !s || !g.m || a) return { ...e, geo: { ...rest, c, ...x } }
    // One that is not in the other version is looked for there by its box.
    const q = sidesBefore(s, deg) ?? s, mid = point([g.m[0] + s[0] / 2, g.m[1] + s[1] / 2, g.m[2] + s[2] / 2]), m = mid.map((v, k) => v - q[k] / 2) as [number, number, number]
    return { ...e, geo: { ...rest, c, ...x, s: [...q], m, w: [at[0] - m[0], at[2] - m[1], -at[1] - m[2]] } }
  })
  return { is: { ...is, elements }, turn }
}
