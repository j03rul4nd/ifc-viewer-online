// ─── map-object-index ─────────────────────────────────────────────────────────
// Which thing of the map a ray meets, and what else is at the same place.
//
// The city is drawn as a few merged meshes: a triangle of the road layer cannot
// say which street it is, and testing a ray against all of them takes tens of
// milliseconds. So the question is not asked of the triangles. Every mapped
// thing is written down once as a few boxes (a stretch of road, of wall, a lamp,
// a crown) or an outline, in metres, in a plan grid, at the height the scene
// solved for it; a ray then looks only into the cells it crosses.
//
// Buildings are the exception: their form is in the mesh and district-pick
// already casts against it. Here they are only outlines, for what is around.
//
// PURE: features, solved profiles and a ground frame in; numbers out.

import type { GroundFrame } from './ground-frame'
import type { OsmFeature } from './osm-features'
import type { SolvedProfile } from './vertical-network'
import type { Steps } from './steps'
import { latLonToNormalized } from './geo-math'
import { builtThing } from './map-object-built'

/** A ray in the index's own metres: x east, y north, z up. */
export interface PlanRay { x: number; y: number; z: number; dx: number; dy: number; dz: number }
export interface PlanPoint { x: number; y: number; z: number }

/** Numbers per box: start x y z, direction x y, length, rise per metre, half width, bottom, top. */
const STRIDE = 10
const CELL_M = 32
/** A lamp seen from the air is thinner than the cursor: this much is given to it, in pixels. */
const AIM_PX = 5
/** What lies on the ground is never exactly on it: the relief is eased under streets. */
const GROUND_SLACK_M = 1.2
/** A tunnel this far under the pressed point is still "here". */
const UNDER_M = 60

/** A deck's depth and a bore's height, as they are drawn: neither is ever mapped. */
export const DECK_M = 1.2
const BORE_M = 4.5

/** What wins when several things lie on one another at the pressed point. */
const enum Rank { Post, Wall, Paint, Way, Built, Area }

export interface MapObjectIndex {
  readonly features: ReadonlyArray<OsmFeature>
  readonly boxes: Float32Array
  /** Feature of each box. */
  readonly owner: Uint32Array
  /** Boxes of a feature: from `first[i]` up to `first[i + 1]`. */
  readonly first: Uint32Array
  /** Outline features: ring in metres and the level of its top, by feature. */
  readonly areas: ReadonlyMap<number, AreaShape>
  readonly byId: ReadonlyMap<string, number>
  readonly cells: ReadonlyMap<number, ReadonlyArray<number>>
  readonly rank: Uint8Array
  /** Plan origin, normalized, and the scale. */
  readonly origin: { nx: number; ny: number }
  readonly mToN: number
  groundZ(x: number, y: number): number
}

export interface AreaShape {
  ring: Array<{ x: number; y: number }>
  holes: Array<Array<{ x: number; y: number }>>
  areaM2: number
  /** Level of the top, metres; null when it lies on the ground as the ground lies. */
  top: number | null
}

const key = (cx: number, cy: number): number => (cx + 32768) * 65536 + (cy + 32768)
/** Areas are kept in the cells as negative numbers. */
const areaRef = (feature: number): number => -1 - feature

function ringArea(r: ReadonlyArray<{ x: number; y: number }>): number {
  let a = 0
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j].x * r[i].y - r[i].x * r[j].y
  return Math.abs(a) / 2
}

export function insideRing(x: number, y: number, r: ReadonlyArray<{ x: number; y: number }>): boolean {
  let inside = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    if ((r[i].y > y) !== (r[j].y > y) && x < ((r[j].x - r[i].x) * (y - r[i].y)) / (r[j].y - r[i].y) + r[i].x) inside = !inside
  }
  return inside
}
const insideArea = (a: AreaShape, x: number, y: number): boolean => insideRing(x, y, a.ring) && !a.holes.some((h) => insideRing(x, y, h))

