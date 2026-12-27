// ─── car-model ────────────────────────────────────────────────────────────────
// A railway car, built from the measures of its kind (car-types): a skin with
// thickness, doors set back in their pockets with a sill and a lintel, glass
// behind its frames, a front with a cab behind it, bogies with turned wheels
// that stand on the rails, equipment under the floor and on the roof, and the
// saloon with its seats, poles, straps, lamps and people.
//
// Three grades: 2 for a car one stands beside, 1 for the next street, 0 for the
// air. No drawing or photograph of a real series was traced and no mark of an
// operator is on it.
//
// Metres: x along the car, y left, z up from the top of the rails. The front of
// a cab car looks along +x.

import * as THREE from 'three'
import { geometryOf, norm, Solid, type SolidArrays, type Stuff, type Tone, type V3 } from './solid'
import type { CarSpec } from './car-types'

export type Grade = 0 | 1 | 2
/** The wire as the map draws it, over the top of the rails. */
export const WIRE_M = 5.27

const DARK: Tone = [0.028, 0.029, 0.032], RUBBER: Tone = [0.02, 0.02, 0.022], UNDER: Tone = [0.07, 0.072, 0.077], IRON: Tone = [0.115, 0.108, 0.1], RUST: Tone = [0.2, 0.135, 0.09]
const TREAD: Tone = [0.5, 0.5, 0.5], ROOF: Tone = [0.29, 0.3, 0.31], UNIT: Tone = [0.42, 0.43, 0.44], INNER: Tone = [0.56, 0.56, 0.54], FLOOR: Tone = [0.25, 0.25, 0.26], POLE: Tone = [0.62, 0.63, 0.64], WHITE: Tone = [1, 1, 1], CERAMIC: Tone = [0.36, 0.2, 0.13]
const LINE: Stuff = { line: 1 }, IN: Stuff = { inside: 1 }, METAL: Stuff = { metal: 1 }

const clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v))
const smooth = (v: number): number => { const t = clamp(v); return t * t * (3 - 2 * t) }
const shade = (t: Tone, k: number): Tone => [t[0] * k, t[1] * k, t[2] * k]
const sorted = (v: number[]): number[] => [...v].sort((a, b) => a - b).filter((x, i, l) => i === 0 || x - l[i - 1] > 1e-4)

interface Shape {
  spec: CarSpec
  /** Half the length of the body. */
  end: number
  sill: number
  cant: number
  winLo: number
  winHi: number
  /** Half the width of the outside at a height. */
  side(z: number): number
  /** Heights the skin is cut at, from the sill to the top of the roof. */
  rows: number[]
  wall: number
}

function shapeOf(spec: CarSpec, grade: Grade, extra: number[] = []): Shape {
  const { floor, roof, half } = spec, fast = spec.front === 'nose'
  const sill = floor - (spec.kind === 'tram' ? 0.52 : 0.3), cant = roof - (fast ? 0.95 : spec.kind === 'tram' ? 0.5 : 0.4)
  const lean = fast ? 0.2 : spec.kind === 'smallMetro' ? 0.17 : 0.06, wide = floor + (fast ? 0.7 : 1.1), top = half - lean, bulge = fast ? 0.86 : 0.62
  const side = (z: number): number => {
    if (z <= cant) return half - 0.07 * clamp((floor + 0.2 - z) / 0.5) ** 2 - (z > wide ? lean * ((z - wide) / (cant - wide)) ** 2 : 0)
    const s = clamp((z - cant) / (roof - cant)) ** (1 / bulge)
    return top * Math.max(0, 1 - s * s) ** (bulge / 2)
  }
  const winLo = floor + (fast ? 0.72 : 0.8), winHi = winLo + (fast ? 0.62 : spec.kind === 'tram' ? 0.98 : 0.92)
  const steps = grade === 2 ? 9 : grade === 1 ? 5 : 3
  // Even turns round the roof, not even heights: it is flat on top.
  const arc = Array.from({ length: steps }, (_, i) => cant + (roof - cant) * Math.sin(((i + 1) / steps) * Math.PI / 2) ** bulge)
  const band = [winLo - 0.3, winLo - 0.13]
  const rows = grade === 0 ? [sill, band[0], winLo, winHi, cant] : [sill, floor - 0.08, floor + 0.2, ...band, winLo, (winLo + winHi) / 2, winHi, floor + spec.doorH, floor + spec.doorH + 0.09, cant]
  return { spec, end: (spec.pitch - spec.gap) / 2, sill, cant, winLo, winHi, side, rows: sorted([...rows, ...extra, ...arc]), wall: 0.11 }
}

type Span = [number, number]

/** The windows of one side, between the doors. */
function windowsOf(s: Shape, from: number, to: number): Span[] {
  const { doors, door, rows } = s.spec, out: Span[] = []
  if (rows) {
    for (let x = -Math.floor(7.6 / 1.04) * 1.04; x <= 8.4; x += 1.04) if (x - 0.33 > from + 0.5 && x + 0.33 < to - 0.4) out.push([x - 0.31, x + 0.31])
    return out
  }
  const stops = [from, ...doors.filter((d) => d - door / 2 > from && d + door / 2 < to).flatMap((d) => [d - door / 2, d + door / 2]), to]
  for (let i = 0; i < stops.length; i += 2) {
    const a = stops[i] + (i === 0 ? 0.42 : 0.4), b = stops[i + 1] - (i + 2 === stops.length ? 0.42 : 0.4), n = b - a > 3.2 ? 2 : b - a > 2 ? 2 : 1
    if (b - a < 0.45) continue
    for (let k = 0; k < n; k++) out.push([a + ((b - a) * k) / n + (k ? 0.045 : 0), a + ((b - a) * (k + 1)) / n - (k < n - 1 ? 0.045 : 0)])
  }
  return out
}

/** Slope of the skin at a height, as a normal of the left side. */
const outward = (s: Shape, z: number): V3 => {
  const e = 0.012, a = s.side(Math.max(s.sill, z - e)), b = s.side(Math.min(s.spec.roof, z + e))
  return z >= s.spec.roof - 1e-4 ? [0, 0, 1] : norm([0, 2 * e, a - b])
}

interface Front { /** Where the skin of the side meets the front, at a height. */ at(z: number): number; /** The front itself: across from −1 to 1. */ x(v: number, z: number): number; rows: number[] }

/** How a blunt front stands: its corners are rounded and it leans back over the lamps. */
function frontOf(spec: CarSpec, end: number): Front {
  const f = spec.floor, { roof } = spec, wedge = spec.front === 'wedge', tram = spec.front === 'tram'
  const R = wedge ? 0.62 : tram ? 0.7 : spec.front === 'door' ? 0.34 : 0.42, p = wedge || tram ? 2.6 : 3.4
  const knee = f + (wedge ? 0.55 : 0.8), back = wedge ? 0.62 : tram ? 0.42 : 0.16
  const rake = (z: number): number => back * Math.max(0, (z - knee) / (roof - knee)) ** 1.25 + 0.3 * clamp((z - (roof - 0.42)) / 0.42) ** 3 + 0.1 * clamp((f - 0.05 - z) / 0.35) ** 2
  return {
    at: (z) => end - R - rake(z),
    x: (v, z) => end - rake(z) - R * (1 - Math.max(0, 1 - Math.abs(v) ** p) ** (1 / p)),
    rows: [f + 0.02, f + 0.1, f + 0.42, f + 0.78, f + 0.86, f + 1.3, f + 1.72, f + 1.8, f + 2.02, roof - 0.42],
  }
}

export interface CarParts { solid: THREE.BufferGeometry; glass: THREE.BufferGeometry }

/** As plain arrays: the finest grade is made off the main thread (workers/train-car.worker). */
export interface CarArrays { solid: SolidArrays; glass: SolidArrays }

export function buildCar(spec: CarSpec, cab: boolean, grade: Grade): CarParts {
  return carParts(carArrays(spec, cab, grade))
}
export const carParts = (a: CarArrays): CarParts => ({ solid: geometryOf(a.solid), glass: geometryOf(a.glass) })

export function carArrays(spec: CarSpec, cab: boolean, grade: Grade): CarArrays {
  const end = (spec.pitch - spec.gap) / 2, front = cab && spec.front !== 'nose' ? frontOf(spec, end) : null, nose = cab && spec.front === 'nose'
  const s = shapeOf(spec, grade, front && grade > 0 ? front.rows : []), o = new Solid(), g = new Solid()
  const saloon = cab ? end - spec.cab : end
  /** The skin ends here, the front goes on. */
  const last = (z: number): number => (front ? front.at(z) : nose ? saloon : end)
  skin(o, g, s, grade, saloon, last, cab)
  if (nose) noseFront(o, s, grade, saloon); else if (front) bluntFront(o, g, s, grade, front, saloon)
  backEnd(o, s, grade, -1); if (!cab) backEnd(o, s, grade, 1)
  if (grade > 0) under(o, s, grade, cab ? end - (nose ? 9.8 : 0.6) : end, cab)
  else { o.paint(UNDER); o.box(-end + 0.6, end - (nose ? 6 : 0.6), -s.spec.half * 0.78, s.spec.half * 0.78, 0.34, s.sill + 0.02) }
  roofOf(o, s, grade, cab, saloon)
  if (grade === 2) saloonOf(o, s, saloon, cab)
  return { solid: o.arrays(), glass: g.arrays() }
}

/** A pane that shows the painted inside, or, near, only glass. */
function pane(g: Solid, s: Shape, x0: number, x1: number, z0: number, z1: number, inset: number, line = 0): void {
  const zs = [z0, (z0 + z1) / 2, z1], u = (x: number): number => (x + s.end) / (2 * s.end), v = (z: number): number => clamp((z - s.winLo + 0.02) / (s.winHi - s.winLo + 0.04))
  g.paint([0.5, 0.5, 0.5], { line })
  for (let i = 1; i < 3; i++) {
    const a = zs[i - 1], b = zs[i], ya = s.side(a) - inset, yb = s.side(b) - inset
    g.quad([x1, ya, a], [x0, ya, a], [x0, yb, b], [x1, yb, b], [outward(s, a), outward(s, a), outward(s, b), outward(s, b)], [[u(x1), v(a)], [u(x0), v(a)], [u(x0), v(b)], [u(x1), v(b)]])
  }
}

