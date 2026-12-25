// ─── beach-shore ──────────────────────────────────────────────────────────────
// What stands behind each piece of shore, and what that does to the ground there.
//
// Three shores, told apart by what the map has just behind the line: sand, which
// goes into the water on a slope (beach-profile); grass, trees and bare rock, which
// are left as measured; and everything else, which by the sea is a built edge.
//
// A BUILT EDGE STANDS OVER THE WATER. Elevation models lose a harbour: quays a
// hundred metres wide come out at sea level, flush with the basin, with no wall to
// moor against. Nobody builds a quay the tide covers, so within a hundred metres of
// a built sea shore the ground is held at least `QUAY_M` over it. An ESTIMATE; land
// measured higher keeps its height.
//
// Pure except for the feature list it reads.

import { latLonToNormalized } from './geo-math'
import { ringTester } from './pond-carve'
import type { LatLonPoint, OsmFeature } from './osm-features'
import { shoreEdges, type P, type ShoreBody } from './shoreline'
import { BERM_FULL_M, beachProfileM } from './beach-profile'
import { FIELD_REACH_M, waterFieldSteps, type ShoreKind, type WaterField } from './water-field'
import type { Steps } from './steps'

/** How far over the sea a built edge stands at least, metres. */
export const QUAY_M = 1.3
/** Full up to the first distance from the shore, gone by the second, metres. */
const QUAY_REACH_M = [60, 115] as const

export interface LocalFrame { ox: number; oy: number; mToN: number }

const localRing = (ring: ReadonlyArray<LatLonPoint>, f: LocalFrame): P[] => ring.map((p) => {
  const n = latLonToNormalized(p.lat, p.lon)
  return { x: (n.nx - f.ox) / f.mToN, y: (n.ny - f.oy) / f.mToN }
})

/** A test for "inside any of these", boxes first. */
function anyOf(features: ReadonlyArray<OsmFeature>, at: LocalFrame): (x: number, y: number) => boolean {
  const rings = features.map((f) => {
    const r = localRing(f.ring!, at)
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (const p of r) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y) }
    return { x0, x1, y0, y1, on: ringTester(r) }
  })
  return (x, y) => rings.some((r) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1 && r.on(x, y))
}

/** What waterFieldSteps asks of the scene: the kind of land behind a shore, and what shelters it. */
export function shoreKinds(features: ReadonlyArray<OsmFeature>, at: LocalFrame): {
  kindAt: (x: number, y: number) => ShoreKind; shelters: P[][]
} {
  const areas = features.filter((f) => f.ring && f.ring.length >= 3 && f.widthM === undefined)
  const sand = anyOf(areas.filter((f) => f.kind === 'sand'), at)
  const green = anyOf(areas.filter((f) => f.kind === 'green' || f.kind === 'rock'), at)
  return {
    kindAt: (x, y) => (sand(x, y) ? 'sand' : green(x, y) ? 'natural' : 'built'),
    shelters: features.filter((f) => f.kind === 'pier' && f.ring && f.style.pierKind === 'mole')
      .map((f) => { const r = localRing(f.ring!, at); return f.widthM === undefined ? [...r, r[0]] : r }),
  }
}

/** Where the shore is sand: the ground runs into the water there, with no wall and no bank. */
export function beachShores(field: WaterField | null, at: LocalFrame): { softAt?: (nx: number, ny: number) => boolean } {
  if (!field || !field.kind.includes(1)) return {}
  const s = field.sideM / field.texels
  return {
    softAt: (nx, ny) => {
      const i = Math.floor(((nx - at.ox) / at.mToN - field.x0) / s), j = Math.floor(((ny - at.oy) / at.mToN - field.y0) / s)
      return i >= 0 && j >= 0 && i < field.texels && j < field.texels && field.kind[j * field.texels + i] === 1
    },
  }
}

/** Metres between samples of the sea's distance: it is read between them. */
const SEA_TEXELS = 256

/**
 * The ground beside the sea, corrected: beaches laid on their slope and built edges
 * held over the water. Null where the scene has no sea. `h` is what is there already.
 */
export function* shoreGroundFor(
  features: ReadonlyArray<OsmFeature>, mToN: number, centre: { nx: number; ny: number }, seaLevelM: number,
): Steps<((nx: number, ny: number, h: number) => number) | null> {
  const seas = features.filter((f) => f.kind === 'water' && f.isSea && f.ring && f.ring.length >= 3)
  if (seas.length === 0) return null
  const at: LocalFrame = { ox: centre.nx, oy: centre.ny, mToN }
  const bodies: ShoreBody[] = seas.map((f) => ({ rings: [f.ring!, ...(f.holes ?? [])].map((r) => localRing(r, at)), levelM: seaLevelM, isSea: true }))
  const tests = bodies.map((b) => b.rings.map((r) => ringTester(r as P[])))
  const wet = (x: number, y: number): boolean => tests.some(([on, ...isles]) => on(x, y) && !isles.some((i) => i(x, y)))
  const edges = shoreEdges(bodies, wet)
  yield
  const kinds = shoreKinds(features, at)
  const field = yield* waterFieldSteps({ bodies, edges, centre: { x: 0, y: 0 }, kindAt: kinds.kindAt, texels: SEA_TEXELS })
  if (!field) return null
  const onSand = anyOf(features.filter((f) => f.kind === 'sand' && f.ring && f.ring.length >= 3), at)
  const s = field.sideM / field.texels, n = field.texels, D = field.distance
  return (nx, ny, h) => {
    const x = (nx - at.ox) / mToN, y = (ny - at.oy) / mToN
    const u = (x - field.x0) / s - 0.5, v = (y - field.y0) / s - 0.5, i = Math.floor(u), j = Math.floor(v)
    if (i < 0 || j < 0 || i >= n - 1 || j >= n - 1) return h
    const f = u - i, g = v - j, k = j * n + i
    // Positive on land from here on.
    const d = -((D[k] * (1 - f) + D[k + 1] * f) * (1 - g) + (D[k + n] * (1 - f) + D[k + n + 1] * f) * g)
    if (d < -14 || d >= FIELD_REACH_M - 1) return h
    const kind = field.kind[(g < 0.5 ? j : j + 1) * n + (f < 0.5 ? i : i + 1)]
    if (kind === 1) return d < BERM_FULL_M && (d < 3 || onSand(x, y)) ? beachProfileM(d, h, seaLevelM) : h
    if (kind !== 0 || d < 0 || d >= QUAY_REACH_M[1] || h >= seaLevelM + QUAY_M || onSand(x, y)) return h
    const t = Math.max(0, Math.min(1, (d - QUAY_REACH_M[0]) / (QUAY_REACH_M[1] - QUAY_REACH_M[0])))
    return h + (seaLevelM + QUAY_M - h) * (1 - t * t * (3 - 2 * t))
  }
}