/** A lawn or a scree nobody named is ground, not a thing: pressing it says nothing new. */
function worthPicking(f: OsmFeature): boolean {
  if (f.kind === 'green' || f.kind === 'sand' || f.kind === 'rock') return !!f.name || !!f.style.sport
  if (f.waterJoin) return !!f.waterJoin.structure
  // The front of a shop is part of its building: that is what one presses.
  if (f.style.furniture === 'shop_front') return false
  return !!f.ring?.length || (!!f.point && f.kind !== 'road')
}

function rankOf(f: OsmFeature): Rank {
  if (f.point) return Rank.Post
  const built = builtThing(f)
  if (built) return built.form === 'line' ? Rank.Wall : Rank.Area
  if (f.kind === 'barrier') return Rank.Wall
  if (f.style.crossing) return Rank.Paint
  if ((f.kind === 'road' || f.kind === 'rail' || f.kind === 'bridge' || f.kind === 'pier') && f.widthM !== undefined) return Rank.Way
  return f.kind === 'building' || f.kind === 'pier' || f.style.railKind === 'platform' ? Rank.Built : Rank.Area
}

/** How tall a post is and how far it reaches, metres. */
export function postSize(f: OsmFeature): { h: number; r: number } {
  const built = builtThing(f)
  if (built) return built
  if (f.kind === 'tree') return { h: Math.max(3, f.height.heightM), r: Math.max(1, f.style.crownRadiusM ?? 3) }
  if (f.kind === 'signal') return { h: 3.6, r: 0.5 }
  if (f.kind === 'pier') return { h: Math.max(10, f.height.heightM), r: 4 }
  if (f.style.yard) return { h: 2, r: Math.max(0.8, Math.min(3, f.style.yard.lengthM / 2)) }
  switch (f.style.furniture) {
    case 'street_lamp': return { h: 7, r: 0.4 }
    case 'street_access': return { h: 2.6, r: 2.2 }
    case 'garage_door': return { h: f.style.garageDoor?.heightM ?? 2.6, r: (f.style.garageDoor?.widthM ?? 3) / 2 }
    case 'shelter': return { h: 3, r: 2 }
    case 'lifeguard': case 'artwork': return { h: 3.5, r: 1 }
    case 'playground': case 'beach_volleyball': return { h: 2.5, r: 1.5 }
    default: return { h: Math.max(1, f.height.heightM || 1), r: 0.6 }
  }
}

/** Untagged barriers, as street-furniture draws them. */
export const TYPICAL_BARRIER_M: Record<string, number> = {
  fence: 1.6, wall: 1.8, hedge: 1.4, retaining_wall: 2, guard_rail: 0.75, city_wall: 6, handrail: 1,
}

export interface IndexInput {
  features: ReadonlyArray<OsmFeature>
  frame: GroundFrame
  /** The vertical field, by feature id. */
  profiles?: ReadonlyMap<string, SolvedProfile> | null
  /** The site, WGS84: the index counts its metres from here. */
  at: { lat: number; lon: number }
}

