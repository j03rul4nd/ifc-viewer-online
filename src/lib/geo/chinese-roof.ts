// ─── chinese-roof ─────────────────────────────────────────────────────────────
// THE ROOF IS THE BUILDING. What says "a temple in China" from any distance is not a
// wall: it is a tiled roof that hangs as a curve, flat at the eaves and steep under the
// ridge, whose corners sweep up, with pale ridges drawn along every edge of it.
//
// Two shapes cover nearly all of them: the hall (four eaves, and a gable standing on the
// two short ones: xieshan) and the one that ends in a point, over a pavilion or a storey
// of a pagoda, on any number of sides. Both are a surface over a plan, so the hips, the
// ridges and the boards under the eaves all read the same height and meet.
//
// PURE: metres in, triangles out.

import { Soup, type P2, type RGB } from './building-soup'

type P3 = readonly [number, number, number]

export interface RoofTones { tile: RGB; ridge: RGB; edge: RGB; soffit: RGB; gable: RGB }

/** A rectangle in plan: its middle, the unit vector along it, half its length and half its width. */
export interface Rect { c: P2; u: P2; a: number; b: number }

export const at = (r: Rect, x: number, y: number): P2 => ({ x: r.c.x + r.u.x * x - r.u.y * y, y: r.c.y + r.u.y * x + r.u.x * y })
const mix = (a: RGB, k: number): RGB => [a[0] * k, a[1] * k, a[2] * k]

/** A ridge: a bar of tile and mortar that follows a line in space. */
export function ridgeBar(s: Soup, line: ReadonlyArray<P3>, w: number, h: number, t: RGB): void {
  for (let i = 0; i + 1 < line.length; i++) {
    const p = line[i], q = line[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1])
    if (l < 1e-3) continue
    const nx = (-(q[1] - p[1]) / l) * (w / 2), ny = ((q[0] - p[0]) / l) * (w / 2)
    const L = (a: P3, z: number): P3 => [a[0] + nx, a[1] + ny, a[2] + z], R = (a: P3, z: number): P3 => [a[0] - nx, a[1] - ny, a[2] + z]
    s.quad(R(p, -0.12), R(q, -0.12), R(q, h), R(p, h), mix(t, 0.9))
    s.quad(L(q, -0.12), L(p, -0.12), L(p, h), L(q, h), mix(t, 0.9))
    s.quad(R(p, h), R(q, h), L(q, h), L(p, h), t)
    if (i === 0) s.quad(L(p, -0.12), R(p, -0.12), R(p, h), L(p, h), mix(t, 0.8))
    if (i + 2 === line.length) s.quad(R(q, -0.12), L(q, -0.12), L(q, h), R(q, h), mix(t, 0.8))
  }
}

/** How a roof rises from its eave to its ridge, 0 to 1: gentle below, steep above. */
export const sag = (t: number): number => t * (0.56 + 0.44 * t)

export interface HallRoof {
  /** The outline of the eaves. */
  rect: Rect
  eaveM: number
  /** Eave to ridge at the middle, metres. */
  riseM: number
  /** How far the corners sweep up. */
  sweepM: number
  /** Eaves to wall. */
  overM: number
  /**
   * `xieshan`: gables standing on a skirt. `skirt`: only the lower ring, round the foot of
   * another storey. `gable`: two slopes and an end wall each, for the lesser ranges.
   */
  shape: 'xieshan' | 'skirt' | 'gable'
  /** For `skirt`: how deep it is. */
  skirtM?: number
  /** Few faces: seen from a street away. */
  plain?: boolean
  /** The eaves between two floors: narrow, so in fewer steps. */
  coarse?: boolean
}