function skin(o: Solid, g: Solid, s: Shape, grade: Grade, saloon: number, last: (z: number) => number, cab: boolean): void {
  const { spec, rows, winLo, winHi, side } = s, { floor, body, roof } = spec, x0 = -s.end
  const doors = spec.doors.filter((d) => d + spec.door / 2 < saloon - 0.1).map((d): Span => [d - spec.door / 2, d + spec.door / 2])
  const windows = windowsOf(s, x0, saloon), top = floor + spec.doorH, line = [winLo - 0.3, winLo - 0.13]
  // The driver's own door and window behind a blunt front.
  const crew: Span | null = cab && spec.front !== 'nose' && spec.kind !== 'tram' ? [saloon + 0.3, saloon + 0.9] : null
  const tone = (z: number): void => {
    if (z > (spec.rows ? roof - 0.2 : s.cant - 1e-4)) o.paint(shade(ROOF, 1 - 0.12 * ((z - s.cant) / (roof - s.cant))), { metal: 0.2 })
    else if (z > line[0] && z < line[1] && !spec.rows) o.paint(WHITE, LINE)
    else if (spec.rows && z > winLo - 0.35 && z < winLo - 0.1) o.paint(WHITE, LINE)
    else o.paint(shade(body, spec.rows ? 1 : z < floor - 0.08 ? 0.62 : z < floor + 0.2 ? 0.9 : 1), { metal: spec.metal })
  }
  if (grade === 0) {
    o.bothSides(() => {
      for (let i = 1; i < rows.length; i++) {
        const a = rows[i - 1], b = rows[i], glass = Math.abs(a - winLo) < 1e-3
        tone((a + b) / 2)
        if (glass) { pane(g, s, x0 + 0.4, saloon - 0.2, a, b, 0); o.paint(shade(body, 0.9), { metal: spec.metal }); strip(o, s, x0, () => x0 + 0.4, a, b); strip(o, s, saloon - 0.2, last, a, b); continue }
        strip(o, s, x0, last, a, b)
      }
      o.paint(WHITE, LINE)
      if (!spec.rows) for (const [a, b] of doors) { o.shift(0, 0.012, 0, () => strip(o, s, a, () => b, floor, winLo)) }
    })
    return
  }
  o.bothSides((hand) => {
    const holes: Array<[number, number, number, number]> = [...doors.map((d): [number, number, number, number] => [d[0], d[1], floor - 0.08, top]), ...windows.map((w): [number, number, number, number] => [w[0], w[1], winLo, winHi])]
    if (crew) holes.push([crew[0], crew[1], floor - 0.08, top])
    const cuts = sorted([x0, ...holes.flatMap((h) => [h[0], h[1]])])
    for (let i = 1; i < rows.length; i++) {
      const a = rows[i - 1], b = rows[i], m = (a + b) / 2
      tone(m)
      const open = (x: number): boolean => holes.some((h) => x > h[0] && x < h[1] && m > h[2] && m < h[3])
      let from = x0
      for (let k = 1; k <= cuts.length; k++) {
        const stop = k < cuts.length ? cuts[k] : null, mid = stop === null ? cuts[k - 1] + 0.01 : (cuts[k - 1] + stop) / 2
        if (stop !== null && open(mid)) { if (cuts[k - 1] > from + 1e-4) strip(o, s, from, () => cuts[k - 1], a, b); from = stop } else if (stop === null) strip(o, s, from, last, a, b)
      }
    }
    for (const [a, b] of windows) windowOf(o, g, s, a, b, winLo, winHi, grade)
    for (const [i, d] of doors.entries()) doorOf(o, g, s, d, top, grade, i, hand)
    if (crew) {
      reveal(o, s, crew[0], crew[1], floor - 0.08, top, 0.035, shade(body, 0.5))
      o.paint(shade(body, 0.92), { metal: spec.metal }); leaf(o, g, s, crew[0] + 0.01, crew[1] - 0.01, floor - 0.06, top - 0.01, 0.035, 0.1, winLo + 0.05, winHi, grade, { t: shade(body, 0.92), what: { metal: spec.metal } })
      o.paint(POLE, METAL)
      if (grade === 2) for (const x of [crew[0] - 0.06, crew[1] + 0.06]) { const y = side(floor + 0.6) + 0.022; o.pipe([[x, y - 0.05, floor + 0.35], [x, y, floor + 0.38], [x, y, floor + 1.15], [x, y - 0.05, floor + 1.18]], 0.012, 6) }
    }
    // The gutter over the doors and the edge of the floor plate, that throw a thin shadow each.
    const c = s.cant - 0.02, y = side(c)
    o.paint(shade(body, 0.75), { metal: spec.metal }); if (!spec.rows) o.box(x0 + 0.02, last(c) - 0.02, y - 0.02, y + 0.022, c - 0.016, c + 0.012)
    if (!spec.rows && grade === 2) { const z = floor + 0.2, w = side(z); o.box(x0 + 0.02, doors[0][0] - 0.02, w - 0.01, w + 0.008, z - 0.012, z + 0.012); for (let i = 1; i <= doors.length; i++) o.box(doors[i - 1][1] + 0.02, i < doors.length ? doors[i][0] - 0.02 : (crew ? crew[0] - 0.02 : saloon), w - 0.01, w + 0.008, z - 0.012, z + 0.012) }
  })
}

function strip(o: Solid, s: Shape, from: number, to: (z: number) => number, a: number, b: number): void {
  const ya = s.side(a), yb = s.side(b), na = outward(s, a), nb = outward(s, b)
  o.quad([to(a), ya, a], [from, ya, a], [from, yb, b], [to(b), yb, b], [na, na, nb, nb])
}

/** The edge of an opening in the skin, `depth` thick. */
function reveal(o: Solid, s: Shape, x0: number, x1: number, z0: number, z1: number, depth: number, tone: Tone, what: Stuff = {}): void {
  o.paint(tone, what)
  const zs = sorted([z0, ...s.rows.filter((z) => z > z0 && z < z1), z1])
  for (let i = 1; i < zs.length; i++) {
    const a = zs[i - 1], b = zs[i], ya = s.side(a), yb = s.side(b)
    o.quad([x0, ya, a], [x0, ya - depth, a], [x0, yb - depth, b], [x0, yb, b], [1, 0, 0]); o.quad([x1, ya - depth, a], [x1, ya, a], [x1, yb, b], [x1, yb - depth, b], [-1, 0, 0])
  }
  const ya = s.side(z0), yb = s.side(z1)
  o.quad([x0, ya - depth, z0], [x0, ya, z0], [x1, ya, z0], [x1, ya - depth, z0], [0, 0, 1]); o.quad([x0, yb, z1], [x0, yb - depth, z1], [x1, yb - depth, z1], [x1, yb, z1], [0, 0, -1])
}

/** Round the corners of an opening and run a rubber frame inside it. `skinTone` is painted where the corner was. */
function framed(o: Solid, s: Shape, x0: number, x1: number, z0: number, z1: number, inset: number, radius: number, thick: number, skinTone: Tone, what: Stuff): void {
  const n = 4, at = (x: number, z: number, up: number): V3 => [x, s.side(z) - inset + up, z]
  const path = (d: number): Array<[number, number]> => {
    const r = radius - d * 0.6, out: Array<[number, number]> = []
    // Anticlockwise seen from outside the left side: x falls to the right.
    for (const [cx, cz, from] of [[x0 + d + r, z0 + d + r, -90], [x0 + d + r, z1 - d - r, 0], [x1 - d - r, z1 - d - r, 90], [x1 - d - r, z0 + d + r, 180]] as const) for (let k = 0; k <= n; k++) { const a = ((from + (90 * k) / n) * Math.PI) / 180; out.push([cx - Math.cos(a) * r, cz + Math.sin(a) * r]) }
    return out
  }
  const a = path(0), b = path(thick), up = outward(s, (z0 + z1) / 2)
  o.paint(skinTone, what)
  for (const [c, q] of [[[x0, z0], 0], [[x0, z1], 1], [[x1, z1], 2], [[x1, z0], 3]] as Array<[[number, number], number]>) for (let k = 0; k < n; k++) { const i = q * (n + 1) + k; o.tri(at(c[0], c[1], 0), at(a[i + 1][0], a[i + 1][1], 0), at(a[i][0], a[i][1], 0), up, up, up) }
  o.paint(RUBBER)
  for (let i = 0; i < a.length; i++) { const k = (i + 1) % a.length; o.quad(at(a[k][0], a[k][1], 0.004), at(b[k][0], b[k][1], -0.006), at(b[i][0], b[i][1], -0.006), at(a[i][0], a[i][1], 0.004), up) }
}

function windowOf(o: Solid, g: Solid, s: Shape, x0: number, x1: number, z0: number, z1: number, grade: Grade): void {
  reveal(o, s, x0, x1, z0, z1, 0.05, RUBBER)
  if (grade === 2) {
    framed(o, s, x0, x1, z0, z1, 0, s.spec.rows ? 0.13 : 0.085, 0.026, s.spec.body, { metal: s.spec.metal })
    if (!s.spec.rows && x1 - x0 > 0.9) { const z = z1 - 0.27, y = s.side(z) - 0.035; o.paint(RUBBER); o.box(x0 + 0.02, x1 - 0.02, y - 0.012, y + 0.012, z - 0.012, z + 0.012) }
  }
  pane(g, s, x0, x1, z0, z1, 0.04)
}

/** One door leaf with its window: a plate with thickness, not a picture of one. */
function leaf(o: Solid, g: Solid, s: Shape, x0: number, x1: number, z0: number, z1: number, inset: number, back: number, w0: number, w1: number, grade: Grade, tone: { t: Tone; what: Stuff }): void {
  const a = x0 + 0.1, b = x1 - 0.1, face = (d: number, out: boolean): void => {
    const q = (p0: number, p1: number, lo: number, hi: number): void => {
      const zs = sorted([lo, ...s.rows.filter((z) => z > lo && z < hi), hi])
      for (let i = 1; i < zs.length; i++) {
        const l = zs[i - 1], h = zs[i], yl = s.side(l) - d, yh = s.side(h) - d
        if (out) o.quad([p1, yl, l], [p0, yl, l], [p0, yh, h], [p1, yh, h], outward(s, (l + h) / 2)); else o.quad([p0, yl, l], [p1, yl, l], [p1, yh, h], [p0, yh, h], [0, -1, 0])
      }
    }
    q(x0, x1, z0, w0); q(x0, x1, w1, z1); q(x0, a, w0, w1); q(b, x1, w0, w1)
  }
  face(inset, true)
  if (grade === 2) { o.paint(INNER, IN); face(back, false); reveal(o, { ...s, side: (z) => s.side(z) - inset }, a, b, w0, w1, 0.03, RUBBER); framed(o, s, a, b, w0, w1, inset - 0.001, 0.07, 0.02, tone.t, tone.what) }
  pane(g, s, a, b, w0, w1, inset + 0.018)
}

