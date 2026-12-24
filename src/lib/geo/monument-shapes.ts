// ─── monument shapes ──────────────────────────────────────────────────────────
// THINGS THAT ARE NOT BUILDINGS, drawn as what their tag says they are.
//
// `building=yes` is on the fountain in the middle of a square, on a memorial
// column and on a factory chimney, and extruding those outlines gave a block of
// flats with windows in each place. The tags state a FORM — column, obelisk,
// chimney, bell tower, water tower, monument — and each form has a simple
// silhouette everybody recognises. That silhouette, in stone and with no
// openings, is all this draws. It is a type, not a portrait: nothing here
// claims to be the surveyed shape of one monument, and where OSM has no height
// the size is estimated from the footprint and says so.
//
// PURE: a ring in metres in, a triangle soup in metres out (z up, base at 0).

import * as THREE from 'three'

export type MonumentShape =
  | 'arch' | 'column' | 'obelisk' | 'chimney' | 'tower' | 'watertower' | 'lattice' | 'lighthouse' | 'monument' | 'tank' | 'silo'

type P = readonly [number, number]

export interface MonumentSoup {
  /** xyz per vertex, metres, relative to the ring's own frame. */
  positions: number[]
  normals: number[]
  /** One multiplier of the stone tone per vertex. */
  shades: number[]
}

/** Metres below ground every solid runs, so a slope never shows its underside. */
const FOOT_M = 6

// ── Which shape ───────────────────────────────────────────────────────────────

const MASONRY_TOWERS = new Set(['bell_tower', 'campanile', 'watchtower', 'defensive', 'clock', 'minaret', 'fire_watchtower'])
const OPEN_TOWERS = new Set(['communication', 'radio', 'observation', 'telecommunication'])
const PLAIN_BUILDING = new Set(['', 'yes', 'monument', 'tower', 'column', 'obelisk', 'chimney', 'water_tower', 'fountain', 'memorial', 'statue'])

/**
 * The shape a set of tags states outright, or undefined for "a building like
 * any other". An occupied building is never a monument however historic it is:
 * a use of its own, or two or more storeys, rules it out.
 */
export function monumentShape(tags: Record<string, string> | undefined): MonumentShape | undefined {
  const t = tags ?? {}
  const building = (t['building'] ?? '').toLowerCase()
  const made = (t['man_made'] ?? '').toLowerCase()
  const historic = (t['historic'] ?? '').toLowerCase()
  const memorial = (t['memorial'] ?? '').toLowerCase()
  if (building === 'triumphal_arch' || made === 'arch') return 'arch'
  if (made === 'obelisk' || building === 'obelisk' || memorial === 'obelisk' || historic === 'obelisk') return 'obelisk'
  if (made === 'column' || building === 'column' || memorial === 'column' || historic === 'column') return 'column'
  if (made === 'chimney' || building === 'chimney') return 'chimney'
  if (made === 'lighthouse') return 'lighthouse'
  if (made === 'water_tower' || building === 'water_tower') return 'watertower'
  if (made === 'campanile') return 'tower'
  // Steel drums with nobody inside: extruded as buildings they got storeys and windows.
  if (/^(storage_tank|gasometer)$/.test(made) || building === 'storage_tank') return 'tank'
  if (made === 'silo' || building === 'silo') return 'silo'
  const towerType = (t['tower:type'] ?? '').toLowerCase().split(';')
  if (made === 'tower' || (historic === 'tower' && PLAIN_BUILDING.has(building))) {
    const iron = /iron|steel|metal/.test(`${t['building:material'] ?? ''} ${t['material'] ?? ''}`.toLowerCase())
    if (t['tower:construction'] === 'lattice' || (iron && towerType.some((k) => OPEN_TOWERS.has(k)))) return 'lattice'
    if (towerType.some((k) => MASONRY_TOWERS.has(k)) || historic === 'tower') return 'tower'
    return undefined
  }
  if (!PLAIN_BUILDING.has(building)) return undefined
  const levels = parseFloat(t['building:levels'] ?? '')
  if (Number.isFinite(levels) && levels >= 2) return undefined
  if (t['amenity'] && t['amenity'] !== 'fountain') return undefined
  // historic=monument on its own; a memorial only once it is built like one.
  if (historic === 'monument' || building === 'monument') return 'monument'
  if ((historic === 'memorial' || building === 'memorial' || building === 'statue' || t['amenity'] === 'fountain') && building !== '') return 'monument'
  return undefined
}

