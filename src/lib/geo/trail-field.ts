// ─── trail-field ──────────────────────────────────────────────────────────────
// Paths as a picture the ground reads. A strip of triangles over a hillside floats over
// the hollows and fights the ground for its pixels; a path a metre wide in a picture of
// three-metre texels would be a row of blobs. So a texel does not hold how far the path
// is: it holds the LINE that passes by (how far off, which way it runs), and the shader
// (trail-shader) measures each pixel to that line. The path is as sharp as the screen,
// a zigzag keeps every leg, and it lies on the ground because it is the ground.
//
// Pure: metres, x east, z south. No three.js.

import type { PlanPoint as Pt } from './ski-context-field'
import type { Trail, TrailGround, TrailRoute, TrailSet } from './trail-data'

/** A line is known this far from itself, metres. */
export const TRAIL_REACH_M = 9
/** The way walked is kept modulo this: every dash and stride divides it. */
export const TRAIL_LAP_M = 32
export const MAX_TRAIL_LOOKS = 16

/** What a class of trail looks like; the shader has one row per look. */
export interface TrailLook {
  ground: TrailGround
  way: Trail['way']
  halfM: number
  seen: number
  winterUse: Trail['winterUse']
  /** sRGB of the line that marks a named route or path; null = no line. */
  line: string | null
}

export interface TrailField {
  n: number
  cell: number
  /** Position of the first texel's corner, metres. */
  x0: number
  z0: number
  /** RGBA: distance off the line, which way it runs, metres walked, look (0 = no trail). */
  data: Uint8Array
  /** Look `i` is class `i + 1`. */
  looks: TrailLook[]
}

// No run has violet as its grade, so a ski tour beside a run is not read as one.
const HIKE = '#a8480c', TOUR = '#7a3fb5' // theme-allow-color: signs in the 3D scene
const WIDTHS = [0.45, 0.8, 1.4, 2.2]

export function trailLook(t: Trail, routes: readonly TrailRoute[]): TrailLook {
  const r = t.route === null ? null : routes[t.route]
  const halfM = WIDTHS.reduce((a, b) => (Math.abs(b - t.widthM / 2) < Math.abs(a - t.widthM / 2) ? b : a))
  const line = r ? r.color ?? (r.kind === 'ski' ? TOUR : HIKE) : t.way === 'ski' ? (t.winterUse === 'skis' ? TOUR : HIKE) : t.name && t.way !== 'track' ? HIKE : null
  return { ground: t.ground, way: t.way, halfM, seen: Math.round(t.seen * 4) / 4 || 0.25, winterUse: t.winterUse, line }
}

/** The looks a set needs, most used first; past the last one the rest take the nearest. */
export function trailLooks(set: TrailSet): { looks: TrailLook[]; of: number[] } {
  const keys = new Map<string, { look: TrailLook; n: number }>()
  const own = set.trails.map((t) => {
    const look = trailLook(t, set.routes), k = JSON.stringify(look), had = keys.get(k)
    if (had) had.n += t.line.length; else keys.set(k, { look, n: t.line.length })
    return { k, look }
  })
  const kept = [...keys].sort((a, b) => Number(!!b[1].look.line) - Number(!!a[1].look.line) || b[1].n - a[1].n).slice(0, MAX_TRAIL_LOOKS - 1)
  const looks = kept.map(([, v]) => v.look)
  const near = (l: TrailLook): number => {
    let best = 0, score = -1
    looks.forEach((o, i) => {
      const s = (o.way === l.way ? 4 : 0) + (o.line === l.line ? 3 : 0) + (o.ground === l.ground ? 2 : 0) + (o.winterUse === l.winterUse ? 2 : 0) - Math.abs(o.halfM - l.halfM)
      if (s > score) { score = s; best = i }
    })
    return best
  }
  return { looks, of: own.map(({ k, look }) => { const i = kept.findIndex(([q]) => q === k); return i >= 0 ? i : near(look) }) }
}

/** Corners taken off by a step or two and no more: a share of the leg would eat the point of a long zigzag. */
export function softLine(pts: readonly Pt[], cutM = 1.6): Pt[] {
  const out: Pt[] = [pts[0]]
  for (let k = 1; k + 1 < pts.length; k++) {
    const p = pts[k]
    for (const q of [pts[k - 1], pts[k + 1]]) {
      const len = Math.hypot(q.x - p.x, q.z - p.z), t = len > 0 ? Math.min(cutM / len, 0.3) : 0
      out.push({ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t })
    }
  }
  if (pts.length > 1) out.push(pts[pts.length - 1])
  return out
}