function doorOf(o: Solid, g: Solid, s: Shape, [a, b]: Span, top: number, grade: Grade, _i: number, _hand: number): void {
  const { floor, body, metal } = s.spec, mid = (a + b) / 2, two = b - a > 1, set = 0.062, painted = s.spec.kind === 'commuter'
  reveal(o, s, a, b, floor - 0.08, top, set + 0.05, shade(body, 0.5), { metal: metal * 0.6 })
  const tone: { t: Tone; what: Stuff } = painted ? { t: [0.8, 0.8, 0.8], what: LINE } : { t: shade(body, 0.93), what: { metal } }, put = (): void => { o.paint(tone.t, tone.what) }
  const hi = s.winHi - 0.02, lo = s.winLo + (s.spec.kind === 'tram' ? -0.45 : 0.02)
  if (two) {
    put(); leaf(o, g, s, a, mid - 0.006, floor - 0.01, top, set, 0.1, lo, hi, grade, tone)
    put(); leaf(o, g, s, mid + 0.006, b, floor - 0.01, top, set, 0.1, lo, hi, grade, tone)
    // The rubber edges where the leaves meet.
    const z0 = floor, z1 = top, y0 = s.side(z0) - set, y1 = s.side(z1) - set
    o.paint(RUBBER); o.quad([mid + 0.018, y0 + 0.004, z0], [mid - 0.018, y0 + 0.004, z0], [mid - 0.018, y1 + 0.004, z1], [mid + 0.018, y1 + 0.004, z1])
  } else { put(); leaf(o, g, s, a, b, floor - 0.01, top, set, 0.1, lo, hi, grade, tone) }
  // Sill: a bright worn plate the width of the wall, a little proud of it.
  const y = s.side(floor)
  o.paint([0.46, 0.45, 0.43], { metal: 0.7, inside: 0.32 }); o.box(a - 0.02, b + 0.02, y - 0.12, y + 0.028, floor - 0.075, floor - 0.012, grade === 2 ? 0.006 : 0)
  if (grade < 2) return
  o.paint(DARK); for (let k = 1; k <= 3; k++) o.box(a, b, y - 0.1 + k * 0.026, y - 0.092 + k * 0.026, floor - 0.0125, floor - 0.0115)
  // Lintel, and the small lamp that says a door is open: unlit.
  const yt = s.side(top + 0.05)
  o.paint(shade(body, 0.8), { metal }); o.box(a - 0.03, b + 0.03, yt - 0.02, yt + 0.02, top + 0.012, top + 0.036)
  o.paint([0.3, 0.06, 0.04]); if (!s.spec.rows) o.box(b + 0.12, b + 0.18, yt - 0.02, yt + 0.024, top + 0.06, top + 0.12, 0.01)
}

/** The section of the body as an outline, closed under the floor. */
const outline = (s: Shape, x: (z: number) => number): V3[] => [...s.rows.map((z): V3 => [x(z), s.side(z), z]), ...[...s.rows].reverse().slice(1).map((z): V3 => [x(z), -s.side(z), z])]

/** A plate over the section, with an opening. */
function plateX(o: Solid, pts: ReadonlyArray<V3>, hole: ReadonlyArray<readonly [number, number]> | null, dir: 1 | -1, x?: number): void {
  const c = pts.map((p) => new THREE.Vector2(p[1], p[2])), h = hole ? [hole.map(([y, z]) => new THREE.Vector2(y, z))] : []
  const all = [...pts, ...(hole ?? []).map(([y, z]): V3 => [x ?? pts[0][0], y, z])], n: V3 = [dir, 0, 0]
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(c, h)) {
    const a = all[i], b = all[j], d = all[k], up = (b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1])
    if (up * dir > 0) o.tri(a, b, d, n, n, n); else o.tri(a, d, b, n, n, n)
  }
}

/** The end against the next car: the wall, the bellows, the hoses and the bar that pulls. */
function backEnd(o: Solid, s: Shape, grade: Grade, dir: 1 | -1): void {
  const { floor, body, gap, metal } = s.spec, x = dir * s.end, w = s.spec.kind === 'tram' ? 0 : 0.42, z1 = floor + 1.92
  o.paint(shade(body, 0.55), { metal: metal * 0.5 })
  const door: Array<[number, number]> = [[-w, floor], [w, floor], [w, z1], [-w, z1]]
  plateX(o, outline(s, () => x), grade === 2 && w ? door : null, dir, x)
  if (grade === 0 || !w) { if (w) { o.paint(RUBBER); o.box(Math.min(x, x + dir * gap / 2), Math.max(x, x + dir * gap / 2), -0.7, 0.7, floor - 0.1, z1 + 0.1) } return }
  const n = grade === 2 ? 4 : 1, W = 0.68, Z = z1 + 0.14, step = gap / 2 / n
  for (let i = 0; i < n; i++) {
    const a = x + dir * step * i, b = x + dir * step * (i + (n > 1 ? 0.72 : 1)), lo = Math.min(a, b), hi = Math.max(a, b), k = 1 + (i % 2) * 0.35
    o.paint(shade(RUBBER, 1.6 * k))
    o.box(lo, hi, W - 0.1, W, floor - 0.06, Z); o.box(lo, hi, -W, -W + 0.1, floor - 0.06, Z); o.box(lo, hi, -W + 0.1, W - 0.1, Z - 0.1, Z); o.box(lo, hi, -W + 0.1, W - 0.1, floor - 0.06, floor - 0.01)
  }
  // The folds between the ribs.
  if (n > 1) { const lo = Math.min(x, x + dir * gap / 2), hi = Math.max(x, x + dir * gap / 2), v = W - 0.045; o.paint(RUBBER); o.box(lo, hi, v - 0.02, v, floor, Z - 0.05); o.box(lo, hi, -v, -v + 0.02, floor, Z - 0.05); o.box(lo, hi, -v, v, Z - 0.07, Z - 0.045) }
  o.paint(IRON); o.box(Math.min(x - dir * 0.6, x + dir * gap / 2), Math.max(x - dir * 0.6, x + dir * gap / 2), -0.1, 0.1, 0.78, 0.98, 0.02)
  if (grade === 2) {
    for (const y of [0.32, 0.44, -0.36, -0.5]) { o.paint(DARK); o.pipe([[x - dir * 0.1, y, s.sill + 0.02], [x + dir * 0.08, y, s.sill - 0.06], [x + dir * gap / 2, y * 1.04, s.sill - 0.2]], 0.022, 6) }
    // Dampers between the bodies, and the frame of the end.
    o.paint(IRON); o.bar([x, 1.0, floor + 0.1], [x + dir * gap / 2, 1.0, floor + 0.1], 0.035, 8); o.bar([x, -1.0, floor + 0.1], [x + dir * gap / 2, -1.0, floor + 0.1], 0.035, 8)
    o.paint(POLE, METAL); for (let i = 0; i < 6; i++) { const z = floor + 0.35 + i * 0.36, y = 0.98; o.box(Math.min(x, x + dir * 0.045), Math.max(x, x + dir * 0.045), y - 0.15, y + 0.15, z, z + 0.022) }
  }
}

function bluntFront(o: Solid, g: Solid, s: Shape, grade: Grade, f: Front, saloon: number): void {
  const { spec, rows } = s, { floor, body } = spec, kind = spec.front, near = grade === 2
  const wide = kind === 'mask' ? 0.8 : kind === 'wedge' ? 0.84 : kind === 'tram' ? 0.86 : 0.8, zg0 = floor + (kind === 'tram' ? 0.42 : 0.78), zg1 = floor + (kind === 'mask' ? 1.72 : 1.8)
  const cols = grade === 0 ? [-1, -0.8, 0.8, 1] : sorted([-1, -0.985, -0.95, -0.9, ...(kind === 'door' ? [-0.34, -0.29, 0.29, 0.34] : [-0.06, 0.06]), ...[-0.6, -0.3, 0.3, 0.6].filter(() => kind !== 'door'), -wide, wide, 0.9, 0.95, 0.985, 1])
  const at = (v: number, z: number): V3 => [f.x(v, z), v * s.side(z), z]
  const n = (v: number, z: number): V3 => {
    const e = 0.01, z0 = Math.max(s.sill, z - e), z1 = Math.min(spec.roof - 0.004, z + e), v0 = Math.max(-1, v - e), v1 = Math.min(1, v + e)
    if (z >= spec.roof - 1e-3) return norm([0.6, 0, 1])
    const a = at(v0, z), b = at(v1, z), c = at(v, z0), d = at(v, z1), p = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], q = [d[0] - c[0], d[1] - c[1], d[2] - c[2]]
    return norm([p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]])
  }
  const glassAt = (v: number, z: number): boolean => Math.abs(v) < wide && z > zg0 && z < zg1 && !(kind === 'door' && Math.abs(v) > 0.29 && Math.abs(v) < 0.34)
  const zs = rows
  for (let i = 1; i < zs.length; i++) for (let k = 1; k < cols.length; k++) {
    const a = zs[i - 1], b = zs[i], u = cols[k - 1], v = cols[k], m = (a + b) / 2, c = (u + v) / 2
    const see = glassAt(c, m)
    if (see) {
      const inset = 0.035, p = (q: V3): V3 => [q[0] - inset, q[1], q[2]]
      g.paint([0.4, 0.4, 0.4], { inside: 1 }); g.quad(p(at(u, a)), p(at(v, a)), p(at(v, b)), p(at(u, b)), [n(u, a), n(v, a), n(v, b), n(u, b)])
      // The edge of the opening, towards the skin that is left.
      o.paint(RUBBER)
      const edge = (P: V3, Q: V3, d: V3): void => { const F = norm(d); o.quad(P, Q, p(Q), p(P), F); o.quad(Q, P, p(P), p(Q), F) }
      if (!glassAt(u - 0.01, m)) edge(at(u, a), at(u, b), [0, 1, 0]); if (!glassAt(v + 0.01, m)) edge(at(v, a), at(v, b), [0, -1, 0])
      if (!glassAt(c, a - 0.01)) edge(at(u, a), at(v, a), [0, 0, 1]); if (!glassAt(c, b + 0.01)) edge(at(u, b), at(v, b), [0, 0, -1])
      continue
    }
    const mask = Math.abs(c) < (kind === 'door' ? 0.97 : 0.955) && m > (kind === 'mask' ? floor + 0.42 : kind === 'wedge' ? floor + 0.42 : zg0 - 0.05) && m < spec.roof - 0.42
    if (m > spec.roof - 0.42) o.paint(kind === 'door' ? body : shade(ROOF, 1.05), { metal: 0.2 })
    else if (mask) o.paint(kind === 'door' ? shade(body, 0.96) : DARK)
    else if (kind === 'mask' ? m > floor + 0.1 : kind === 'tram' ? m < zg0 : m > floor + 0.1 && m < floor + 0.42) o.paint(WHITE, LINE)
    else o.paint(shade(body, m < floor + 0.02 ? 0.62 : 0.98), { metal: spec.metal * 0.5 })
    o.quad(at(u, a), at(v, a), at(v, b), at(u, b), [n(u, a), n(v, a), n(v, b), n(u, b)])
  }
  lampsOf(o, s, f, grade)
  if (grade === 0) return
  // Skirt and the plate that keeps things off the rails.
  const z0 = 0.2, z1 = s.sill + 0.02, seg = near ? 12 : 6
  for (let i = 0; i < seg; i++) {
    const u = -0.95 + (1.9 * i) / seg, v = -0.95 + (1.9 * (i + 1)) / seg, X = (t: number, low: boolean): number => f.x(t, s.sill) - 0.05 - (low ? 0.16 : 0), Y = (t: number, low: boolean): number => t * s.side(s.sill) * (low ? 0.86 : 0.98)
    const p: V3[] = [[X(u, true), Y(u, true), z0], [X(v, true), Y(v, true), z0], [X(v, false), Y(v, false), z1], [X(u, false), Y(u, false), z1]]
    o.paint(shade(UNDER, 1.5)); if (Math.abs((u + v) / 2) > 0.24) o.quad(p[0], p[1], p[2], p[3])
    else { const cut = (q: V3): V3 => [q[0], q[1], 0.5]; o.quad(p[0], p[1], cut(p[1]), cut(p[0])) }
    o.paint(shade(UNDER, 0.7)); o.quad(p[1], p[0], p[3], p[2])
    if (near) o.box(Math.min(p[0][0], p[1][0]) - 0.03, Math.max(p[0][0], p[1][0]) + 0.006, Math.min(p[0][1], p[1][1]), Math.max(p[0][1], p[1][1]), z0 - 0.02, z0 + 0.03)
  }
  if (kind !== 'tram') coupler(o, f.x(0, s.sill), near)
  if (!near) return
  // Wipers, resting.
  o.paint(RUBBER)
  const swept = kind === 'door' ? [[-0.72, -0.44], [0.72, 0.44]] : kind === 'mask' ? [[-0.2, -0.62], [0.2, 0.62]] : [[-0.08, -0.6], [0.08, 0.6]]
  for (const [a, b] of swept) { const p = at(a, zg0 + 0.03), q = at(b, zg0 + 0.12), r = at((a + b * 2) / 3, zg0 + 0.62); o.bar([p[0] + 0.02, p[1], p[2] - 0.05], [p[0] + 0.03, p[1], p[2]], 0.018, 8); o.bar([p[0] + 0.03, p[1], p[2]], [(q[0] + r[0]) / 2 + 0.02, (q[1] + r[1]) / 2, (q[2] + r[2]) / 2], 0.009, 5); o.bar([q[0] + 0.012, q[1], q[2]], [r[0] + 0.012, r[1], r[2]], 0.011, 5) }
  // The sign over the glass: what it would say is not known, so it is dark.
  { const z = kind === 'mask' ? floor + 1.87 : floor + 1.9, a = at(-0.4, z), b = at(0.4, z), x = Math.max(a[0], b[0], at(0, z)[0]); o.paint([0.012, 0.012, 0.014]); o.box(x - 0.1, x + 0.012, a[1], b[1], z - 0.1, z + 0.08, 0.01) }
  if (kind === 'door') {
    // The way out at the front: a door with its frame, a handle and steps.
    const x = at(0, floor + 0.4)[0], w = 0.33 * s.side(floor + 0.5)
    o.paint(shade(body, 0.6)); for (const y of [-w, w]) o.box(x - 0.05, x + 0.025, y - 0.022, y + 0.022, floor + 0.02, floor + 1.84, 0.006)
    o.paint(POLE, METAL); o.bar([x + 0.04, w - 0.12, floor + 0.62], [x + 0.04, w - 0.12, floor + 0.76], 0.012, 6)
    for (const y of [-0.62, 0.62]) { const h = at(y, floor + 0.3); o.pipe([[h[0], h[1], floor + 0.2], [h[0] + 0.06, h[1], floor + 0.22], [h[0] + 0.06, h[1], floor + 0.62], [h[0] - 0.01, h[1], floor + 0.66]], 0.014, 6) }
  }
  // Behind the glass: a desk, a seat, the wall of the saloon. The cab is dark when the train runs.
  const dim: Stuff = { inside: 0.18 }, W = spec.half - 0.16, X = f.at(zg0) + 0.16
  o.paint([0.09, 0.095, 0.1], dim); o.box(X - 0.42, X, -W + 0.06, W - 0.06, floor + 0.02, floor + 0.74, 0.03); o.box(X - 0.16, X + 0.02, -0.3, W - 0.2, floor + 0.7, floor + 0.88, 0.03)
  o.paint([0.12, 0.3, 0.33], { inside: 0.4, lamp: 0.05 }); for (const y of [0.05, 0.42]) { const b = X - 0.165; o.quad([b, y + 0.28, floor + 0.73], [b, y, floor + 0.73], [b, y, floor + 0.86], [b, y + 0.28, floor + 0.86], [-1, 0, 0]) }
  o.paint([0.05, 0.05, 0.055], dim); o.box(X - 1.05, X - 0.62, 0.05, 0.52, floor + 0.36, floor + 0.48, 0.03); o.box(X - 1.12, X - 1.02, 0.05, 0.52, floor + 0.5, floor + 1.08, 0.03); o.bar([X - 0.84, 0.28, floor], [X - 0.84, 0.28, floor + 0.38], 0.05, 8)
  o.paint([0.2, 0.205, 0.21], dim); o.box(saloon, saloon + 0.05, -W, W, floor, floor + 0.86); o.box(saloon, saloon + 0.05, -W, W, floor + 1.72, spec.roof - 0.25); for (const [a, b] of [[-W, -W + 0.18], [-0.42, -0.34], [0.34, 0.42], [W - 0.18, W]]) o.box(saloon, saloon + 0.05, a, b, floor + 0.86, floor + 1.72)
  o.paint([0.13, 0.13, 0.135], dim); o.quad([saloon, -W, floor], [f.at(floor) + 0.3, -W, floor], [f.at(floor) + 0.3, W, floor], [saloon, W, floor], [0, 0, 1]); const c = s.cant + 0.02; o.quad([saloon, W, c], [f.at(c) + 0.25, W - 0.1, c], [f.at(c) + 0.25, -W + 0.1, c], [saloon, -W, c], [0, 0, -1])
  o.bothSides(() => { const y = W, x1 = f.at(floor + 1.2); o.quad([saloon, y, floor], [x1, y, floor], [x1, y, zg0], [saloon, y, zg0], [0, -1, 0]) })
}

