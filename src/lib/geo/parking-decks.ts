// ─── parking-decks ────────────────────────────────────────────────────────────
// A MULTI-STOREY CAR PARK: decks with a parapet each, open between them, columns
// behind, a ramp from floor to floor and cars on the roof. Drawn as a block it
// had the windows and balconies of a block of flats.
//
// The outline and the number of floors are data; the storey height, the columns,
// the ramps and the bays are ESTIMATES.
//
// PURE: metres round the building's centre in, triangles out.

import { ShapeUtils, Vector2 } from 'three'
import { Soup, insetRing, mainAxis, type P2, type RGB } from './building-soup'
import { planBays, within, type BayPlan } from './parking-bays'

export interface DeckPlan {
  levels: number
  storeyM: number
  /** Roof deck in use: cars park on it. */
  roof: boolean
}

/** Floor to floor when only their number is known, metres. */
export const DECK_STOREY_M = 2.9
const SLAB_M = 0.32
const PARAPET_M = 1.05
const COLUMN_EVERY_M = 7.8
const RAMP = { long: 15, wide: 3.6 }
const CONCRETE: RGB = [0.342, 0.33, 0.296]
const EDGE: RGB = [0.445, 0.431, 0.392]
const FLOOR: RGB = [0.085, 0.085, 0.088]
const SOFFIT: RGB = [0.13, 0.13, 0.125]
const DECK: RGB = [0.17, 0.17, 0.172]
const PAINT: RGB = [0.74, 0.74, 0.72]
const PANELS: ReadonlyArray<RGB> = [[0.392, 0.392, 0.366], [0.296, 0.33, 0.342], [0.418, 0.366, 0.285], [0.233, 0.264, 0.253]]

export function deckPlan(heightM: number, levels: number | undefined): DeckPlan {
  const n = Math.max(1, Math.min(20, Math.round(levels ?? heightM / DECK_STOREY_M)))
  return { levels: n, storeyM: Math.max(2.5, Math.min(3.6, heightM / n)), roof: n > 1 }
}

/** The bays of a deck: the same on every floor, as a real one repeats its grid. */
export function deckBays(ring: ReadonlyArray<P2>, holes: ReadonlyArray<ReadonlyArray<P2>>, plan: DeckPlan): BayPlan {
  const inner = insetRing(ring, 0.45), ramp = rampAt(ring, holes, plan)
  return planBays({ ring: inner, holes: ramp ? [...holes, ramp] : holes, lanes: [] })
}

/** Where the ramp goes: a strip along the building, clear of its walls. Null when it is too small to have one inside. */
function rampAt(ring: ReadonlyArray<P2>, holes: ReadonlyArray<ReadonlyArray<P2>>, plan: DeckPlan): P2[] | null {
  if (plan.levels < 2) return null
  const u = mainAxis(ring), s = ring.map((p) => p.x * u.x + p.y * u.y), t = ring.map((p) => p.y * u.x - p.x * u.y)
  const mid = { s: (Math.min(...s) + Math.max(...s)) / 2, t: (Math.min(...t) + Math.max(...t)) / 2 }
  const span = (Math.max(...t) - Math.min(...t)) / 2
  if (span < 8) return null
  for (const side of [1, -1]) {
    const c = { s: mid.s, t: mid.t + side * (span - RAMP.wide / 2 - 1.2) }
    const at = (a: number, b: number): P2 => ({ x: u.x * (c.s + a) - u.y * (c.t + b), y: u.y * (c.s + a) + u.x * (c.t + b) })
    const h = RAMP.long / 2, w = RAMP.wide / 2, r = [at(-h, -w), at(h, -w), at(h, w), at(-h, w)]
    const all = [...r, at(0, -w), at(0, w)]
    if (all.every((p) => within(p, ring) && !holes.some((q) => within(p, q)))) return r
  }
  return null
}

