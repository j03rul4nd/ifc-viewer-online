// ─── bus-island-mesh ──────────────────────────────────────────────────────────
// THE PLATFORMS OF A BUS TERMINAL: a raised island with its kerb and yellow line,
// a row of columns down its middle, and a thin roof on beams from end to end.
//
// The outline is the survey's: of the roof where a roof was drawn (`building=roof`,
// and then the pavement below is a little narrower), of the platform where not.
// Its height is typical unless tagged.

import * as THREE from 'three'
import type { OsmFeature } from './osm-features'
import { edgeM, inside } from './bus-stops'
import { outsetRing } from './plaza-paving'
import type { Shape } from './bus-stop-models'
import type { P3, RGB } from './street-solids'

type V = { x: number; y: number }

const FLOOR: RGB = [0.34, 0.33, 0.31], KERB: RGB = [0.5, 0.49, 0.46], SIDE: RGB = [0.3, 0.29, 0.27]
const YELLOW: RGB = [0.72, 0.47, 0.035], ROOF: RGB = [0.56, 0.575, 0.58], SOFFIT: RGB = [0.72, 0.725, 0.715], RIM: RGB = [0.3, 0.32, 0.335], BEAM: RGB = [0.5, 0.515, 0.525], COLUMN: RGB = [0.42, 0.435, 0.45], LIGHT: RGB = [0.95, 0.94, 0.88]

/** Clear height under the roof of a terminal, where nobody measured it. */
export const ISLAND_ROOF_M = 3.7
/** A roof reaches this far over the kerb below it. */
const EAVES_M = 0.55
const SPACING_M = 8
/** Asphalt round a platform: what is left between it and the middle lines the survey draws. */
const APRON_M = 2.4

/** Where the platform is cut across, along its length: the middle and how wide it is there. */
export interface Rib { at: V; across: V; half: number }

/** The columns' places: the middle of the outline every few metres of its length. */
export function islandRibs(ring: ReadonlyArray<V>, spacing = SPACING_M): Rib[] {
  // The long axis, by the edges: a corner more on one side does not turn it.
  let xx = 0, xy = 0, yy = 0
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy)
    xx += dx * dx * l; xy += dx * dy * l; yy += dy * dy * l
  })
  const t = 0.5 * Math.atan2(2 * xy, xx - yy), u = { x: Math.cos(t), y: Math.sin(t) }, v = { x: -u.y, y: u.x }
  const s = ring.map((p) => p.x * u.x + p.y * u.y), lo = Math.min(...s), hi = Math.max(...s), long = hi - lo
  const n = Math.max(2, Math.round((long - 3) / spacing) + 1), out: Rib[] = []
  for (let i = 0; i < n; i++) {
    const at = lo + 1.8 + ((long - 3.6) * i) / (n - 1), cuts: number[] = []
    ring.forEach((a, k) => {
      const b = ring[(k + 1) % ring.length], sa = s[k] - at, sb = s[(k + 1) % ring.length] - at
      if ((sa > 0) === (sb > 0)) return
      const w = sa / (sa - sb), x = a.x + (b.x - a.x) * w, y = a.y + (b.y - a.y) * w
      cuts.push(x * v.x + y * v.y)
    })
    cuts.sort((p, q) => p - q)
    for (let k = 0; k + 1 < cuts.length; k += 2) {
      const half = (cuts[k + 1] - cuts[k]) / 2, m = (cuts[k + 1] + cuts[k]) / 2
      if (half > 0.7) out.push({ at: { x: u.x * at + v.x * m, y: u.y * at + v.y * m }, across: v, half })
    }
  }
  return out
}

/**
 * Asphalt to lay round the platforms of a terminal. Between them all is road, and
 * the survey draws only its middle: strips of bare ground were left beside it.
 */
export function terminalAprons(features: ReadonlyArray<OsmFeature>, toLocal: (p: { lat: number; lon: number }) => V): V[][] {
  const bays = new Map<string, number>(), make = (x: number, y: number): V => ({ x, y })
  for (const f of features) { const on = f.style.busStop?.island; if (on) bays.set(on, (bays.get(on) ?? 0) + 1) }
  return features.flatMap((f) => {
    if (!f.style.busIsland || !f.ring || (bays.get(f.id) ?? 0) < 2) return []
    const ring = f.ring.map(toLocal)
    return [outsetRing(signed(ring) < 0 ? ring.reverse() : ring, APRON_M, make)]
  })
}

function signed(ring: ReadonlyArray<V>): number {
  let area = 0
  ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; area += a.x * b.y - b.x * a.y })
  return area
}

export interface IslandDraw {
  solid: Shape
  /** The platforms themselves: drawn after the asphalt, which writes no depth. */
  floor: Shape
  /** Lies on the floor: drawn a hair over it. */
  flat: Shape
  /** The ground as drawn, local metres. */
  ground: (p: V) => number
  /** Top of the pavement over it. */
  liftM: number
  /** No column here: a bay's board, a tree. */
  taken: (p: V) => boolean
}

/** Height of the island's roof over the ground, its underside; 0 without one. */
export const islandRoofM = (f: OsmFeature): number => (f.style.busIsland?.canopy ? Math.max(2.8, (f.style.busIsland.roofM ?? ISLAND_ROOF_M + 0.35) - 0.35) : 0)