/** The bar in front that takes hold of another train. */
function coupler(o: Solid, x: number, near: boolean): void {
  const z = 0.88
  o.paint(IRON); o.box(x - 0.6, x + 0.06, -0.075, 0.075, z - 0.075, z + 0.075, 0.015)
  o.paint(shade(IRON, 1.25)); o.box(x + 0.04, x + 0.3, -0.16, 0.13, z - 0.17, z + 0.15, near ? 0.03 : 0)
  if (!near) return
  o.box(x + 0.28, x + 0.4, 0.02, 0.13, z - 0.14, z + 0.13, 0.03); o.box(x + 0.26, x + 0.33, -0.16, -0.05, z - 0.14, z + 0.13, 0.02)
  o.paint(DARK); o.box(x - 0.1, x + 0.2, -0.13, 0.13, z - 0.36, z - 0.2, 0.03)
  for (const y of [-0.34, 0.34]) { o.paint(DARK); o.pipe([[x - 0.12, y, z + 0.02], [x + 0.06, y, z - 0.03], [x + 0.13, y * 0.94, z - 0.2], [x + 0.08, y * 0.86, z - 0.36]], 0.024, 6); o.paint([0.35, 0.1, 0.06]); o.bar([x + 0.02, y, z], [x + 0.08, y, z - 0.03], 0.034, 8) }
}

/** How far ahead of the middle of the car a lamp shines. */
export function lampX(spec: CarSpec): number {
  const end = (spec.pitch - spec.gap) / 2, [[y, z]] = lampPlaces(spec)
  return spec.front === 'nose' ? end - spec.cab * 0.18 : frontOf(spec, end).x(y / spec.half, z)
}

/** Middles of the front lamps, [across, up], for the glare round them too. */
export function lampPlaces(spec: CarSpec): Array<[number, number]> {
  const f = spec.floor
  switch (spec.front) {
    case 'mask': return [[0.93, f + 0.24]]
    case 'door': return [[0.86, f + 0.28]]
    case 'wedge': return [[spec.half * 0.62, f + 0.56]]
    case 'tram': return [[0.72, f + 0.02]]
    case 'nose': return [[0.62, 1.36]]
  }
}

function lampsOf(o: Solid, s: Shape, f: Front, grade: Grade): void {
  const { spec } = s, [[y, z]] = lampPlaces(spec), sides = grade === 2 ? 20 : grade === 1 ? 10 : 6
  o.bothSides(() => {
    const x = f.x(y / s.side(z), z)
    if (spec.front === 'wedge') {
      // A slot that runs round the corner: white inside, red outside.
      for (let i = 0; i < 6; i++) {
        const a = y - 0.2 + i * 0.09, b = a + 0.082, Z = z + 0.012 * i, p = f.x(a / s.side(Z), Z), q = f.x(b / s.side(Z), Z), lit = i < 4
        o.paint(DARK); o.quad([p + 0.012, a - 0.012, Z - 0.05], [q + 0.012, b + 0.012, Z - 0.05], [q + 0.004, b + 0.012, Z + 0.055], [p + 0.004, a - 0.012, Z + 0.055])
        o.paint(lit ? [0.8, 0.8, 0.78] : [0.45, 0.05, 0.04], { lamp: lit ? 0.5 : 0.25 }); o.quad([p + 0.02, a, Z - 0.034], [q + 0.02, b, Z - 0.034], [q + 0.014, b, Z + 0.036], [p + 0.014, a, Z + 0.036])
      }
      return
    }
    const r = spec.front === 'mask' ? 0.085 : 0.105, white = y, red = spec.front === 'door' ? y - 0.27 : y - 0.21
    const lamp = (at: number, k: number, on: boolean): void => {
      const X = f.x(at / s.side(z), z), rr = r * k
      o.paint(shade(DARK, 1.2)); o.bar([X - 0.05, at, z], [X + 0.03, at, z], rr + 0.028, sides, rr + 0.02, false)
      if (grade === 2) for (let i = 0; i < sides; i++) { const a = (i / sides) * Math.PI * 2, b = ((i + 1) / sides) * Math.PI * 2, R = rr + 0.02, p = (q: number, t: number, X1: number): V3 => [X1, at + Math.cos(t) * q, z + Math.sin(t) * q]; o.paint(POLE, METAL); o.quad(p(R, a, X + 0.03), p(R, b, X + 0.03), p(rr, b, X + 0.012), p(rr, a, X + 0.012)) }
      o.paint(on ? [0.8, 0.8, 0.78] : [0.42, 0.045, 0.035], { lamp: on ? 0.5 : 0.25 }); o.bar([X - 0.02, at, z], [X + 0.014, at, z], rr, sides, rr * 0.92, true)
    }
    void x; lamp(white, 1, true); lamp(red, 0.72, false)
  })
}