export function hallRoof(s: Soup, r: HallRoof, t: RoofTones): void {
  const { a, b } = r.rect, gable = r.shape === 'gable'
  // Where the gable stands: this far in from the short eaves.
  const inner = r.shape === 'skirt' ? Math.min(r.skirtM ?? b * 0.4, b * 0.95) : gable ? 0 : Math.min(b * 0.6, a * 0.34)
  const R = Math.min(a, b) * 0.9, sweep = gable ? 0 : r.sweepM
  const lift = (x: number, y: number): number => {
    const cu = a - Math.abs(x), cv = b - Math.abs(y), c = Math.max(cu, cv), e = Math.min(cu, cv)
    const k = Math.max(0, 1 - c / R), d = Math.max(0, 1 - e / (R * 0.55))
    return sweep * k * k * d
  }
  // A skirt climbs in a straight line to the wall it stands against.
  const rise = (d: number): number => r.shape === 'skirt' ? r.riseM * sag(Math.min(1, d / inner)) : r.riseM * sag(Math.min(1, d / b))
  /** A point of the surface, pushed out at a corner as far as it is lifted by half. */
  const P = (x: number, y: number, dz = 0, upper = gable): P3 => {
    // Over the gables only the two long slopes are left, out to their very ends.
    const d = upper ? b - Math.abs(y) : Math.min(a - Math.abs(x), b - Math.abs(y)), l = lift(x, y)
    const p = at(r.rect, x + Math.sign(x) * l * 0.35, y + Math.sign(y) * l * 0.35)
    return [p.x, p.y, r.eaveM + rise(d) + l + dz]
  }
  const steps = r.plain ? [0, 0.4, 1] : r.coarse ? [0, 1] : [0, 0.16, 0.38, 0.68, 1]
  /** Along an edge: close together at the corners, where it bends. */
  const along = (half: number): number[] => {
    const near = r.plain || sweep === 0 ? [0] : r.coarse ? [0, 0.22, 0.6] : [0, 0.12, 0.3, 0.55, 1]
    const left = near.map((k) => -half + Math.min(k * R, half * k * 0.9))
    return [...left, ...left.map((x) => -x).reverse()]
  }
  const face = (rows: ReadonlyArray<{ d: number; half: number }>, long: boolean, sign: number, upper = gable): void => {
    for (let i = 0; i + 1 < rows.length; i++) {
      const lo = along(rows[i].half), hi = along(rows[i + 1].half)
      const q = (x: number, d: number): P3 => long ? P(x * sign, -sign * (b - d), 0, upper) : P(sign * (a - d), x * sign, 0, upper)
      for (let j = 0; j + 1 < lo.length; j++) {
        s.quad(q(lo[j], rows[i].d), q(lo[j + 1], rows[i].d), q(hi[j + 1], rows[i + 1].d), q(hi[j], rows[i + 1].d), t.tile)
      }
    }
  }
  const skirt = steps.map((k) => ({ d: inner * k, half: a - inner * k }))
  // The upper slopes stand out a little past the gable under them.
  const lip = gable ? 0.35 : 0.45, top = [0, 0.33, 0.68, 1].map((k) => ({ d: inner + (b - inner) * k, half: a - inner + lip }))
  for (const sign of [1, -1]) {
    if (inner > 0) { face(skirt, true, sign); face(skirt.map((k) => ({ d: k.d, half: b - k.d })), false, sign) }
    if (r.shape !== 'skirt') face(top, true, sign, true)
  }
  // ── The edge of the tiles, and the boards seen from under them ────────────────
  const thick = 0.24
  for (const long of gable ? [true] : [true, false]) for (const sign of [1, -1]) {
    const half = long ? a + (gable ? lip : 0) : b, xs = along(half)
    const q = (x: number, d: number, dz: number): P3 => long ? P(x * sign, -sign * (b - d), dz) : P(sign * (a - d), x * sign, dz)
    for (let j = 0; j + 1 < xs.length; j++) {
      s.quad(q(xs[j], 0, -thick), q(xs[j + 1], 0, -thick), q(xs[j + 1], 0, 0), q(xs[j], 0, 0), t.edge)
      const k = (x: number): number => Math.max(-half + r.overM, Math.min(half - r.overM, x))
      const under = (x: number): P3 => { const p = long ? at(r.rect, k(x) * sign, -sign * (b - r.overM)) : at(r.rect, sign * (a - r.overM), k(x) * sign); return [p.x, p.y, r.eaveM + rise(r.overM) * 0.6 - thick] }
      s.quad(under(xs[j]), under(xs[j + 1]), q(xs[j + 1], 0, -thick), q(xs[j], 0, -thick), t.soffit)
    }
    // Nothing shines in between the wall and the boards.
    const w = half - r.overM, z = r.eaveM + rise(r.overM) * 0.6 - thick, foot = (x: number): P2 => long ? at(r.rect, x * sign, -sign * (b - r.overM)) : at(r.rect, sign * (a - r.overM), x * sign)
    if (w > 0.1) s.wall(foot(-w), foot(w), z - 0.4, z + 0.02, t.soffit)
  }
  if (r.shape === 'skirt') {
    for (const [i, j] of CORNERS) ridgeBar(s, (r.plain ? [0, 1] : steps).map((k) => P(i * (a - inner * k), j * (b - inner * k))), 0.3, 0.26, t.ridge)
    return
  }
  // ── Gables ───────────────────────────────────────────────────────────────────
  const x0 = a - inner - 0.12
  for (const sign of [1, -1]) {
    const pts = [0, 0.33, 0.68, 1].map((k) => ({ y: (b - inner) * (1 - k), z: r.eaveM + rise(inner + (b - inner) * k) }))
    const foot = pts[0].z - (gable ? thick : 0.3)
    const g = (y: number, z: number): P3 => { const p = at(r.rect, sign * x0, y * sign); return [p.x, p.y, z] }
    for (let i = 0; i + 1 < pts.length; i++) s.quad(g(-pts[i].y, i ? pts[i].z : foot), g(pts[i].y, i ? pts[i].z : foot), g(pts[i + 1].y, pts[i + 1].z), g(-pts[i + 1].y, pts[i + 1].z), t.gable)
  }
  // ── Ridges ───────────────────────────────────────────────────────────────────
  const end = a - inner + lip - 0.1, ridgeZ = r.eaveM + r.riseM, h = Math.min(0.85, 0.35 + b * 0.05)
  const line = (r.plain ? [-1, 1] : [-1, -0.9, -0.6, 0, 0.6, 0.9, 1]).map((k): P3 => {
    const p = at(r.rect, end * k, 0)
    return [p.x, p.y, ridgeZ + (gable ? 0.25 : 0.4) * Math.abs(k) ** 5]
  })
  ridgeBar(s, line, 0.4, h, t.ridge)
  if (!r.plain) {
    // The two ends of the ridge turn up: a fish tail, or a plain curl on a lesser roof.
    for (const k of [1, -1]) {
      const tip = (x: number, z: number): P3 => { const p = at(r.rect, k * x, 0); return [p.x, p.y, ridgeZ + z] }
      const m = h * (gable ? 0.55 : 1)
      ridgeBar(s, [tip(end - 1.1 * m, h * 0.9), tip(end - 0.3 * m, h * 1.25), tip(end + 0.25 * m, h + 1.25 * m)], 0.3, 0.32 * m + 0.1, t.ridge)
    }
  }
  for (const [i, j] of CORNERS) {
    if (inner > 0) ridgeBar(s, (r.plain ? [0, 1] : steps).map((k) => P(i * (a - inner * k), j * (b - inner * k))), 0.32, 0.3, t.ridge)
    ridgeBar(s, [0, 0.33, 0.68, 1].map((k): P3 => {
      const d = inner + (b - inner) * k, p = at(r.rect, i * end, j * (b - d))
      return [p.x, p.y, r.eaveM + rise(d)]
    }), 0.34, 0.34, t.ridge)
  }
}