/** Write the index, a few features at a time. */
export function* mapObjectIndexSteps(input: IndexInput): Steps<MapObjectIndex> {
  const { frame, profiles } = input
  const o = latLonToNormalized(input.at.lat, input.at.lon)
  const k = 1 / frame.mToN
  const groundZ = (x: number, y: number): number => frame.groundZ(o.nx + x * frame.mToN, o.ny + y * frame.mToN) * k
  const plan = (p: { lat: number; lon: number }): { x: number; y: number } => {
    const n = latLonToNormalized(p.lat, p.lon)
    return { x: (n.nx - o.nx) * k, y: (n.ny - o.ny) * k }
  }
  const features = input.features.filter(worthPicking)
  const boxes: number[] = [], owner: number[] = []
  const first = new Uint32Array(features.length + 1), rank = new Uint8Array(features.length)
  const areas = new Map<number, AreaShape>(), byId = new Map<string, number>()
  const cells = new Map<number, number[]>()
  const put = (ref: number, x0: number, y0: number, x1: number, y1: number): void => {
    const cx1 = Math.floor(x1 / CELL_M), cy1 = Math.floor(y1 / CELL_M)
    for (let cx = Math.floor(x0 / CELL_M); cx <= cx1; cx++) for (let cy = Math.floor(y0 / CELL_M); cy <= cy1; cy++) {
      const id = key(cx, cy), had = cells.get(id)
      if (had) had.push(ref); else cells.set(id, [ref])
    }
  }
  const box = (feature: number, a: PlanPoint, b: PlanPoint, half: number, low: number, high: number): void => {
    const len = Math.hypot(b.x - a.x, b.y - a.y)
    const ux = len > 1e-6 ? (b.x - a.x) / len : 1, uy = len > 1e-6 ? (b.y - a.y) / len : 0
    boxes.push(a.x, a.y, a.z, ux, uy, len, len > 1e-6 ? (b.z - a.z) / len : 0, half, low, high)
    const pad = half + 1
    put(owner.length, Math.min(a.x, b.x) - pad, Math.min(a.y, b.y) - pad, Math.max(a.x, b.x) + pad, Math.max(a.y, b.y) + pad)
    owner.push(feature)
  }

  for (let i = 0; i < features.length; i++) {
    if (i % 16 === 0) yield
    const f = features[i]
    first[i] = owner.length
    rank[i] = rankOf(f)
    byId.set(f.id, i)
    if (f.point) {
      const p = plan(f.point), z = groundZ(p.x, p.y), { h, r } = postSize(f)
      const at = { ...p, z }
      if (f.kind === 'tree') {
        box(i, at, at, 0.35, 0, h)
        const half = r * 0.75
        box(i, { x: p.x - half, y: p.y, z }, { x: p.x + half, y: p.y, z }, half, h * 0.35, h)
      } else box(i, { x: p.x - r, y: p.y, z }, { x: p.x + r, y: p.y, z }, r, 0, h)
      continue
    }
    const profile = profiles?.get(f.id)
    if (rank[i] === Rank.Way || rank[i] === Rank.Wall || rank[i] === Rank.Paint) {
      const line: PlanPoint[] = []
      if (profile && profile.points.length > 1) {
        profile.points.forEach((p, j) => line.push({ x: (p.x - o.nx) * k, y: (p.y - o.ny) * k,
          z: frame.zAtElevationM(profile.groundM[j]) * k + (profile.elevationM[j] - profile.groundM[j]) }))
      } else {
        const pts = f.ring!.map(plan)
        for (let j = 0; j < pts.length; j++) {
          const p = pts[j], q = pts[j - 1]
          const n = q && frame.hasTerrain ? Math.min(64, Math.floor(Math.hypot(p.x - q.x, p.y - q.y) / 10)) : 0
          for (let s = 1; s <= n; s++) {
            const x = q!.x + ((p.x - q!.x) * s) / (n + 1), y = q!.y + ((p.y - q!.y) * s) / (n + 1)
            line.push({ x, y, z: groundZ(x, y) })
          }
          line.push({ ...p, z: groundZ(p.x, p.y) })
        }
      }
      const wall = rank[i] === Rank.Wall, built = wall ? builtThing(f) : null
      const half = built?.r ?? Math.max(wall ? 0.15 : 0.4, (f.widthM ?? 1) / 2)
      const high = built ? built.h : wall ? f.style.barrierHeightM ?? TYPICAL_BARRIER_M[f.style.barrier ?? 'fence'] ?? 1.5 : 0.3
      const bore = f.vertical?.structure === 'tunnel'
      const low = built ? built.low : wall || bore ? 0 : profile?.structure === 'bridge' ? -DECK_M : -0.4
      for (let j = 1; j < line.length; j++) box(i, line[j - 1], line[j], half, low, bore ? BORE_M : high)
    }
  }
  first[features.length] = owner.length
  // Outlines after every line: a bridge's outline takes its level from the ways it carries.
  for (let i = 0; i < features.length; i++) {
    if (i % 16 === 0) yield
    const f = features[i]
    if (rank[i] !== Rank.Built && rank[i] !== Rank.Area) continue
    const ring = f.ring!.map(plan)
    if (ring.length < 3) continue
    let top: number | null = null
    if (f.kind === 'building' || f.kind === 'pier' || f.style.railKind === 'platform' || f.kind === 'bridge') {
      const c = ring.reduce((s, p) => ({ x: s.x + p.x / ring.length, y: s.y + p.y / ring.length }), { x: 0, y: 0 })
      const g = groundZ(c.x, c.y)
      top = f.kind === 'building' ? g + f.height.heightM
        : f.kind === 'pier' ? Math.max(g, frame.seaZ() * k + 2)
        : f.kind === 'bridge' ? deckOver(ring, boxes, owner, features, cells) ?? g + Math.max(0, f.height.minHeightM)
        : (deckOver(ring, boxes, owner, features, cells, 25) ?? g) + (f.style.platformHeightM ?? 0.55)
    }
    areas.set(i, { ring, holes: (f.holes ?? []).map((h) => h.map(plan)), areaM2: ringArea(ring), top })
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (const p of ring) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y) }
    // The sea is one polygon over the whole district: its cells are bounded, not its ring.
    const cap = 3000
    put(areaRef(i), Math.max(x0, -cap), Math.max(y0, -cap), Math.min(x1, cap), Math.min(y1, cap))
  }
  return {
    features, boxes: new Float32Array(boxes), owner: new Uint32Array(owner), first, areas, byId, cells, rank,
    origin: o, mToN: frame.mToN, groundZ,
  }
}