/** A long front that comes down to the rails, with the cab a third of the way up. */
function noseFront(o: Solid, s: Shape, grade: Grade, from: number): void {
  const { spec } = s, L = s.end - from, n = grade === 2 ? 26 : grade === 1 ? 14 : 7, m = grade === 2 ? 22 : grade === 1 ? 14 : 8, low = 0.32
  // The section of the body, carried on and let down.
  const P = (i: number, j: number): V3 => {
    const t = i / n, a = (j / m) * Math.PI, flatten = 1 - 0.62 * smooth((t - 0.12) / 0.88) - 0.3 * clamp((t - 0.72) / 0.28) ** 2.2
    const w = spec.half * (1 - 0.1 * t - 0.34 * smooth((t - 0.4) / 0.6)) * Math.sqrt(Math.max(0.0, 1 - clamp((t - 0.86) / 0.14) ** 2 * 0.86)), hood = 0.18 * Math.exp(-(((t - 0.36) / 0.13) ** 2))
    const top = low + (spec.roof - low) * flatten + hood, c = Math.cos(a), k = Math.sin(a), e = 0.52 + 0.3 * t
    const y0 = Math.sign(c) * Math.abs(c) ** e * w, z0 = low + (top - low) * Math.abs(k) ** (0.62 + 0.2 * t)
    const b = 1 - smooth(t / 0.16)
    if (b <= 0) return [from + L * t, y0, z0]
    // Where it leaves the straight body it has that body's own section.
    const zz = low + (spec.roof - low) * Math.abs(k) ** 0.62, y1 = Math.sign(c || 1) * (zz < s.sill ? s.side(s.sill) - 0.03 : s.side(Math.min(spec.roof, zz)))
    return [from + L * t, y0 + (y1 - y0) * b, z0 + (zz - z0) * b]
  }
  const N = (i: number, j: number): V3 => { const a = P(Math.max(0, i - 0.5), j), b = P(Math.min(n, i + 0.5), j), c = P(i, Math.max(0, j - 0.5)), d = P(i, Math.min(m, j + 0.5)), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]]; return norm([u[2] * v[1] - u[1] * v[2], u[0] * v[2] - u[2] * v[0], u[1] * v[0] - u[0] * v[1]]) }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    o.paint(spec.body, { metal: spec.metal })
    o.quad(P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), P(i, j), [N(i, j + 1), N(i + 1, j + 1), N(i + 1, j), N(i, j)])
  }
  /** A patch laid on the skin: `at` gives where, `up` how far over it. */
  const patch = (ni: number, nj: number, up: number, at: (u: number, v: number) => readonly [number, number]): void => {
    const q = (u: number, v: number): [V3, V3] => { const [i, j] = at(u / ni, v / nj), a = P(i, j), b = N(i, j); return [[a[0] + b[0] * up, a[1] + b[1] * up, a[2] + b[2] * up], b] }
    for (let u = 0; u < ni; u++) for (let v = 0; v < nj; v++) { const a = q(u, v + 1), b = q(u + 1, v + 1), c = q(u + 1, v), d = q(u, v); o.quad(a[0], b[0], c[0], d[0], [a[1], b[1], c[1], d[1]]) }
  }
  const f = grade === 2 ? 2 : 1
  // The windscreen, narrower towards the nose, with its dark edge.
  const screen = (out: number) => (u: number, v: number): readonly [number, number] => { const t = 0.325 + 0.19 * u + (u - 0.5) * out, half = (0.2 + out * 0.4) * (1 - 0.32 * u) * Math.min(1, 0.72 + 1.6 * Math.min(u, 1 - u)); return [t * n, m * (0.5 + (v - 0.5) * 2 * half)] }
  o.paint(DARK); patch(6 * f, 8 * f, 0.006, screen(0.03)); o.paint([0.03, 0.036, 0.043], { metal: 0.6 }); patch(6 * f, 8 * f, 0.016, screen(0))
  // The band of the side runs out along the shoulder.
  const jAt = (i: number, z: number, left: boolean): number => { let a = 0, b = m / 2; for (let k = 0; k < 18; k++) { const c = (a + b) / 2; if (P(i, c)[2] < z) a = c; else b = c } return left ? a : m - a }
  o.paint(WHITE, LINE)
  for (const left of [true, false]) patch(9 * f, 1, 0.007, (u, v) => { const i = 0.74 * n * u, k = left ? v : 1 - v, z = s.winLo - 0.3 + (0.17 * k + 0.02 * u) * (1 - 0.75 * u * u) - 0.42 * u * u; return [i, jAt(i, z, left)] })
  // The driver's side window.
  o.paint([0.02, 0.022, 0.026], { metal: 0.5 })
  for (const left of [true, false]) patch(2 * f, f, 0.012, (u, v) => { const i = (0.225 + 0.07 * u) * n, k = left ? v : 1 - v, z = s.winLo + 0.16 - 0.03 * u + k * 0.42; return [i, jAt(i, z, left)] })
  // The round tip, closed.
  { const c: V3 = [s.end + 0.1, 0, low + 0.12]; o.paint(spec.body, { metal: spec.metal }); for (let j = 0; j < m; j++) { const a = P(n, j), b = P(n, j + 1); o.tri(b, c, a, N(n, j + 1), [0.55, 0, 0.83], N(n, j)) } }
  // Closed below as well, where it runs over the rails.
  o.paint(shade(spec.body, 0.3)); for (let i = 0; i < n; i++) o.quad(P(i, 0), P(i, m), P(i + 1, m), P(i + 1, 0), [0, 0, -1])
  o.paint(shade(spec.body, 0.42))
  { const a = P(n, 0), b = P(n, m), c: V3 = [s.end + 0.1, 0, low + 0.12]; o.tri(a, b, c, [0.3, 0, -0.95]) }
  if (grade === 0) return
  o.bothSides(() => {
    // Lamps lie in the shoulder, behind a cover: white ahead, red behind.
    for (let k = 0; k < 5; k++) { o.paint(k < 3 ? [0.8, 0.8, 0.78] : [0.45, 0.05, 0.04], { lamp: k < 3 ? 0.5 : 0.25 }); patch(3, 1, 0.012, (u, v) => [n * (0.77 + 0.05 * u), m * (0.2 + k * 0.022 + 0.017 * v)]) }
  })
}

/** Everything under the floor. */
function under(o: Solid, s: Shape, grade: Grade, stop: number, cab: boolean): void {
  const { spec, sill } = s, near = grade === 2, W = s.side(sill), z = sill, b = spec.bogies / 2
  o.paint(shade(UNDER, 0.8)); o.quad([-s.end, W, z], [stop, W, z], [stop, -W, z], [-s.end, -W, z], [0, 0, -1])
  for (const x of [-b, b]) o.shift(cab && spec.front === 'nose' && x > 0 ? x - 1.4 : x, 0, 0, () => bogie(o, spec, z, near))
  const a = -b + spec.axles / 2 + 0.75, e = b - spec.axles / 2 - 0.75 - (cab && spec.front === 'nose' ? 1.4 : 0)
  if (spec.front === 'nose' || spec.kind === 'tram') {
    // Covered down to the rails: plates with their joints and grilles.
    o.bothSides(() => {
      const n = Math.round((e - a) / 1.9), l = (e - a) / n
      for (let i = 0; i < n; i++) {
        o.paint(shade(spec.body, (spec.rows ? 1 : 0.62) - 0.04 * (i % 3)), { metal: spec.metal }); o.box(a + l * i + 0.012, a + l * (i + 1) - 0.012, W - 0.09, W - 0.03, 0.28, z + 0.01, near ? 0.01 : 0)
        if (near && i % 3 === 1) { o.paint(DARK); for (let k = 0; k < 6; k++) o.box(a + l * i + 0.25, a + l * (i + 1) - 0.25, W - 0.034, W - 0.022, 0.42 + k * 0.065, 0.45 + k * 0.065) }
      }
    })
    o.bothSides(() => { o.paint(shade(spec.body, spec.rows ? 0.95 : 0.55), { metal: spec.metal }); for (const [p, q] of [[-s.end + 0.02, a], ...(cab && spec.front === 'nose' ? [] : [[e, cab ? stop : s.end - 0.02]])]) o.box(p, q, W - 0.09, W - 0.03, spec.kind === 'tram' ? 0.24 : 0.72, z + 0.01) })
    o.paint(DARK); o.box(a, e, -W + 0.12, W - 0.12, 0.3, z)
    return
  }
  let seed = 11
  const rnd = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  o.bothSides((hand) => {
    let x = a
    while (x < e - 0.5) {
      const l = Math.min(e - x, 0.75 + rnd() * 1.35), h = z - (0.36 + rnd() * 0.16), y1 = W - 0.1 - rnd() * 0.1, y0 = 0.28, kind = Math.floor(rnd() * 4)
      const tone = shade(kind === 1 ? [0.14, 0.145, 0.15] : UNDER, 0.8 + rnd() * 0.5)
      o.paint(tone)
      if (kind === 3 && near && l > 1) {
        // Air tanks on their straps.
        for (const t of [0.24, 0.62]) { const zt = z - 0.24, yt = y0 + 0.2 + t * (y1 - y0 - 0.2), r = 0.17; o.paint(shade(UNDER, 1.5)); o.bar([x + 0.1, yt, zt], [x + l - 0.1, yt, zt], r, 16, r, true); o.paint(IRON); for (const q of [0.28, l - 0.32]) o.bar([x + q, yt, zt], [x + q + 0.05, yt, zt], r + 0.012, 16, r + 0.012, true) }
      } else {
        o.box(x, x + l - 0.09, y0, y1, h, z - 0.05, near ? 0.018 : 0)
        if (near) {
          // Lid, hinges and a grille on the face one sees.
          o.paint(shade(tone, 1.25)); o.box(x + 0.05, x + l - 0.14, y1 - 0.005, y1 + 0.014, h + 0.05, z - 0.12, 0.006)
          if (kind === 0) { o.paint(DARK); const n = Math.floor((z - h - 0.24) / 0.035); for (let k = 0; k < n; k++) o.box(x + 0.1, x + l * 0.62, y1 + 0.012, y1 + 0.02, h + 0.085 + k * 0.035, h + 0.102 + k * 0.035) }
          o.paint(IRON); for (const q of [0.12, l - 0.28]) o.box(x + q, x + q + 0.05, y1 + 0.01, y1 + 0.028, h + 0.06, h + 0.12)
          if (rnd() < 0.4) { o.paint([0.55, 0.42, 0.06]); o.box(x + l * 0.7, x + l * 0.7 + 0.09, y1 + 0.013, y1 + 0.017, z - 0.24, z - 0.17) }
          o.paint(IRON); for (const q of [0.06, l - 0.17]) o.box(x + q, x + q + 0.04, y1 - 0.12, y1 - 0.08, z - 0.06, z)
        }
      }
      x += l
    }
    if (!near) return
    o.paint([0.12, 0.125, 0.13]); for (const [y, r] of [[0.16, 0.024], [0.22, 0.018]] as const) o.bar([a - 0.3, y, z - 0.09], [e + 0.3, y, z - 0.09], r, 6)
    // The step and the hose of the end, and the cable along the sill.
    o.paint(DARK); o.bar([-s.end + 0.3, W - 0.14, z - 0.035], [stop - 0.4, W - 0.14, z - 0.035], 0.016 + 0.004 * hand, 6)
  })
}