const CORNERS = [[1, 1], [-1, 1], [-1, -1], [1, -1]] as const

export interface PointRoof {
  /** The eaves, counter-clockwise, round `c`. */
  ring: ReadonlyArray<P2>
  c: P2
  eaveM: number
  riseM: number
  sweepM: number
  /** Up to where, 0 at the eaves and 1 at the point: a storey of a pagoda stops at its wall. */
  to?: number
  plain?: boolean
}

/** The roof that ends in a point, or its lower ring. Any number of sides. */
export function pointRoof(s: Soup, r: PointRoof, t: RoofTones): void {
  const n = r.ring.length, to = r.to ?? 1
  const rows = r.plain ? [0, 1] : to < 1 ? [0, 0.4, 1] : [0, 0.18, 0.45, 0.75, 1]
  const cols = r.plain ? [-1, 1] : [-1, -0.72, 0, 0.72, 1]
  const P = (i: number, q: number, k: number, dz = 0): P3 => {
    const a = r.ring[i], b = r.ring[(i + 1) % n], f = (q + 1) / 2, d = k * to
    const l = r.sweepM * Math.abs(q) ** 3 * (1 - k) ** 2, out = 1 - d + (l * 0.28) / Math.max(1, Math.hypot(a.x - r.c.x, a.y - r.c.y))
    return [r.c.x + (a.x + (b.x - a.x) * f - r.c.x) * out, r.c.y + (a.y + (b.y - a.y) * f - r.c.y) * out,
      r.eaveM + r.riseM * (to < 1 ? k : sag(k)) + l + dz]
  }
  for (let i = 0; i < n; i++) {
    for (let j = 0; j + 1 < cols.length; j++) {
      for (let k = 0; k + 1 < rows.length; k++) s.quad(P(i, cols[j], rows[k]), P(i, cols[j + 1], rows[k]), P(i, cols[j + 1], rows[k + 1]), P(i, cols[j], rows[k + 1]), t.tile)
      s.quad(P(i, cols[j], 0, -0.2), P(i, cols[j + 1], 0, -0.2), P(i, cols[j + 1], 0), P(i, cols[j], 0), t.edge)
      s.quad(P(i, cols[j], Math.min(1, 0.34 / to), -0.3 - r.riseM * 0.25), P(i, cols[j + 1], Math.min(1, 0.34 / to), -0.3 - r.riseM * 0.25), P(i, cols[j + 1], 0, -0.2), P(i, cols[j], 0, -0.2), t.soffit)
    }
    ridgeBar(s, rows.map((k) => P(i, -1, k * (to < 1 ? 1 : 0.97))), 0.24, 0.2, t.ridge)
  }
}

/** Something turned on a lathe: a finial, the mast of a pagoda with its rings. */
export function lathe(s: Soup, c: P2, profile: ReadonlyArray<readonly [r: number, z: number]>, t: RGB, sides = 8): void {
  for (let i = 0; i + 1 < profile.length; i++) for (let k = 0; k < sides; k++) {
    const p = (j: number, m: number): P3 => { const w = ((k + m) / sides) * Math.PI * 2; return [c.x + Math.cos(w) * profile[j][0], c.y + Math.sin(w) * profile[j][0], profile[j][1]] }
    s.quad(p(i, 0), p(i, 1), p(i + 1, 1), p(i + 1, 0), t)
  }
}