/** The level of the deck an outline carries: of the bridges written so far whose line runs inside it. */
function deckOver(
  ring: ReadonlyArray<{ x: number; y: number }>, boxes: ReadonlyArray<number>, owner: ReadonlyArray<number>,
  features: ReadonlyArray<OsmFeature>, cells: ReadonlyMap<number, ReadonlyArray<number>>, near = 0,
): number | null {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const p of ring) { x0 = Math.min(x0, p.x - near); x1 = Math.max(x1, p.x + near); y0 = Math.min(y0, p.y - near); y1 = Math.max(y1, p.y + near) }
  if (x1 - x0 > 2000 || y1 - y0 > 2000) return null
  let sum = 0, n = 0
  const seen = new Set<number>()
  for (let cx = Math.floor(x0 / CELL_M); cx <= Math.floor(x1 / CELL_M); cx++) for (let cy = Math.floor(y0 / CELL_M); cy <= Math.floor(y1 / CELL_M); cy++) {
    for (const b of cells.get(key(cx, cy)) ?? []) {
      if (b < 0 || seen.has(b)) continue
      seen.add(b)
      const f = features[owner[b]]
      if (f.vertical?.structure !== 'bridge' || (near && f.kind !== 'rail')) continue
      const x = boxes[b * STRIDE], y = boxes[b * STRIDE + 1]
      if (near ? x < x0 || x > x1 || y < y0 || y > y1 : !insideRing(x, y, ring)) continue
      sum += boxes[b * STRIDE + 2]; n++
    }
  }
  return n ? sum / n : null
}

/** Where a ray enters box `b`, widened by `pad`, or Infinity. */
export function enterBox(index: MapObjectIndex, b: number, r: PlanRay, padPerM: number): number {
  const B = index.boxes, k = b * STRIDE
  const ox = r.x - B[k], oy = r.y - B[k + 1]
  const ux = B[k + 3], uy = B[k + 4], len = B[k + 5], slope = B[k + 6]
  // Along, across and over the box's own floor, which may climb: a shear, so the ray stays a line.
  const s0 = ox * ux + oy * uy, ds = r.dx * ux + r.dy * uy
  const c0 = -ox * uy + oy * ux, dc = -r.dx * uy + r.dy * ux
  const h0 = r.z - B[k + 2] - slope * s0, dh = r.dz - slope * ds
  let t0 = 0, t1 = Infinity
  const pad = Math.min(1, padPerM * Math.hypot(ox, oy, r.z - B[k + 2]))
  const slab = (p: number, d: number, lo: number, hi: number): boolean => {
    if (Math.abs(d) < 1e-9) return p >= lo && p <= hi
    const a = (lo - p) / d, e = (hi - p) / d
    t0 = Math.max(t0, Math.min(a, e)); t1 = Math.min(t1, Math.max(a, e))
    return t0 <= t1
  }
  const half = B[k + 7] + pad
  return slab(s0, ds, -pad, len + pad) && slab(c0, dc, -half, half) && slab(h0, dh, B[k + 8], B[k + 9]) ? t0 : Infinity
}