function bogie(o: Solid, spec: CarSpec, body: number, near: boolean): void {
  const r = spec.wheel, w = spec.axles / 2, sides = near ? 24 : 10, y0 = 0.87, y1 = 0.99, zf = r + 0.12, G = spec.gauge / 2
  for (const x of [-w, w]) {
    o.bothSides(() => o.moving(1, 0, 0, () => {
      const y = G + 0.1
      o.paint(RUST); o.turn(x, r, near ? [[0.0, y + 0.03], [0.1, y + 0.03], [0.115, y - 0.01], [r * 0.78, y - 0.035], [r * 0.82, y - 0.002], [r * 0.955, y - 0.002]] : [[0, y], [r * 0.955, y]], sides)
      o.paint(TREAD, METAL); o.turn(x, r, [[r * 0.955, y - 0.002], [r, y - 0.01], [r, y - 0.095]], sides)
      o.paint(RUST); o.turn(x, r, [[r, y - 0.095], [r + 0.028, y - 0.105], [r + 0.028, y - 0.128], [r * 0.8, y - 0.135], [0, y - 0.1]], sides)
    }))
    o.paint(IRON); o.bar([x, -G, r], [x, G, r], 0.08, near ? 14 : 6)
    if (near) { o.paint(shade(IRON, 1.2)); o.bar([x, 0.08, r], [x, 0.24, r], 0.27, 18, 0.27, true); for (const y of [-0.26, 0.4]) { o.paint([0.3, 0.29, 0.28], METAL); o.bar([x, y, r], [x, y + 0.05, r], r * 0.62, 20, r * 0.62, true) } }
  }
  if (near) for (const d of [-1, 1]) { o.paint(shade(UNDER, 1.2)); o.bar([d * (w - 0.52), -0.36, r + 0.03], [d * (w - 0.52), 0.06, r + 0.03], 0.21, 16, 0.21, true) }
  o.paint(shade(UNDER, 1.1)); o.box(-0.24, 0.24, -y0, y0, r - 0.02, zf + 0.14, near ? 0.03 : 0)
  o.bothSides(() => {
    // Side frame: low in the middle, up over the axles.
    const L = w + 0.34
    o.paint(shade(UNDER, 1.35)); o.plate([[-L, zf + 0.04], [-L, zf + 0.15], [-w + 0.34, zf + 0.17], [-w + 0.6, zf + 0.04], [w - 0.6, zf + 0.04], [w - 0.34, zf + 0.17], [L, zf + 0.15], [L, zf + 0.04], [w - 0.3, zf + 0.03], [w - 0.52, r - 0.1], [-w + 0.52, r - 0.1], [-w + 0.3, zf + 0.03]], y0, y1)
    if (!near) { o.paint(UNDER); for (const x of [-w, w]) o.box(x - 0.15, x + 0.15, y0 - 0.02, y1 + 0.05, r - 0.16, r + 0.14); return }
    for (const x of [-w, w]) {
      // Axle box with its cover, a coil spring either side.
      o.paint(shade(UNDER, 1.6)); o.box(x - 0.13, x + 0.13, y0 - 0.02, y1 + 0.03, r - 0.14, r + 0.13, 0.025); o.paint(IRON); o.bar([x, y1 + 0.03, r], [x, y1 + 0.075, r], 0.1, 16, 0.085, true)
      o.paint([0.3, 0.27, 0.05]); o.bar([x, y1 + 0.075, r], [x, y1 + 0.082, r], 0.035, 10, 0.035, true)
      for (const d of [-0.23, 0.23]) { const n = 5, h0 = r - 0.09, h1 = zf + 0.05; o.paint(shade(UNDER, 0.9)); o.box(x + d - 0.09, x + d + 0.09, y0 + 0.0, y1 - 0.0, h0 - 0.04, h0); o.paint(shade(IRON, 1.5)); for (let i = 0; i < n; i++) { const a = h0 + ((h1 - h0) * i) / n, b = h0 + ((h1 - h0) * (i + 0.62)) / n; o.bar([x + d, (y0 + y1) / 2, a], [x + d, (y0 + y1) / 2, b], 0.068, 10, 0.068, true) } }
      // Brake shoe hanger.
      o.paint(IRON); o.box(x - Math.sign(x) * (r + 0.075) - 0.03, x - Math.sign(x) * (r + 0.075) + 0.03, G - 0.02, G + 0.09, r - 0.16, r + 0.2, 0.012)
    }
    // Air spring under the body, its damper and the rod that pulls.
    const ys = y0 - 0.02, z0 = zf + 0.05
    o.paint(shade(UNDER, 1.4)); o.bar([0, ys, z0], [0, ys, z0 + 0.05], 0.3, 20, 0.3, true)
    o.paint(RUBBER); const h = Math.max(0.08, body - z0 - 0.09); o.bar([0, ys, z0 + 0.05], [0, ys, z0 + 0.05 + h / 2], 0.235, 20, 0.28); o.bar([0, ys, z0 + 0.05 + h / 2], [0, ys, body - 0.03], 0.28, 20, 0.235)
    o.paint([0.42, 0.33, 0.05]); o.bar([-0.52, y1 + 0.06, r + 0.02], [-0.3, y1 + 0.06, body - 0.04], 0.03, 8); o.paint(IRON); o.bar([0.3, y1 + 0.05, r + 0.05], [0.95, y1 + 0.05, r + 0.05], 0.035, 8)
    o.paint(DARK); o.pipe([[-L + 0.1, y1 + 0.012, zf + 0.12], [-w + 0.36, y1 + 0.014, zf + 0.13], [-w + 0.62, y1 + 0.014, zf], [w - 0.62, y1 + 0.014, zf]], 0.013, 5)
  })
}

function roofOf(o: Solid, s: Shape, grade: Grade, cab: boolean, saloon: number): void {
  const { spec } = s, top = spec.roof, near = grade === 2, fast = spec.rows, small = spec.kind === 'smallMetro'
  /** Height of the roof beside the middle. */
  const zAt = (y: number): number => { for (let z = top; z > s.cant; z -= 0.004) if (s.side(z) >= y) return z; return s.cant }
  const panto = spec.panto && !cab && spec.kind !== 'tram' || spec.kind === 'tram'
  const units: Span[] = fast ? [] : small ? [[-3.2, -0.9], [0.9, 3.2]] : spec.kind === 'tram' ? [[1.2, 3.4]] : [[-1.75, 1.75]]
  if (grade === 0) { o.paint(UNIT); for (const [a, b] of units) o.box(a, b, -0.95, 0.95, top - 0.12, top + 0.24); if (panto) pantograph(o, spec, grade); return }
  for (const [a, b] of units) {
    const w = Math.min(0.98, spec.half * 0.68), h = small ? 0.16 : 0.3, lo = zAt(w) - 0.02
    o.paint(UNIT); o.box(a, b, -w, w, lo, top + h, near ? 0.05 : 0.02)
    o.paint(shade(UNIT, 0.7)); o.box(a - 0.05, b + 0.05, -w - 0.03, w + 0.03, lo - 0.02, lo + 0.05)
    const n = Math.max(1, Math.round((b - a) / 1.75))
    for (let i = 0; i < n; i++) {
      const cx = a + ((b - a) * (i + 0.5)) / n, r = Math.min(0.42, (b - a) / n / 2 - 0.12), z = top + h
      o.paint(DARK); o.bar([cx, 0, z - 0.03], [cx, 0, z + 0.004], r, near ? 28 : 12, r, true)
      if (near) { o.paint(shade(UNIT, 0.8)); for (const q of [0.98, 0.66, 0.34]) ring(o, cx, z + 0.012, r * q, 0.012, 28); for (let k = 0; k < 6; k++) { const t = (k / 6) * Math.PI; o.bar([cx + Math.cos(t) * r, Math.sin(t) * r, z + 0.012], [cx - Math.cos(t) * r, -Math.sin(t) * r, z + 0.012], 0.007, 4) } }
    }
    if (near) o.bothSides(() => { o.paint(DARK); for (let k = 0; k < 6; k++) { const z = lo + 0.09 + k * 0.045; if (z < top + h - 0.07) for (let i = 0; i < 2; i++) { const l = (b - a) / 2; o.box(a + l * i + 0.12, a + l * (i + 1) - 0.12, w - 0.004, w + 0.004, z, z + 0.022) } } })
  }
  if (!near) { if (panto) pantograph(o, spec, grade); return }
  // Ribs along the roof, ventilators, cable ducts.
  o.bothSides(() => {
    for (const y of fast ? [0.55] : [0.42, 0.72, 1.0]) { if (y > spec.half * 0.75) continue; const z = zAt(y); o.paint(shade(ROOF, 1.15)); o.box(-s.end + 0.05, saloon, y - 0.012, y + 0.012, z - 0.03, z + 0.016) }
    if (fast) return
    const y = spec.half * 0.79, z = zAt(y)
    o.paint(shade(ROOF, 0.85)); o.box(-s.end + 0.3, saloon - 0.2, y - 0.05, y + 0.03, z - 0.05, z + 0.055, 0.012)
    o.paint(shade(ROOF, 0.6)); for (let x = -s.end + 1.1; x < saloon; x += 2.3) o.box(x, x + 0.05, y - 0.056, y + 0.036, z - 0.05, z + 0.062)
  })
  if (!fast) for (const x of [-s.end * 0.86, -s.end * 0.38, s.end * 0.38, ...(cab ? [] : [s.end * 0.8])]) { if (panto && x < -spec.pitch * 0.2 && x > -s.end * 0.82) continue; o.paint(shade(UNIT, 0.85)); o.box(x - 0.32, x + 0.32, -0.24, 0.24, top - 0.06, top + 0.09, 0.04); o.paint(DARK); o.box(x - 0.325, x + 0.325, -0.16, 0.16, top + 0.01, top + 0.04) }
  // Aerial and horn over the cab.
  if (cab && !fast) { const x = saloon - 0.3; o.paint([0.6, 0.6, 0.58]); o.bar([x, 0, top - 0.03], [x, 0, top + 0.16], 0.09, 14, 0.05, true); o.paint(DARK); o.box(x - 0.9, x - 0.6, -0.1, 0.1, top - 0.03, top + 0.12, 0.03) }
  if (panto) pantograph(o, spec, grade)
  if (panto && fast) o.bothSides(() => { o.paint(shade(spec.body, 0.9)); const x = -spec.pitch * 0.28; o.plate([[x - 3, top - 0.12], [x - 2.2, top + 0.62], [x + 2.2, top + 0.62], [x + 3, top - 0.12]], 1.08, 1.13) })
}

function ring(o: Solid, x: number, z: number, r: number, t: number, n: number): void {
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2, p = (q: number, u: number): V3 => [x + Math.cos(u) * q, Math.sin(u) * q, z]; o.quad(p(r - t, a), p(r + t, a), p(r + t, b), p(r - t, b), [0, 0, 1]) }
}

