// ─── Building conflation: OSM + Catastro + Overture → one building ───────────
// PURE and worker-safe. See T-353 §4 F2 / D-353.
//
// Matching. Two footprints are the same building when EITHER
//  - IoU ≥ IOU_MATCH (0.5): same outline traced twice, or
//  - containment ≥ CONTAIN_MATCH (0.8) of the smaller one: a cadastral part
//    inside an OSM block, an ML footprint inside a hand-traced one, or
//  - the cheap test overture-footprints already uses (centroid inside the
//    other's bbox, or centroids within DUPLICATE_RADIUS_M = 8 m) AND some real
//    overlap (containment ≥ CONTAIN_MIN, 0.3). The overlap guard keeps two
//    adjacent terraced houses — whose bboxes touch — apart.
// Areas below MIN_AREA_M2 (25 m², reused) from Overture are imagery noise.
// Overlap is computed by rasterising both rings on a shared 1 m-ish grid
// (bounded to MAX_CELLS samples), which is exact enough for a 0.5 / 0.8 cut
// and needs no polygon clipping library.
//
// Priority per attribute (first source that HAS the value wins):
//   geometry: OSM > Catastro > Overture
//   levels / use / date: Catastro > OSM > Overture
//   height: measured (any source, `heightMeasured`) > OSM tag > Catastro floors
//           × storey height > Overture > prior (left to the caller: undefined)
// The winner of each attribute is written to `prov.attrs` as an index into the
// provenance table, so the inspector can say who said what.

import type { LatLonPoint } from './osm-features'
import { Xf, type FeatureProvenance, type ProvenanceClass, type ProvAttr } from './provenance'
import { DUPLICATE_RADIUS_M, MIN_AREA_M2, ringAreaM2 } from './overture-footprints'
import { CATASTRO_MAX_FLOORS, CATASTRO_STOREY_M } from './catastro-buildings'

export const IOU_MATCH = 0.5
export const CONTAIN_MATCH = 0.8
export const CONTAIN_MIN = 0.3
const MAX_CELLS = 4096

export type ConflationSource = 'osm' | 'catastro' | 'overture'

export interface BuildingCandidate {
  id: string
  source: ConflationSource
  ring: LatLonPoint[]
  /** A height measured by the publisher (LiDAR, survey), metres. */
  heightMeasured?: number
  /** A height from a tag/attribute (OSM `height`, Overture height). */
  heightM?: number
  levels?: number
  use?: string
  date?: string
}

export interface ConflatedBuilding {
  /** Id of the candidate whose geometry won. */
  id: string
  ring: LatLonPoint[]
  heightM?: number
  /** How the height was obtained, for the inspector. */
  heightBasis?: 'measured' | 'tag' | 'levels'
  levels?: number
  use?: string
  date?: string
  /** Every candidate id fused into this building. */
  members: string[]
  prov: FeatureProvenance
}

/** Source-table index of each source, from the caller's provenance table. */
export type SourceIndex = Partial<Record<ConflationSource, number>>

const GEOMETRY_ORDER: ConflationSource[] = ['osm', 'catastro', 'overture']
const ATTR_ORDER: ConflationSource[] = ['catastro', 'osm', 'overture']

// ── Geometry helpers ──────────────────────────────────────────────────────────

interface Box { w: number; s: number; e: number; n: number; cx: number; cy: number }

function boxOf(r: ReadonlyArray<LatLonPoint>): Box {
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity, cx = 0, cy = 0
  for (const p of r) {
    if (p.lon < w) w = p.lon
    if (p.lon > e) e = p.lon
    if (p.lat < s) s = p.lat
    if (p.lat > n) n = p.lat
    cx += p.lon
    cy += p.lat
  }
  return { w, s, e, n, cx: cx / r.length, cy: cy / r.length }
}

function inside(lon: number, lat: number, r: ReadonlyArray<LatLonPoint>): boolean {
  let c = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[i], b = r[j]
    if ((a.lat > lat) !== (b.lat > lat) && lon < ((b.lon - a.lon) * (lat - a.lat)) / (b.lat - a.lat) + a.lon) c = !c
  }
  return c
}

/** Sampled areas: |A|, |B|, |A∩B| in sample counts over the union bbox. */
export function overlap(a: ReadonlyArray<LatLonPoint>, b: ReadonlyArray<LatLonPoint>): { iou: number; containSmaller: number } {
  const A = boxOf(a), B = boxOf(b)
  if (A.e < B.w || B.e < A.w || A.n < B.s || B.n < A.s) return { iou: 0, containSmaller: 0 }
  const w = Math.min(A.w, B.w), e = Math.max(A.e, B.e), s = Math.min(A.s, B.s), n = Math.max(A.n, B.n)
  const kx = 111_320 * Math.cos((((s + n) / 2) * Math.PI) / 180)
  const wm = (e - w) * kx, hm = (n - s) * 111_132
  const step = Math.max(0.5, Math.sqrt((wm * hm) / MAX_CELLS))
  const nx = Math.max(1, Math.ceil(wm / step)), ny = Math.max(1, Math.ceil(hm / step))
  let na = 0, nb = 0, nab = 0
  for (let j = 0; j < ny; j++) {
    const lat = s + ((j + 0.5) / ny) * (n - s)
    for (let i = 0; i < nx; i++) {
      const lon = w + ((i + 0.5) / nx) * (e - w)
      const ia = inside(lon, lat, a), ib = inside(lon, lat, b)
      if (ia) na++
      if (ib) nb++
      if (ia && ib) nab++
    }
  }
  const union = na + nb - nab
  const small = Math.min(na, nb)
  return { iou: union ? nab / union : 0, containSmaller: small ? nab / small : 0 }
}