/** How a plan point stands on box `b`: across it (0 the axis, 1 the border) and the level there; null when off it. */
export function overBox(index: MapObjectIndex, b: number, x: number, y: number): { across: number; z: number } | null {
  const B = index.boxes, k = b * STRIDE
  const ox = x - B[k], oy = y - B[k + 1], s = ox * B[k + 3] + oy * B[k + 4]
  if (s < -0.5 || s > B[k + 5] + 0.5) return null
  const c = Math.abs(-ox * B[k + 4] + oy * B[k + 3]) / B[k + 7]
  return c <= 1 ? { across: c, z: B[k + 2] + B[k + 6] * s } : null
}

export interface ObjectHit { feature: number; t: number; point: PlanPoint }

export interface CastOptions {
  /** Metres per pixel at one metre of distance: what "near the cursor" is. */
  pixel: number
  /** Where the ray meets the drawn ground, or Infinity. */
  ground: number
  /** A building nearer than this hides what is behind it. */
  within?: number
  /** Kinds that are on screen now. */
  shown: (f: OsmFeature) => boolean
  /** The ground is lifted or see-through: what is under it can be pressed. */
  under?: boolean
}

/** The nearest thing the ray meets that is not a building, or null. */
export function castObjects(index: MapObjectIndex, r: PlanRay, o: CastOptions): ObjectHit | null {
  const slack = Math.min(40, GROUND_SLACK_M / Math.max(0.03, Math.abs(r.dz)))
  const far = o.under ? Math.min(o.within ?? Infinity, 6000) : Math.min(o.ground + slack, o.within ?? Infinity, 6000)
  const hits: Array<{ f: number; t: number; rank: number; tie: number }> = []
  const seen = new Set<number>()
  const visit = (ref: number): void => {
    if (seen.has(ref)) return
    seen.add(ref)
    if (ref < 0) {
      const f = -1 - ref, a = index.areas.get(f)!
      const feature = index.features[f]
      if (feature.kind === 'building' || !o.shown(feature)) return
      const t = a.top === null ? o.ground : Math.abs(r.dz) > 1e-6 ? (a.top - r.z) / r.dz : Infinity
      if (!(t > 0 && t <= far) || !insideArea(a, r.x + r.dx * t, r.y + r.dy * t)) return
      hits.push({ f, t, rank: index.rank[f], tie: a.areaM2 })
      return
    }
    const f = index.owner[ref], feature = index.features[f]
    if (!o.shown(feature)) return
    const sunk = feature.vertical?.structure === 'tunnel'
    if (sunk && !o.under) return
    const t = enterBox(index, ref, r, o.pixel * AIM_PX)
    if (!(t <= far)) return
    const across = overBox(index, ref, r.x + r.dx * t, r.y + r.dy * t)?.across ?? 1
    hits.push({ f, t, rank: index.rank[f], tie: across })
  }
  // The cells under the ray, from the eye to where it meets the ground.
  const end = Number.isFinite(far) ? far : 6000
  let cx = Math.floor(r.x / CELL_M), cy = Math.floor(r.y / CELL_M)
  const sx = Math.sign(r.dx), sy = Math.sign(r.dy)
  const tx = sx ? CELL_M / Math.abs(r.dx) : Infinity, ty = sy ? CELL_M / Math.abs(r.dy) : Infinity
  let nx = sx ? ((cx + (sx > 0 ? 1 : 0)) * CELL_M - r.x) / r.dx : Infinity
  let ny = sy ? ((cy + (sy > 0 ? 1 : 0)) * CELL_M - r.y) / r.dy : Infinity
  let at = 0
  for (let guard = 0; guard < 1200 && at <= end; guard++) {
    for (const ref of index.cells.get(key(cx, cy)) ?? []) visit(ref)
    if (nx < ny) { at = nx; nx += tx; cx += sx } else { at = ny; ny += ty; cy += sy }
  }
  if (hits.length === 0) return null
  const t0 = Math.min(...hits.map((h) => h.t))
  // Things that lie on one another are met at the same place: the most particular one wins.
  const best = hits.filter((h) => h.t <= t0 + slack)
    .sort((a, b) => a.rank - b.rank || (a.rank === Rank.Way ? a.t - b.t > slack / 2 ? 1 : b.t - a.t > slack / 2 ? -1 : a.tie - b.tie : a.rank === Rank.Area ? a.tie - b.tie : a.t - b.t))[0]
  return { feature: best.f, t: best.t, point: { x: r.x + r.dx * best.t, y: r.y + r.dy * best.t, z: r.z + r.dz * best.t } }
}