/** One arm with an elbow, its bow against the wire. The bow and the elbow move with the height of the wire. */
function pantograph(o: Solid, spec: CarSpec, grade: Grade): void {
  const x = spec.kind === 'tram' ? -2.6 : -spec.pitch * 0.28, z0 = spec.roof + 0.3, near = grade === 2, H = WIRE_M, knee = z0 + (H - z0) * 0.46, sides = near ? 8 : 4
  o.shift(x, 0, 0, () => {
    if (near) for (const a of [-0.62, 0.62]) for (const y of [-0.48, 0.48]) { o.paint(CERAMIC); for (let i = 0; i < 4; i++) o.bar([a, y, spec.roof - 0.1 + i * 0.09], [a, y, spec.roof - 0.04 + i * 0.09], 0.062, 12, 0.04, true) }
    o.paint(shade(IRON, 1.5)); for (const y of [-0.48, 0.48]) o.box(-0.72, 0.72, y - 0.03, y + 0.03, z0 - 0.05, z0, near ? 0.008 : 0); for (const a of [-0.62, 0.3]) o.box(a - 0.03, a + 0.03, -0.48, 0.48, z0 - 0.05, z0)
    if (near) { o.paint(shade(IRON, 1.8)); for (const y of [-0.16, 0.16]) for (let i = 0; i < 9; i++) o.bar([0.0 + i * 0.045, y, z0 + 0.05], [0.03 + i * 0.045, y, z0 + 0.05], 0.035, 8, 0.035, true) }
    o.paint([0.33, 0.34, 0.35], METAL)
    // Two-part arm: the lower one from the base to the elbow, the upper one back to the bow.
    const link = (p: V3, kp: number, q: V3, kq: number, r: number, r2 = r): void => { const n = 6; for (let i = 0; i < n; i++) { const t = i / n, u = (i + 1) / n, at = (k: number): V3 => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k]; o.moving(0, kp + (kq - kp) * (t + u) / 2, 0, () => o.bar(at(t), at(u), r + (r2 - r) * t, sides, r + (r2 - r) * u)) } }
    link([0.55, 0, z0 + 0.04], 0, [-0.95, 0, knee], 0.46, 0.05, 0.036); link([0.68, 0.07, z0], 0, [-0.9, 0.05, knee - 0.12], 0.44, 0.016)
    link([-0.95, -0.03, knee], 0.46, [0.3, -0.34, H - 0.14], 1, 0.026); link([-0.95, 0.03, knee], 0.46, [0.3, 0.34, H - 0.14], 1, 0.026)
    o.moving(0, 1, 0, () => {
      o.bar([0.3, -0.42, H - 0.13], [0.3, 0.42, H - 0.13], 0.018, sides)
      for (const a of [0.14, 0.46]) {
        // Contact strips, their ends turned down.
        o.paint([0.33, 0.34, 0.35], METAL); for (const y of [-0.38, 0.38]) o.bar([0.3, y, H - 0.13], [a, y, H - 0.045], 0.012, 5)
        o.paint([0.09, 0.085, 0.08]); o.box(a - 0.024, a + 0.024, -0.55, 0.55, H - 0.045, H, near ? 0.006 : 0)
        o.paint([0.5, 0.41, 0.1]); for (const d of [-1, 1]) o.pipe([[a, d * 0.55, H - 0.02], [a, d * 0.72, H - 0.05], [a, d * 0.84, H - 0.14], [a, d * 0.88, H - 0.26]], 0.014, 5)
      }
    })
  })
}

/** The room inside. */
function saloonOf(o: Solid, s: Shape, stop: number, cab: boolean): void {
  const { spec, winLo, winHi } = s, { floor, doorH } = spec, a = -s.end + 0.06, b = stop - 0.02, top = Math.min(spec.roof - 0.24, floor + 2.28), t = s.wall
  const Y = (z: number): number => s.side(Math.max(s.sill, z)) - t, W = Y(floor + 0.4)
  o.paint(FLOOR, IN); o.quad([a, -W, floor], [b, -W, floor], [b, W, floor], [a, W, floor], [0, 0, 1])
  // A lighter way at the doors, a dark line along the seats.
  o.paint([0.36, 0.34, 0.24], IN)
  const doors = spec.doors.filter((d) => d + spec.door / 2 < stop - 0.1)
  for (const d of doors) for (const y of [-1, 1]) o.box(d - spec.door / 2, d + spec.door / 2, y > 0 ? W - 0.24 : -W - 0.05, y > 0 ? W + 0.05 : -W + 0.24, floor, floor + 0.003)
  const windows = windowsOf(s, -s.end, stop)
  // Ceiling in three planes with the lamps between them and the blowers down the middle.
  const c0 = Y(top - 0.16), c1 = c0 - 0.34
  o.paint([0.78, 0.78, 0.76], IN); o.quad([a, c1, top], [b, c1, top], [b, -c1, top], [a, -c1, top], [0, 0, -1])
  o.paint([0.3, 0.31, 0.32], IN); o.box(a, b, -0.09, 0.09, top - 0.02, top); o.paint([0.16, 0.165, 0.17], IN); for (let x = a + 0.3; x < b - 0.5; x += 0.62) o.box(x, x + 0.44, -0.05, 0.05, top - 0.026, top - 0.019)
  o.bothSides(() => {
    o.paint([0.72, 0.72, 0.7], IN); o.quad([a, c0, top - 0.16], [b, c0, top - 0.16], [b, c1, top], [a, c1, top], norm([0, -0.35, -1]))
    // Lamps: cassettes with a dark edge, one after the other.
    for (let x = a + 0.25; x < b - 1; x += 1.28) { const y = c1 - 0.16; o.paint([0.4, 0.4, 0.41], IN); o.box(x - 0.02, x + 1.2, y - 0.105, y + 0.105, top - 0.018, top); o.paint([1, 0.985, 0.94], { inside: 1, lamp: 1 }); o.box(x, x + 1.18, y - 0.085, y + 0.085, top - 0.034, top - 0.018) }
    // Lining, with the same openings as the skin.
    const holes: Array<[number, number, number, number]> = [...doors.map((d): [number, number, number, number] => [d - spec.door / 2, d + spec.door / 2, floor, floor + doorH - 0.02]), ...windows.map((w): [number, number, number, number] => [w[0], w[1], winLo, winHi])]
    const xs = sorted([a, b, ...holes.flatMap((h) => [h[0], h[1]])]), zs = sorted([floor, floor + 0.44, winLo, winHi, ...(spec.rows ? [winHi + 0.25, winHi + 0.45] : []), floor + doorH - 0.02, top - 0.16])
    for (let i = 1; i < zs.length; i++) {
      const l = zs[i - 1], h = zs[i], m = (l + h) / 2; let from = a
      o.paint(shade(INNER, m < floor + 0.44 ? 0.62 : 1), IN)
      const put = (p: number, q: number): void => { if (q > p + 1e-3) o.quad([p, Y(l), l], [q, Y(l), l], [q, Y(h), h], [p, Y(h), h], [0, -1, 0]) }
      for (let k = 1; k < xs.length; k++) { const x = (xs[k - 1] + xs[k]) / 2; if (holes.some((q) => x > q[0] && x < q[1] && m > q[2] && m < q[3])) { put(from, xs[k - 1]); from = xs[k] } }
      put(from, b)
    }
    for (const [p, q] of windows) reveal(o, { ...s, side: (z) => Y(z) + 0.05 }, p, q, winLo, winHi, 0.055, shade(INNER, 0.8), IN)
    // Over each door a cover with two dark screens.
    if (!spec.rows) for (const d of doors) { const z = floor + doorH + 0.02, y = Y(z + 0.24); o.paint([0.6, 0.6, 0.59], IN); o.box(d - 0.95, d + 0.95, y - 0.1, y, z, z + 0.24, 0.02); o.paint([0.05, 0.09, 0.12], { inside: 1, lamp: 0.04 }); for (const q of [-0.42, 0.06]) o.box(d + q, d + q + 0.36, y - 0.106, y - 0.09, z + 0.03, z + 0.21) }
  })
  if (spec.rows) rowsOf(o, s, a, b, W); else benches(o, s, a, b, doors, Y, top)
  /** A wall across the car either side of a way through, under the curve of the roof. */
  const sides = (x: number, d: 1 | -1, w: number): void => {
    for (let i = 0; i < 6; i++) { const l = floor + ((top - floor) * i) / 6, h = floor + ((top - floor) * (i + 1)) / 6, p = Math.max(w, Y(l) + 0.01), q = Math.max(w, Y(h) + 0.01); for (const g of [1, -1]) { const v: V3[] = [[x, g * w, l], [x, g * p, l], [x, g * q, h], [x, g * w, h]]; if (g * d > 0) o.quad(v[0], v[1], v[2], v[3], [d, 0, 0]); else o.quad(v[3], v[2], v[1], v[0], [d, 0, 0]) } }
  }
  // Rows of seats have a wall between them and the doors, with a way through and a sign over it.
  if (spec.rows) for (const c of doors) {
    const x = c - Math.sign(c) * 0.95, w = 0.4, z1 = floor + 1.9
    for (const [f, d] of [[x + 0.03, 1], [x - 0.03, -1]] as Array<[number, 1 | -1]>) {
      o.paint([0.6, 0.57, 0.5], IN); sides(f, d, w)
      if (d > 0) o.quad([f, -w, z1], [f, w, z1], [f, w, top], [f, -w, top], [d, 0, 0]); else o.quad([f, w, z1], [f, -w, z1], [f, -w, top], [f, w, top], [d, 0, 0])
      o.paint([0.03, 0.035, 0.04], IN); o.box(f - 0.012, f + 0.012, -0.34, 0.34, z1 + 0.05, z1 + 0.18)
      o.paint(POLE, { inside: 1, metal: 0.5 }); for (const g of [-0.62, 0.62]) o.bar([f + d * 0.05, g, floor + 0.8], [f + d * 0.05, g, floor + 1.35], 0.015, 6)
    }
    o.paint([0.4, 0.4, 0.4], IN); for (const g of [-w, w - 0.03]) o.box(x - 0.035, x + 0.035, g, g + 0.03, floor, z1)
    // One leaf of its door stands half open.
    o.paint([0.66, 0.66, 0.64], IN); o.box(x - 0.012, x + 0.012, 0.12, w, floor, z1)
    for (const g of [-1, 1]) { const y = Y(floor + 1.7) - 0.3, W = Y(floor + 1.7); o.paint([0.5, 0.5, 0.49], IN); o.box(c - spec.door / 2 - 0.36, c - spec.door / 2 - 0.05, g > 0 ? y : -W + 0.02, g > 0 ? W - 0.02 : -y, floor, floor + 1.7) }
  }
  // The wall at each end, its door with a tall pane.
  for (const [x, d] of [[a, 1], [b, -1]] as Array<[number, 1 | -1]>) {
    if (d < 0 && cab && spec.front !== 'nose') continue
    const w = 0.42, z1 = floor + 1.92
    o.paint(shade(INNER, 0.92), IN); sides(x, d, w); if (d > 0) o.quad([x, -w, z1], [x, w, z1], [x, w, top], [x, -w, top], [d, 0, 0]); else o.quad([x, w, z1], [x, -w, z1], [x, -w, top], [x, w, top], [d, 0, 0])
    o.paint(shade(INNER, 0.7), IN); for (const y of [-w, w - 0.03]) o.box(Math.min(x, x + d * 0.03), Math.max(x, x + d * 0.03), y, y + 0.03, floor, z1); o.paint([0.5, 0.51, 0.52], { inside: 0.7, metal: 0.4 }); o.box(Math.min(x, x + d * 0.02), Math.max(x, x + d * 0.02), -w, w, floor, floor + 0.55); for (const y of [-w, w - 0.12]) o.box(Math.min(x, x + d * 0.02), Math.max(x, x + d * 0.02), y, y + 0.12, floor + 0.55, z1)
  }
}