/** Same building? Thresholds documented at the top of the file. */
export function sameBuilding(a: ReadonlyArray<LatLonPoint>, b: ReadonlyArray<LatLonPoint>, radiusM = DUPLICATE_RADIUS_M): boolean {
  const { iou, containSmaller } = overlap(a, b)
  if (iou >= IOU_MATCH || containSmaller >= CONTAIN_MATCH) return true
  if (containSmaller < CONTAIN_MIN) return false
  const A = boxOf(a), B = boxOf(b)
  const inBox = (p: Box, q: Box) => p.cx >= q.w && p.cx <= q.e && p.cy >= q.s && p.cy <= q.n
  if (inBox(A, B) || inBox(B, A)) return true
  const kx = 111_320 * Math.cos((A.cy * Math.PI) / 180)
  const dx = (A.cx - B.cx) * kx, dy = (A.cy - B.cy) * 111_132
  return dx * dx + dy * dy <= radiusM * radiusM
}

// ── Conflation ────────────────────────────────────────────────────────────────

function pick<T>(group: BuildingCandidate[], order: ConflationSource[], get: (c: BuildingCandidate) => T | undefined): { v: T; src: ConflationSource } | undefined {
  for (const s of order) {
    for (const c of group) {
      if (c.source !== s) continue
      const v = get(c)
      if (v !== undefined && v !== '') return { v, src: s }
    }
  }
  return undefined
}

/**
 * Resolve candidates from every source into one building each. Groups are
 * built by union-find over `sameBuilding`, so a chain OSM↔Catastro↔Overture
 * fuses even when OSM and Overture alone would not match.
 */
export function conflateBuildings(
  candidates: ReadonlyArray<BuildingCandidate>,
  sources: SourceIndex,
  storeyM = CATASTRO_STOREY_M,
): ConflatedBuilding[] {
  const cs = candidates.filter((c) => c.ring.length >= 3 && !(c.source === 'overture' && ringAreaM2(c.ring) < MIN_AREA_M2))
  const parent = cs.map((_, i) => i)
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])))
  const boxes = cs.map((c) => boxOf(c.ring))
  for (let i = 0; i < cs.length; i++) {
    for (let j = i + 1; j < cs.length; j++) {
      // Same-source footprints are distinct buildings by the publisher's word.
      if (cs[i].source === cs[j].source) continue
      const A = boxes[i], B = boxes[j]
      if (A.e < B.w || B.e < A.w || A.n < B.s || B.n < A.s) continue
      if (find(i) === find(j)) continue
      if (sameBuilding(cs[i].ring, cs[j].ring)) parent[find(i)] = find(j)
    }
  }
  const groups = new Map<number, BuildingCandidate[]>()
  cs.forEach((c, i) => {
    const r = find(i)
    const g = groups.get(r)
    if (g) g.push(c)
    else groups.set(r, [c])
  })

  const out: ConflatedBuilding[] = []
  for (const g of groups.values()) {
    const geom = pick(g, GEOMETRY_ORDER, (c) => c.ring)!
    const winner = g.find((c) => c.source === geom.src && c.ring === geom.v)!
    const attrs: Partial<Record<ProvAttr, number>> = {}
    const stamp = (a: ProvAttr, s: ConflationSource) => {
      const ix = sources[s]
      if (ix !== undefined) attrs[a] = ix
    }
    stamp('geometry', geom.src)

    const levels = pick(g, ATTR_ORDER, (c) => (c.levels && c.levels > 0 ? c.levels : undefined))
    const use = pick(g, ATTR_ORDER, (c) => c.use)
    const date = pick(g, ATTR_ORDER, (c) => c.date)
    if (levels) stamp('levels', levels.src)
    if (use) stamp('use', use.src)
    if (date) stamp('date', date.src)

    let heightM: number | undefined
    let heightBasis: ConflatedBuilding['heightBasis']
    let heightCls: ProvenanceClass = 'observed'
    const measured = pick(g, ['catastro', 'osm', 'overture'], (c) => (c.heightMeasured && c.heightMeasured > 0 ? c.heightMeasured : undefined))
    const osmTag = pick(g, ['osm'], (c) => (c.heightM && c.heightM > 0 ? c.heightM : undefined))
    const catFloors = pick(g, ['catastro'], (c) => (c.levels && c.levels > 0 && c.levels <= CATASTRO_MAX_FLOORS ? c.levels : undefined))
    const ovTag = pick(g, ['overture'], (c) => (c.heightM && c.heightM > 0 ? c.heightM : undefined))
    if (measured) { heightM = measured.v; heightBasis = 'measured'; stamp('height', measured.src) }
    else if (osmTag) { heightM = osmTag.v; heightBasis = 'tag'; stamp('height', 'osm') }
    else if (catFloors) { heightM = catFloors.v * storeyM; heightBasis = 'levels'; heightCls = 'attribute-derived'; stamp('height', 'catastro') }
    else if (ovTag) { heightM = ovTag.v; heightBasis = 'tag'; stamp('height', 'overture') }
    // else: undefined → the caller's district prior fills it ('interpolated').

    const prov: FeatureProvenance = { s: sources[geom.src] ?? 0, cls: heightCls, attrs }
    if (g.length > 1) prov.xf = Xf.Deduped
    out.push({
      id: winner.id, ring: winner.ring, heightM, heightBasis,
      levels: levels?.v, use: use?.v, date: date?.v,
      members: g.map((c) => c.id), prov,
    })
  }
  return out
}