/** A direction as a byte: 256 to the turn. */
const turnOf = (z: number, x: number): number => Math.round((Math.atan2(z, x) / (2 * Math.PI)) * 256) & 255

export function buildTrailField(set: TrailSet, project: (lon: number, lat: number) => Pt, halfM: number, n: number): TrailField {
  const cell = (2 * halfM) / n, x0 = -halfM, z0 = -halfM
  const data = new Uint8Array(n * n * 4), best = new Map<number, number>()
  const { looks, of } = trailLooks(set)
  // Named ways last: where two run together the one with a line is the one seen.
  const order = set.trails.map((_, i) => i).filter((i) => !set.trails[i].bridge).sort((a, b) => Number(!!looks[of[a]].line) - Number(!!looks[of[b]].line))
  for (const i of order) {
    const pts = softLine(set.trails[i].line.map(([lon, lat]) => project(lon, lat))), cls = of[i] + 1, bias = looks[of[i]].line ? 0.6 : 0
    let walked = 0
    for (let k = 1; k < pts.length; k++) {
      const a = pts[k - 1], b = pts[k], dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz)
      if (len < 1e-3) continue
      const ux = dx / len, uz = dz / len, angle = turnOf(uz, ux)
      const i0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - TRAIL_REACH_M - x0) / cell)), i1 = Math.min(n - 1, Math.floor((Math.max(a.x, b.x) + TRAIL_REACH_M - x0) / cell))
      const j0 = Math.max(0, Math.floor((Math.min(a.z, b.z) - TRAIL_REACH_M - z0) / cell)), j1 = Math.min(n - 1, Math.floor((Math.max(a.z, b.z) + TRAIL_REACH_M - z0) / cell))
      // The line past its own end would run on over the grass.
      const before = k === 1 ? cell * 0.6 : Infinity, after = k === pts.length - 1 ? cell * 0.6 : Infinity
      for (let j = j0; j <= j1; j++) for (let q = i0; q <= i1; q++) {
        const px = x0 + (q + 0.5) * cell - a.x, pz = z0 + (j + 0.5) * cell - a.z
        const along = px * ux + pz * uz
        if (-along > before || along - len > after) continue
        const over = Math.max(0, -along, along - len), side = -px * uz + pz * ux
        const d = Math.hypot(over, side)
        if (d > TRAIL_REACH_M) continue
        const at = j * n + q, had = best.get(at)
        if (had !== undefined && had <= d - bias) continue
        best.set(at, d - bias)
        let off = side, way = angle
        if (over > 0 && (along < 0 ? before : after) === Infinity) {
          // Past a corner the leg does not go on: round its point, or every hairpin wore a bar across its tip.
          const past = along < 0 ? along : along - len, ex = past * ux - side * uz, ez = past * uz + side * ux, s = side < 0 ? -1 : 1
          off = s * d
          way = turnOf(-s * ex, s * ez)
        }
        data[at * 4] = Math.round(Math.max(-1, Math.min(1, off / TRAIL_REACH_M)) * 127) + 128
        data[at * 4 + 1] = way
        data[at * 4 + 2] = Math.floor((((walked + along) % TRAIL_LAP_M) + TRAIL_LAP_M) % TRAIL_LAP_M / TRAIL_LAP_M * 256) & 255
        data[at * 4 + 3] = cls
      }
      walked += len
    }
  }
  return { n, cell, x0, z0, data, looks }
}

/** Metres to the nearest trail's middle, as the shader measures it, or Infinity. */
export function trailDistanceM(f: TrailField, x: number, z: number): { d: number; look: TrailLook | null } {
  const u = (x - f.x0) / f.cell - 0.5, v = (z - f.z0) / f.cell - 0.5, i = Math.floor(u), j = Math.floor(v)
  let d = Infinity, look: TrailLook | null = null
  for (let k = 0; k < 4; k++) {
    const a = i + (k & 1), b = j + (k >> 1)
    if (a < 0 || b < 0 || a >= f.n || b >= f.n) continue
    const o = (b * f.n + a) * 4
    if (f.data[o + 3] === 0) continue
    const t = (f.data[o + 1] / 256) * 2 * Math.PI
    const cx = x - (f.x0 + (a + 0.5) * f.cell), cz = z - (f.z0 + (b + 0.5) * f.cell)
    const s = Math.abs(-cx * Math.sin(t) + cz * Math.cos(t) + ((f.data[o] - 128) / 127) * TRAIL_REACH_M)
    if (s < d) { d = s; look = f.looks[f.data[o + 3] - 1] }
  }
  return { d, look }
}