function benches(o: Solid, s: Shape, a: number, b: number, doors: readonly number[], Y: (z: number) => number, top: number): void {
  const { spec, winLo } = s, { floor } = spec, half = spec.door / 2, stops = [a, ...doors.flatMap((d) => [d - half, d + half]), b], rail = floor + (spec.kind === 'smallMetro' ? 1.68 : 1.78)
  let who = 0
  o.bothSides((hand) => {
    for (let i = 0; i < stops.length; i += 2) {
      const p = stops[i] + (i ? 0.3 : 0.12), q = stops[i + 1] - (i + 2 < stops.length ? 0.3 : 0.12), n = Math.floor((q - p) / 0.45)
      if (n < 1) continue
      const l = (q - p) / n, y = Y(floor + 0.4), deep = 0.46, last = i + 2 >= stops.length || i === 0
      // Heater box, then a cushion and a back for each person.
      o.paint([0.33, 0.34, 0.35], IN); o.box(p, q, y - 0.32, y, floor + 0.1, floor + 0.32)
      for (let k = 0; k < n; k++) {
        const x = p + l * k, special = last && k >= n - 3 && i === 0
        o.paint(shade(special ? [0.42, 0.16, 0.12] : spec.seat, 0.9 + 0.2 * (k % 2)), IN)
        o.box(x + 0.006, x + l - 0.006, y - deep, y - 0.03, floor + 0.33, floor + 0.43, 0, '-z'); o.box(x + 0.006, x + l - 0.006, y - 0.09, y - 0.01, floor + 0.46, Math.min(floor + 0.92, winLo + 0.08))
        who++
        o.moving(0, 0, who, () => person(o, x + l / 2, y - 0.24, floor, true, who))
      }
      // Boards at the ends of the bench, posts up to the rail, rack over the glass.
      for (const x of [p - 0.02, q + 0.02]) { o.paint([0.55, 0.56, 0.57], IN); o.box(x - 0.014, x + 0.014, y - deep - 0.02, y, floor + 0.3, floor + 1.3, 0.01); o.paint(POLE, { inside: 1, metal: 0.6 }); o.pipe([[x, y - deep - 0.04, floor + 0.3], [x, y - deep - 0.08, floor + 1.0], [x, y - deep - 0.02, rail], [x, y - deep + 0.1, top - 0.08]], 0.017, 6) }
      if (n > 5) { o.paint(POLE, { inside: 1, metal: 0.6 }); o.pipe([[p + l * Math.floor(n / 2), y - deep - 0.02, floor + 0.38], [p + l * Math.floor(n / 2), y - deep - 0.08, floor + 1.1], [p + l * Math.floor(n / 2), y - deep - 0.02, rail]], 0.017, 6) }
      const zr = floor + 1.74, w = Y(zr)
      o.paint(POLE, { inside: 1, metal: 0.6 }); for (const d of [0.05, 0.14, 0.23, 0.32]) o.bar([p, w - d, zr], [q, w - d, zr], 0.011, 5); for (const x of [p + 0.1, (p + q) / 2, q - 0.1]) o.box(x - 0.012, x + 0.012, w - 0.34, w, zr - 0.05, zr - 0.012)
    }
    const y = Y(rail) - 0.5
    o.paint(POLE, { inside: 1, metal: 0.6 }); o.bar([a + 0.2, y, rail], [b - 0.2, y, rail], 0.016, 6)
    for (let x = a + 0.45; x < b - 0.4; x += 0.42) {
      if (doors.some((d) => Math.abs(d - x) < 0.1)) continue
      o.paint([0.16, 0.16, 0.17], IN); o.box(x - 0.012, x + 0.012, y - 0.003, y + 0.003, rail - 0.2, rail, 0, '+z-z')
      o.paint([0.8, 0.79, 0.74], IN); const r = 0.05, z = rail - 0.245, v = 6; for (let i = 0; i < v; i++) { const t = (i / v) * Math.PI * 2, u = ((i + 1) / v) * Math.PI * 2; o.bar([x + Math.cos(t) * r, y, z + Math.sin(t) * r], [x + Math.cos(u) * r, y, z + Math.sin(u) * r], 0.008, 3) }
    }
    // People standing, most of them by the doors.
    for (let i = 0; i < doors.length * 2; i++) { who++; const d = doors[i >> 1] + (i % 2 ? 0.34 : -0.42) + 0.18 * hand; o.moving(0, 0, who, () => person(o, d, 0.28 + 0.3 * ((i * 7 + (hand > 0 ? 0 : 3)) % 3) / 2, floor, false, who)) }
  })
}

function rowsOf(o: Solid, s: Shape, a: number, b: number, W: number): void {
  const { floor, doors, seat } = s.spec
  let who = 200
  const from = Math.max(a + 0.5, doors[0] + 1.35), to = Math.min(b - 0.5, doors[doors.length - 1] - 1.2)
  for (let x = from; x < to - 0.4; x += 1.04) for (const [y0, n] of [[W - 0.06, 2], [-W + 0.06 + 3 * 0.46, 3]] as const) for (let k = 0; k < n; k++) {
    const y = y0 - 0.46 * k
    o.paint(shade(seat, 1 + 0.15 * (k % 2)), IN); o.box(x, x + 0.46, y - 0.44, y - 0.02, floor + 0.34, floor + 0.46, 0.03); o.box(x - 0.1, x + 0.03, y - 0.44, y - 0.02, floor + 0.42, floor + 1.14, 0.035)
    o.paint([0.62, 0.62, 0.6], IN); o.box(x - 0.115, x + 0.02, y - 0.36, y - 0.1, floor + 1.0, floor + 1.2, 0.02)
    o.paint([0.2, 0.2, 0.21], IN); o.box(x + 0.02, x + 0.4, y - 0.465, y - 0.435, floor + 0.3, floor + 0.62); o.box(x + 0.05, x + 0.3, y - 0.4, y - 0.06, floor, floor + 0.34)
    who++; o.moving(0, 0, who, () => person(o, x + 0.22, y - 0.23, floor, true, who, true))
  }
  o.bothSides(() => { const z = floor + 1.72, w = s.side(z + 0.05) - s.wall; o.paint([0.7, 0.7, 0.69], IN); o.box(a + 1.5, b - 1.5, w - 0.42, w, z, z + 0.05, 0.02); o.paint([1, 0.985, 0.94], { inside: 1, lamp: 0.7 }); o.box(a + 1.5, b - 1.5, w - 0.4, w - 0.34, z - 0.012, z) })
}

const WEAR: Tone[] = [[0.05, 0.06, 0.1], [0.12, 0.115, 0.11], [0.3, 0.27, 0.22], [0.2, 0.06, 0.06], [0.06, 0.12, 0.12], [0.42, 0.42, 0.43], [0.035, 0.035, 0.04], [0.16, 0.19, 0.26]], HAIR: Tone[] = [[0.018, 0.015, 0.014], [0.03, 0.02, 0.015], [0.09, 0.06, 0.04], [0.3, 0.29, 0.28]], SKIN: Tone[] = [[0.55, 0.39, 0.29], [0.48, 0.32, 0.23], [0.6, 0.44, 0.34]]

/** Somebody, seen through a window. Seated they look across the car, or along it in rows. */
function person(o: Solid, x: number, y: number, floor: number, seated: boolean, id: number, along = false): void {
  const k = (n: number): number => { const v = Math.sin(id * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v) }
  // Some places are never taken; the material empties a few more, others in each car.
  if (k(8) > 0.6) return
  const coat = WEAR[Math.floor(k(1) * WEAR.length)], legs = shade(WEAR[Math.floor(k(2) * WEAR.length)], 0.7), hair = HAIR[Math.floor(k(3) * HAIR.length)], skin = SKIN[Math.floor(k(4) * SKIN.length)], h = 0.94 + k(5) * 0.12
  const m = new THREE.Matrix4().makeRotationZ(along ? 0 : seated ? -Math.PI / 2 : k(6) * Math.PI * 2).setPosition(x, y, floor)
  o.at(m, () => {
    const hip = seated ? 0.46 : 0.86 * h, neck = hip + 0.52 * h, tilt = seated ? -0.06 : 0
    o.paint(legs, IN)
    for (const d of [-0.09, 0.09]) { if (seated) { o.bar([0, d, hip + 0.05], [0.4, d * 1.1, hip + 0.04], 0.075, 6, 0.06); o.bar([0.4, d * 1.1, hip + 0.06], [0.38, d * 1.1, 0.05], 0.058, 6, 0.045) } else o.bar([0, d, hip], [0, d * 1.05, 0.05], 0.08, 6, 0.055); o.paint([0.03, 0.028, 0.026], IN); o.box((seated ? 0.32 : -0.08), (seated ? 0.55 : 0.17), d * 1.1 - 0.045, d * 1.1 + 0.045, 0, 0.07); o.paint(legs, IN) }
    o.paint(coat, IN)
    // Trunk: wide at the shoulders, flat front to back.
    o.at(new THREE.Matrix4().makeScale(0.62, 1, 1), () => { o.bar([0, 0, hip - 0.04], [tilt, 0, neck - 0.1], 0.17, 8, 0.225); o.bar([tilt, 0, neck - 0.1], [tilt, 0, neck], 0.225, 8, 0.07) })
    for (const d of [-1, 1]) { const el: V3 = [seated ? 0.12 : 0.02, d * (seated ? 0.205 : 0.25), hip + 0.2]; o.paint(coat, IN); o.bar([tilt, d * 0.21, neck - 0.09], el, 0.052, 5, 0.045, true); const hand: V3 = seated || k(7) < 0.5 ? [0.27, d * 0.09, hip + (seated ? 0.14 : 0.3)] : [0.05, d * 0.26, hip - 0.05]; o.bar(el, hand, 0.045, 5, 0.036, true); o.paint(skin, IN); o.bar(hand, [hand[0] + 0.05, hand[1], hand[2]], 0.035, 5, 0.02, true) }
    o.bar([tilt, 0, neck - 0.02], [tilt + 0.02, 0, neck + 0.08], 0.05, 6)
    head(o, tilt + 0.03, neck + 0.18, skin, hair)
  })
}

/** A head of one tone, and hair as a cap over it that comes down behind. */
function head(o: Solid, x: number, z: number, skin: Tone, hair: Tone): void {
  const rings: Array<[number, number]> = [[-0.12, 0.03], [-0.085, 0.066], [-0.02, 0.084], [0.05, 0.088], [0.092, 0.062], [0.116, 0]], n = 8
  const shell = (from: number, grow: number, lift: number, tone: Tone, on: (t: number, k: number) => boolean): void => {
    o.paint(tone, IN)
    for (let k = from; k < rings.length; k++) for (let i = 0; i < n; i++) {
      const [h0, r0] = rings[k - 1], [h1, r1] = rings[k], a = ((i - 0.5) / n) * Math.PI * 2, b = ((i + 0.5) / n) * Math.PI * 2
      if (!on((i / n) * Math.PI * 2, k)) continue
      const p = (h: number, r: number, t: number): V3 => [x + Math.cos(t) * r * 1.14 * grow, Math.sin(t) * r * 0.86 * grow, z + h * grow + lift], m = (h: number, t: number): V3 => norm([Math.cos(t), Math.sin(t), h * 9])
      if (r1 === 0) o.tri(p(h0, r0, a), p(h0, r0, b), p(h1, 0, 0), m(h0, a), m(h0, b), [0, 0, 1]); else o.quad(p(h0, r0, a), p(h0, r0, b), p(h1, r1, b), p(h1, r1, a), [m(h0, a), m(h0, b), m(h1, b), m(h1, a)])
    }
  }
  shell(1, 1, 0, skin, () => true); shell(2, 1.12, 0.004, hair, (t, k) => k >= 5 || (k === 4 ? Math.cos(t) < 0.95 : Math.cos(t) < (k === 3 ? 0.25 : -0.3)))
}