/** Half the width past which a "monument" is a building: a shaft is never 18 m across. */
const MONUMENT_MAX_HALF_M = 9

/**
 * `historic=monument` says a work built to remember something, and in several
 * countries it is also put on any listed palace or hall, often with
 * `building=yes` and no storeys. The outline tells them apart.
 */
export function standsAsMonument(ring: ReadonlyArray<P>): boolean {
  return inscribed(ring).r <= MONUMENT_MAX_HALF_M
}

/**
 * Height of a monument nobody measured, from the only thing the data has: how
 * wide it stands. Ratios are the ordinary proportions of each type — a column
 * is about nine diameters, a chimney twelve — clamped to believable sizes.
 */
export function estimatedMonumentHeightM(shape: MonumentShape, ring: ReadonlyArray<P>): number {
  const r = Math.max(0.3, inscribed(ring).r)
  const at = (k: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, k * r * 2))
  switch (shape) {
    case 'column': return at(9, 4, 40)
    case 'obelisk': return at(8, 4, 30)
    case 'chimney': return at(11, 12, 60)
    case 'lighthouse': return at(4, 8, 40)
    case 'tower': return at(3.6, 9, 45)
    case 'watertower': return at(2.6, 12, 40)
    case 'lattice': return at(3, 15, 80)
    case 'arch': return at(1.6, 8, 40)
    case 'monument': return at(1.35, 3, 24)
    // A big tank is flat and a small one stands up: the plate limits the height, not the width.
    case 'tank': return Math.min(18, Math.max(3, 2.2 * Math.sqrt(r * 2)))
    case 'silo': return at(3.2, 8, 35)
  }
}

// ── Plan helpers ──────────────────────────────────────────────────────────────

function insideRing(x: number, y: number, ring: ReadonlyArray<P>): boolean {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[i], [bx, by] = ring[j]
    if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit
  }
  return hit
}

function edgeDistance(x: number, y: number, ring: ReadonlyArray<P>): number {
  let best = Infinity
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[j], [bx, by] = ring[i]
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0
    best = Math.min(best, Math.hypot(ax + t * dx - x, ay + t * dy - y))
  }
  return best
}

/** Largest circle inside the outline — found on a grid, then once more finer. */
export function inscribed(ring: ReadonlyArray<P>): { x: number; y: number; r: number } {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const [x, y] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
  let best = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, r: 0 }
  const scan = (cx: number, cy: number, half: number, n: number) => {
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
      const x = cx - half + (2 * half * i) / n, y = cy - half + (2 * half * j) / n
      if (!insideRing(x, y, ring)) continue
      const r = edgeDistance(x, y, ring)
      if (r > best.r) best = { x, y, r }
    }
  }
  const half = Math.max(x1 - x0, y1 - y0) / 2
  scan(best.x, best.y, half, 12)
  scan(best.x, best.y, half / 6, 8)
  return best
}

const circle = (cx: number, cy: number, r: number, n: number): P[] =>
  Array.from({ length: n }, (_, i) => {
    const a = ((i + 0.5) / n) * Math.PI * 2
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as const
  })

const scaled = (ring: ReadonlyArray<P>, cx: number, cy: number, k: number): P[] =>
  ring.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k] as const)

// ── Solids ────────────────────────────────────────────────────────────────────

class Soup implements MonumentSoup {
  positions: number[] = []
  normals: number[] = []
  shades: number[] = []

  tri(a: number[], b: number[], c: number[], na: number[], nb: number[], nc: number[], shade: number): void {
    this.positions.push(...a, ...b, ...c)
    this.normals.push(...na, ...nb, ...nc)
    this.shades.push(shade, shade, shade)
  }