/** Everything over and under a plan point, highest first: the levels of a junction, the tunnel under the square. */
export function stackAt(index: MapObjectIndex, x: number, y: number): Array<{ feature: number; z: number }> {
  const out = new Map<number, number>(), g = index.groundZ(x, y)
  for (const ref of index.cells.get(key(Math.floor(x / CELL_M), Math.floor(y / CELL_M))) ?? []) {
    if (ref < 0) {
      const f = -1 - ref, a = index.areas.get(f)!
      if (insideArea(a, x, y)) out.set(f, a.top ?? g)
      continue
    }
    const f = index.owner[ref]
    if (index.rank[f] === Rank.Post) continue
    const on = overBox(index, ref, x, y)
    if (on && on.z > g - UNDER_M && !out.has(f)) out.set(f, on.z)
  }
  return [...out].map(([feature, z]) => ({ feature, z })).sort((a, b) => b.z - a.z || index.rank[a.feature] - index.rank[b.feature])
}

/** Features whose cells lie within `reachM` of a plan point. */
export function near(index: MapObjectIndex, x: number, y: number, reachM: number): Set<number> {
  const out = new Set<number>(), r = Math.ceil(reachM / CELL_M)
  const cx = Math.floor(x / CELL_M), cy = Math.floor(y / CELL_M)
  for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
    for (const ref of index.cells.get(key(cx + i, cy + j)) ?? []) out.add(ref < 0 ? -1 - ref : index.owner[ref])
  }
  return out
}

/** A ribbon or a wall as it lies on the plan: one rectangle per stretch. It ends square, where the line ends. */
export function quadsOf(index: MapObjectIndex, feature: number): Array<Array<{ x: number; y: number }>> {
  const B = index.boxes, out: Array<Array<{ x: number; y: number }>> = []
  for (let b = index.first[feature]; b < index.first[feature + 1]; b++) {
    const k = b * STRIDE, len = B[k + 5], h = B[k + 7], ux = B[k + 3], uy = B[k + 4]
    const at = (s: number, c: number): { x: number; y: number } => ({ x: B[k] + ux * s - uy * c, y: B[k + 1] + uy * s + ux * c })
    out.push([at(0, -h), at(len, -h), at(len, h), at(0, h)])
  }
  return out
}

/** The middle line of a ribbon or a wall, with its half width; one point for a post. */
export function lineOf(index: MapObjectIndex, feature: number): { line: PlanPoint[]; half: number } {
  const B = index.boxes, line: PlanPoint[] = []
  let half = 0
  for (let b = index.first[feature]; b < index.first[feature + 1]; b++) {
    const k = b * STRIDE, len = B[k + 5]
    half = Math.max(half, B[k + 7])
    if (b === index.first[feature]) line.push({ x: B[k], y: B[k + 1], z: B[k + 2] })
    line.push({ x: B[k] + B[k + 3] * len, y: B[k + 1] + B[k + 4] * len, z: B[k + 2] + B[k + 6] * len })
  }
  return { line, half }
}