export function drawIsland(f: OsmFeature, outline: V[], d: IslandDraw): void {
  const info = f.style.busIsland!, make = (x: number, y: number): V => ({ x, y })
  const ring = signed(outline) < 0 ? [...outline].reverse() : outline
  const floor = info.canopy === 'mapped' ? inset(ring, EAVES_M, make) : ring
  const top = (p: V): number => d.ground(p) + d.liftM
  d.solid.at(0, 0, 0); d.floor.at(0, 0, 0); d.flat.at(0, 0, 0)

  // The floor, its kerb stone and the face of the kerb.
  const inner = inset(floor, 0.28, make)
  cap(d.floor, inner, top, FLOOR)
  band(d.floor, floor, inner, top, KERB)
  floor.forEach((a, i) => {
    const b = floor[(i + 1) % floor.length], A = top(a), B = top(b)
    d.floor.quad([a.x, a.y, A - 0.5], [b.x, b.y, B - 0.5], [b.x, b.y, B], [a.x, a.y, A], SIDE)
  })
  if (info.tactile) {
    const o = inset(floor, 0.75, make), i = inset(floor, 1.05, make)
    if (o.length === i.length) band(d.flat, o, i, (p) => top(p) + 0.012, YELLOW)
  }
  if (!info.canopy) return

  // ONE level for the roof, over its highest ground: a roof does not follow the paving.
  const level = Math.max(...floor.map(top)) + islandRoofM(f), eaves = info.canopy === 'mapped' ? ring : inset(ring, 0.15, make)
  const lip = inset(eaves, 0.12, make)
  cap(d.solid, eaves, () => level + 0.2, ROOF)
  cap(d.solid, eaves, () => level + 0.05, SOFFIT)
  eaves.forEach((a, i) => {
    const b = eaves[(i + 1) % eaves.length], e = lip[i], g = lip[(i + 1) % lip.length]
    d.solid.quad([a.x, a.y, level + 0.05], [b.x, b.y, level + 0.05], [b.x, b.y, level + 0.28], [a.x, a.y, level + 0.28], RIM)
    d.solid.quad([a.x, a.y, level + 0.28], [b.x, b.y, level + 0.28], [g.x, g.y, level + 0.28], [e.x, e.y, level + 0.28], RIM)
    d.solid.quad([e.x, e.y, level + 0.2], [g.x, g.y, level + 0.2], [g.x, g.y, level + 0.28], [e.x, e.y, level + 0.28], RIM)
  })
  const ribs = islandRibs(ring)
  let before: Rib | null = null
  for (const r of ribs) {
    const yaw = Math.atan2(r.across.y, r.across.x), w = Math.max(0.5, r.half - 0.25)
    d.solid.at(r.at.x, r.at.y, yaw)
    // A beam that thins to its ends, over the column; and its seam on the roof.
    for (const s of [-1, 1]) d.solid.hexa(
      [[0, -0.09, level - 0.24], [s * w, -0.06, level - 0.02], [s * w, 0.06, level - 0.02], [0, 0.09, level - 0.24]],
      [[0, -0.09, level + 0.05], [s * w, -0.06, level + 0.05], [s * w, 0.06, level + 0.05], [0, 0.09, level + 0.05]], BEAM)
    d.solid.box(-w, -0.04, level + 0.2, w, 0.04, level + 0.24, RIM)
    let at = r.at
    // The column steps aside for a board, along the platform.
    for (const k of [0, 0.8, -0.8, 1.6, -1.6]) { const q = { x: r.at.x - r.across.y * k, y: r.at.y + r.across.x * k }; if (!d.taken(q)) { at = q; break } }
    const z = top(at)
    d.solid.at(at.x, at.y, yaw)
    d.solid.post(0, 0, z - 0.1, z + 0.35, 0.2, 0.2, KERB, 12)
    d.solid.post(0, 0, z + 0.35, level - 0.2, 0.12, 0.12, COLUMN, 12)
    if (before && Math.hypot(r.at.x - before.at.x, r.at.y - before.at.y) < SPACING_M * 1.6) {
      const dx = r.at.x - before.at.x, dy = r.at.y - before.at.y, l = Math.hypot(dx, dy)
      d.solid.at(before.at.x, before.at.y, Math.atan2(dy, dx))
      d.solid.box(0, -0.1, level - 0.2, l, 0.1, level + 0.05, BEAM)
      for (const s of [-1, 1]) if (Math.min(r.half, before.half) > 1.6) d.solid.box(1, s * 1.05 - 0.05, level - 0.02, l - 1, s * 1.05 + 0.05, level + 0.04, LIGHT)
    }
    before = r
  }
  d.solid.at(0, 0, 0)
}

/** The ring drawn in by `m`; where it is too thin for that, as it was. */
export function inset(ring: V[], m: number, make: (x: number, y: number) => V): V[] {
  const r = outsetRing(ring, -m, make)
  return r.every((p) => inside(p, ring) && edgeM(p, ring) > m * 0.5) ? r : ring.map((p) => ({ ...p }))
}

function cap(o: Shape, ring: ReadonlyArray<V>, z: (p: V) => number, tone: RGB): void {
  const pts = ring.map((p) => new THREE.Vector2(p.x, p.y)), P = (i: number): P3 => [ring[i].x, ring[i].y, z(ring[i])]
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(pts, [])) o.tri(P(a), P(b), P(c), tone)
}

function band(o: Shape, outer: ReadonlyArray<V>, inner: ReadonlyArray<V>, z: (p: V) => number, tone: RGB): void {
  if (outer.length !== inner.length) return
  outer.forEach((a, i) => {
    const j = (i + 1) % outer.length, b = outer[j], c = inner[j], e = inner[i]
    o.quad([a.x, a.y, z(a)], [b.x, b.y, z(b)], [c.x, c.y, z(c)], [e.x, e.y, z(e)], tone)
  })
}