  /** Side faces between two rings of equal length, wound counter-clockwise. */
  loft(lower: ReadonlyArray<P>, z0: number, upper: ReadonlyArray<P>, z1: number, shade = 1, round = false): void {
    const n = lower.length
    const face = (i: number): number[] => {
      const j = (i + 1) % n
      const u = [lower[j][0] - lower[i][0], lower[j][1] - lower[i][1], 0]
      // An apex has no upper edge, so the slope is read from the wider ring.
      const v = [(upper[i][0] + upper[j][0] - lower[i][0] - lower[j][0]) / 2, (upper[i][1] + upper[j][1] - lower[i][1] - lower[j][1]) / 2, z1 - z0]
      const m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
      const l = Math.hypot(m[0], m[1], m[2]) || 1
      return [m[0] / l, m[1] / l, m[2] / l]
    }
    const faces = lower.map((_, i) => face(i))
    const at = (i: number): number[] => {
      const a = faces[(i + n - 1) % n], b = faces[i % n]
      const m = [a[0] + b[0], a[1] + b[1], a[2] + b[2]], l = Math.hypot(m[0], m[1], m[2]) || 1
      return [m[0] / l, m[1] / l, m[2] / l]
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      const p0 = [lower[i][0], lower[i][1], z0], p1 = [lower[j][0], lower[j][1], z0]
      const p2 = [upper[j][0], upper[j][1], z1], p3 = [upper[i][0], upper[i][1], z1]
      const n0 = round ? at(i) : faces[i], n1 = round ? at(j) : faces[i]
      this.tri(p0, p1, p2, n0, n1, n1, shade)
      if (Math.hypot(p2[0] - p3[0], p2[1] - p3[1]) > 1e-6) this.tri(p0, p2, p3, n0, n1, n0, shade)
    }
  }

  /** A level face over a ring, looking up (or down, for the lip of a cornice). */
  cap(ring: ReadonlyArray<P>, z: number, shade = 1, up = true): void {
    const pts = ring.map(([x, y]) => new THREE.Vector2(x, y))
    const nz = [0, 0, up ? 1 : -1]
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(pts, [])) {
      const A = [pts[a].x, pts[a].y, z], B = [pts[b].x, pts[b].y, z], C = [pts[c].x, pts[c].y, z]
      const ccw = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) > 0
      if (ccw === up) this.tri(A, B, C, nz, nz, nz, shade)
      else this.tri(A, C, B, nz, nz, nz, shade)
    }
  }

  /** A closed block: sides, top, and an underside when it overhangs. */
  block(lower: ReadonlyArray<P>, z0: number, z1: number, o: { upper?: ReadonlyArray<P>; shade?: number; round?: boolean; under?: boolean } = {}): void {
    const upper = o.upper ?? lower
    this.loft(lower, z0, upper, z1, o.shade ?? 1, o.round)
    this.cap(upper, z1, (o.shade ?? 1) * 0.98)
    if (o.under) this.cap(lower, z0, (o.shade ?? 1) * 0.7, false)
  }
}

/** The smallest square-on box of the ring, as half extents and axes. */
function box(ring: ReadonlyArray<P>): { x: number; y: number; ux: number; uy: number; a: number; b: number } {
  let best = { x: 0, y: 0, ux: 1, uy: 0, a: 1, b: 1 }
  let area = Infinity
  for (let i = 0; i < ring.length; i++) {
    const [px, py] = ring[i], [qx, qy] = ring[(i + 1) % ring.length]
    const l = Math.hypot(qx - px, qy - py)
    if (l < 1e-6) continue
    const ux = (qx - px) / l, uy = (qy - py) / l
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity
    for (const [x, y] of ring) {
      const u = x * ux + y * uy, v = -x * uy + y * ux
      u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v)
    }
    if ((u1 - u0) * (v1 - v0) < area - 1e-9) {
      area = (u1 - u0) * (v1 - v0)
      const u = (u0 + u1) / 2, v = (v0 + v1) / 2
      best = { x: u * ux - v * uy, y: u * uy + v * ux, ux, uy, a: (u1 - u0) / 2, b: (v1 - v0) / 2 }
    }
  }
  return best
}