export function parkingDecks(ring: ReadonlyArray<P2>, holes: ReadonlyArray<ReadonlyArray<P2>>, plan: DeckPlan, seed: number, skirtM: number): Soup {
  const out = new Soup(), { levels, storeyM } = plan
  const panel = PANELS[seed % PANELS.length], ramp = rampAt(ring, holes, plan)
  const cap = (cut: ReadonlyArray<ReadonlyArray<P2>>): { points: P2[]; faces: number[][] } => {
    const v = (r: ReadonlyArray<P2>): Vector2[] => r.map((p) => new Vector2(p.x, p.y)), h = cut.map((r) => {
      const q = v(r); return ShapeUtils.isClockWise(q) ? q : q.reverse()
    })
    return { points: [...ring, ...h.flat()], faces: ShapeUtils.triangulateShape(v(ring), h) }
  }
  const whole = cap(holes), open = ramp ? cap([...holes, ramp]) : whole
  const rings = [ring, ...holes]
  // The last deck IS the roof: `levels` floors of cars, the top one in the open.
  const z = (k: number): number => k * storeyM
  const last = plan.roof ? levels - 1 : levels

  out.flat(whole.points, whole.faces, 0.12, FLOOR)
  for (let k = 1; k <= last; k++) {
    const roof = k === last
    out.flat(open.points, open.faces, z(k), roof ? DECK : FLOOR)
    out.flat(open.points, open.faces, z(k) - SLAB_M, SOFFIT, true)
  }
  for (const r of rings) for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], l = Math.hypot(b.x - a.x, b.y - a.y)
    if (l < 0.05) continue
    out.wall(a, b, -skirtM, 0.45, CONCRETE)
    for (let k = 1; k <= last; k++) {
      out.wall(a, b, z(k) - SLAB_M, z(k), EDGE)
      out.parapet(a, b, 0.14, z(k), z(k) + (k === last ? PARAPET_M + 0.1 : PARAPET_M), panel)
    }
    // Columns a step behind the edge, one line of them along each side.
    const u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }, n = { x: -u.y, y: u.x }, count = Math.max(1, Math.round(l / COLUMN_EVERY_M))
    if (l > 3) for (let c = 0; c < count; c++) {
      const s = (l * (c + 0.5)) / count, p = { x: a.x + u.x * s + n.x * 0.55, y: a.y + u.y * s + n.y * 0.55 }
      if (last > 0) out.box(p, u, 0.2, 0.2, 0, z(last) - SLAB_M, CONCRETE)
    }
  }
  // The ramp: every flight over the one below, so there is one well through the floors.
  if (ramp) for (let k = 0; k < last; k++) {
    const [a, b, c, d] = ramp, z0 = z(k) + 0.02, z1 = z(k + 1)
    out.quad([a.x, a.y, z0], [b.x, b.y, z1], [c.x, c.y, z1], [d.x, d.y, z0], k === last - 1 ? DECK : FLOOR)
    for (const [p, q] of [[a, b], [c, d]] as const) {
      // A kerb wall on both sides of the opening, up on the roof where it is seen.
      if (k === last - 1) out.parapet(q, p, 0.12, z1 - SLAB_M, z1 + 0.9, EDGE)
    }
    if (k === last - 1) out.parapet(d, a, 0.12, z1 - SLAB_M, z1 + 0.9, EDGE)
  }
  // Stairs and lift: the one closed volume, up past the roof.
  const u = mainAxis(ring), core = ring.find((p) => {
    const c = Math.hypot(p.x, p.y) || 1, q = { x: p.x * (1 - 3.4 / c), y: p.y * (1 - 3.4 / c) }
    return within(q, ring) && !(ramp && ramp.some((r) => Math.hypot(r.x - q.x, r.y - q.y) < 5))
  })
  if (core) {
    const c = Math.hypot(core.x, core.y) || 1, q = { x: core.x * (1 - 3.4 / c), y: core.y * (1 - 3.4 / c) }
    out.box(q, u, 1.9, 1.5, 0, z(last) + 2.6, panel, DECK)
  }
  // Lines on the roof.
  if (plan.roof) for (const line of deckBays(ring, holes, plan).paint) if (line.length === 4) {
    const [a, b, c, d] = line, h = z(last) + 0.03
    out.quad([a.x, a.y, h], [b.x, b.y, h], [c.x, c.y, h], [d.x, d.y, h], PAINT)
  }
  return out
}

/** Places on every deck, each with its height over the ground floor, metres. */
export function deckSpots(ring: ReadonlyArray<P2>, holes: ReadonlyArray<ReadonlyArray<P2>>, plan: DeckPlan): Array<{ x: number; y: number; dx: number; dy: number; z: number }> {
  const last = plan.roof ? plan.levels - 1 : plan.levels, bays = deckBays(ring, holes, plan).bays.filter((b) => !b.disabled)
  // From the roof down: from above it is the deck that shows, and the cap falls on the rest.
  return Array.from({ length: last + 1 }, (_, i) => last - i)
    .flatMap((k) => bays.map((b) => ({ x: b.x, y: b.y, dx: b.dx, dy: b.dy, z: k === 0 ? 0.12 : k * plan.storeyM })))
}

/** Bays painted on a roof that is a car park, `z` over the ground. */
export function roofBays(lots: ReadonlyArray<ReadonlyArray<P2>>, ring: ReadonlyArray<P2>, holes: ReadonlyArray<ReadonlyArray<P2>>, z: number): Soup {
  const out = new Soup()
  for (const lot of lots) for (const line of planBays({ ring: lot, holes, lanes: [] }).paint) {
    if (line.length !== 4 || !line.every((p) => within(p, ring))) continue
    const [a, b, c, d] = line
    out.quad([a.x, a.y, z + 0.04], [b.x, b.y, z + 0.04], [c.x, c.y, z + 0.04], [d.x, d.y, z + 0.04], PAINT)
  }
  return out
}