const square = (b: { x: number; y: number; ux: number; uy: number }, h: number, k = h): P[] =>
  ([[-h, -k], [h, -k], [h, k], [-h, k]] as const).map(([u, v]) => [b.x + b.ux * u - b.uy * v, b.y + b.uy * u + b.ux * v] as const)

/** Round shapes: twelve sides read as a curve at any distance a map is seen from. */
const SIDES = 12

/**
 * Build one monument. `ring` is counter-clockwise, metres. `arch` is not built
 * here (building-mesh cuts its opening from the footprint's own box).
 */
export function monumentGeometry(shape: Exclude<MonumentShape, 'arch'>, ring: ReadonlyArray<P>, heightM: number): MonumentSoup {
  const s = new Soup()
  const c = inscribed(ring)
  const r = Math.max(0.25, c.r)
  const H = Math.max(1, heightM)
  const round = (k: number) => circle(c.x, c.y, r * k, SIDES)
  switch (shape) {
    case 'column': {
      const b = { x: c.x, y: c.y, ux: box(ring).ux, uy: box(ring).uy }
      s.block(square(b, r * 0.98), -FOOT_M, H * 0.05)
      s.loft(round(0.86), H * 0.05, round(0.74), H * 0.075, 0.97, true)
      s.loft(round(0.74), H * 0.075, round(0.62), H * 0.90, 1, true)
      s.loft(round(0.62), H * 0.90, round(0.90), H * 0.955, 1.02, true)
      s.block(square(b, r * 0.94), H * 0.955, H, { under: true, shade: 1.03 })
      break
    }
    case 'obelisk': {
      const f = box(ring), h = Math.min(f.a, f.b)
      s.block(square(f, h), -FOOT_M, H * 0.05)
      s.block(square(f, h * 0.76), H * 0.05, H * 0.15, { shade: 0.98 })
      s.loft(square(f, h * 0.52), H * 0.15, square(f, h * 0.34), H * 0.93)
      s.loft(square(f, h * 0.34), H * 0.93, square(f, 0), H, 1.05)
      break
    }
    case 'chimney': {
      const f = box(ring)
      s.block(square({ x: c.x, y: c.y, ux: f.ux, uy: f.uy }, r), -FOOT_M, H * 0.1)
      s.loft(round(0.86), H * 0.1, round(0.55), H * 0.95, 1, true)
      s.loft(round(0.55), H * 0.95, round(0.66), H * 0.97, 0.95, true)
      s.loft(round(0.66), H * 0.97, round(0.62), H, 0.9, true)
      s.cap(round(0.62), H, 0.35)
      break
    }
    case 'lighthouse': {
      s.block(round(1), -FOOT_M, H * 0.08, { round: true })
      s.loft(round(0.84), H * 0.08, round(0.56), H * 0.82, 1.05, true)
      s.block(round(0.8), H * 0.82, H * 0.85, { round: true, under: true })
      s.block(round(0.44), H * 0.85, H * 0.94, { round: true, shade: 0.55 })
      s.loft(round(0.52), H * 0.94, round(0), H, 0.8, true)
      break
    }
    case 'watertower': {
      s.block(round(0.74), -FOOT_M, H * 0.06, { round: true })
      s.loft(round(0.64), H * 0.06, round(0.58), H * 0.58, 0.98, true)
      s.loft(round(0.58), H * 0.58, round(1), H * 0.66, 0.92, true)
      s.loft(round(1), H * 0.66, round(1), H * 0.88, 1.02, true)
      s.loft(round(1.05), H * 0.88, round(0), H, 0.8, true)
      break
    }
    case 'tower': {
      // The outline IS the shaft; the bell stage sits on a string course and
      // carries a low pyramid. Slender ones keep the whole silhouette.
      const k = (v: number) => scaled(ring, c.x, c.y, v)
      s.block(k(1), -FOOT_M, H * 0.05)
      s.loft(k(0.93), H * 0.05, k(0.9), H * 0.72)
      s.block(k(1.0), H * 0.72, H * 0.745, { under: true, shade: 1.04 })
      s.loft(k(0.88), H * 0.745, k(0.88), H * 0.88)
      openings(s, k(0.88), H * 0.76, H * 0.86)
      s.block(k(1.0), H * 0.88, H * 0.90, { under: true, shade: 1.04 })
      s.loft(k(0.94), H * 0.90, k(0), H, 0.82)
      break
    }
    case 'lattice': {
      // Four legs that lean together and become one shaft: the profile of every
      // iron tower. Solid members, because a mesh of bars is noise at map scale.
      const f = box(ring), base = Math.min(f.a, f.b)
      const half = (t: number) => base * (0.05 + 0.95 * Math.pow(1 - t, 2.6))
      const leg = (t: number) => base * (0.045 + 0.20 * Math.pow(1 - t, 1.6))
      const stages = [0, 0.09, 0.17, 0.27, 0.36, 0.48, 0.6]
      for (const [su, sv] of [[1, 1], [-1, 1], [-1, -1], [1, -1]] as const) {
        const at = (t: number): P[] => {
          const o = Math.max(0, half(t) - leg(t) / 2), w = leg(t) / 2
          const m = { x: f.x + f.ux * o * su - f.uy * o * sv, y: f.y + f.uy * o * su + f.ux * o * sv, ux: f.ux, uy: f.uy }
          return square(m, w)
        }
        for (let i = 0; i + 1 < stages.length; i++) s.loft(at(stages[i]), i === 0 ? -FOOT_M : H * stages[i], at(stages[i + 1]), H * stages[i + 1])
      }
      for (const t of [0.17, 0.36]) s.block(square(f, half(t) * 1.12), H * t, H * (t + 0.012), { under: true, shade: 0.9 })
      s.loft(square(f, half(0.6) * 1.0), H * 0.6, square(f, half(0.9)), H * 0.9)
      s.block(square(f, half(0.9) * 1.9), H * 0.9, H * 0.912, { under: true, shade: 0.9 })
      s.loft(square(f, half(0.92) * 0.9), H * 0.912, square(f, half(1) * 0.25), H)
      break
    }
    case 'tank': {
      // Plates in courses, a wind girder under the rim, a shallow cone and its vent.
      const n = r > 12 ? 36 : r > 4 ? 24 : 14, ring = (k: number) => circle(c.x, c.y, r * k, n), courses = Math.max(2, Math.round(H / 2.4))
      for (let i = 0; i < courses; i++) s.loft(ring(1), i === 0 ? -FOOT_M : (H * i) / courses, ring(1), (H * (i + 1)) / courses, i % 2 ? 0.95 : 1, true)
      const lip = Math.min(0.03, 0.35 / r)
      s.block(ring(1 + lip), H - 0.55, H - 0.35, { round: true, under: true, shade: 0.9 })
      s.loft(ring(1), H, ring(0.12), H + r * 0.09, 0.93, true)
      s.block(ring(0.12), H + r * 0.09, H + r * 0.09 + 0.5, { round: true, shade: 0.8 })
      break
    }
    case 'silo': {
      s.loft(round(1), -FOOT_M, round(1), H * 0.92, 1, true)
      s.loft(round(1), H * 0.92, round(0.18), H * 0.985, 0.9, true)
      s.block(round(0.18), H * 0.985, H, { round: true, shade: 0.75 })
      break
    }
    case 'monument': {
      // A plinth with the surveyed outline, then tiers narrowing to a finial.
      // The outline keeps the monument's own plan; the rest says "stone, worked,
      // taller than wide" and no more.
      const plinth = Math.min(1.4, H * 0.12)
      s.block(ring, -FOOT_M, plinth * 0.5)
      s.block(scaled(ring, c.x, c.y, 0.93), plinth * 0.5, plinth, { shade: 1.03 })
      const f = box(ring)
      const b = { x: c.x, y: c.y, ux: f.ux, uy: f.uy }
      const q = r * 0.74
      const sq = (k: number) => square(b, q * k)
      const lip = (k: number, z0: number, z1: number) => s.block(sq(k), H * z0, H * z1, { under: true, shade: 1.05 })
      // Pedestal with its base and cornice, a body with a column at each corner,
      // an attic and an urn: the parts nearly every civic monument is put
      // together from, and every tier narrower than the one below it.
      s.block(sq(1.04), plinth, H * 0.10 + plinth * 0.4)
      s.loft(sq(0.94), H * 0.10, sq(0.90), H * 0.235, 0.97)
      lip(1.02, 0.235, 0.26)
      s.loft(sq(0.56), H * 0.26, sq(0.54), H * 0.60, 0.88)
      const columnAt = (su: number, sv: number, k: number): P[] => {
        const o = q * 0.66
        return circle(c.x + b.ux * o * su - b.uy * o * sv, c.y + b.uy * o * su + b.ux * o * sv, q * k, 10)
      }
      for (const [su, sv] of [[1, 1], [-1, 1], [-1, -1], [1, -1]] as const) {
        s.loft(columnAt(su, sv, 0.17), H * 0.26, columnAt(su, sv, 0.13), H * 0.285, 1.02, true)
        s.loft(columnAt(su, sv, 0.13), H * 0.285, columnAt(su, sv, 0.11), H * 0.575, 1.03, true)
        s.loft(columnAt(su, sv, 0.11), H * 0.575, columnAt(su, sv, 0.17), H * 0.60, 1.04, true)
      }
      lip(0.88, 0.60, 0.635)
      lip(0.96, 0.635, 0.655)
      s.loft(sq(0.60), H * 0.655, sq(0.50), H * 0.775, 0.96)
      lip(0.60, 0.775, 0.795)
      const urn: ReadonlyArray<readonly [number, number]> = [[0.795, 0.28], [0.83, 0.17], [0.855, 0.16], [0.89, 0.30], [0.925, 0.31], [0.945, 0.20], [1, 0]]
      for (let i = 0; i + 1 < urn.length; i++) {
        s.loft(circle(c.x, c.y, q * urn[i][1], SIDES), H * urn[i][0], circle(c.x, c.y, q * urn[i + 1][1], SIDES), H * urn[i + 1][0], 0.98, true)
      }
      break
    }
  }
  return s
}

/** A dark bell opening on each side wide enough to have one. */
function openings(s: Soup, ring: ReadonlyArray<P>, z0: number, z1: number): void {
  for (let i = 0; i < ring.length; i++) {
    const [ax, ay] = ring[i], [bx, by] = ring[(i + 1) % ring.length]
    const l = Math.hypot(bx - ax, by - ay)
    if (l < 1.8) continue
    const nx = (by - ay) / l, ny = -(bx - ax) / l
    const p = (k: number): P => [ax + (bx - ax) * k + nx * 0.04, ay + (by - ay) * k + ny * 0.04]
    const [a, b] = [p(0.34), p(0.66)]
    const n = [nx, ny, 0]
    s.tri([a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], n, n, n, 0.28)
    s.tri([a[0], a[1], z0], [b[0], b[1], z1], [a[0], a[1], z1], n, n, n, 0.28)
  }
}

/** What each form is usually made of, when nothing is tagged. */
export const MONUMENT_TONES: Readonly<Record<MonumentShape, readonly [number, number, number]>> = {
  arch: [0.70, 0.60, 0.50],
  column: [0.76, 0.72, 0.64],
  obelisk: [0.74, 0.70, 0.64],
  monument: [0.74, 0.69, 0.60],
  tower: [0.70, 0.62, 0.53],
  watertower: [0.70, 0.62, 0.54],
  chimney: [0.62, 0.47, 0.39],
  lighthouse: [0.84, 0.83, 0.80],
  lattice: [0.40, 0.36, 0.32],
  tank: [0.80, 0.80, 0.77],
  silo: [0.72, 0.72, 0.69],
}
