// ─── japanese-kit ─────────────────────────────────────────────────────────────
// THE PARTS A SHRINE OR A TEMPLE IS PUT TOGETHER FROM: a roof that hangs well
// past its walls and turns up at the corners, posts and beams in bays, a floor
// off the ground with a railing round it, steps, lanterns, the gateway of two
// posts and two beams.
//
// A frame of its own: x to the right and y away from whoever stands in front,
// metres, z up from the ground. The visitor is at −y. `japanese-halls` puts
// whole buildings together and turns them to where they look.
//
// PURE: numbers in, triangles out (building-soup).

import { Soup, type P2, type RGB } from './building-soup'

export type P3 = readonly [number, number, number]

/** Paints and materials, as the light they give back (linear). */
export const TONE = {
  vermilion: [0.46, 0.062, 0.030], vermilionDark: [0.30, 0.045, 0.028],
  timber: [0.150, 0.092, 0.056], timberDark: [0.115, 0.074, 0.050], timberPale: [0.33, 0.235, 0.145],
  plaster: [0.74, 0.71, 0.63], lattice: [0.052, 0.150, 0.098], board: [0.225, 0.140, 0.082],
  tile: [0.112, 0.120, 0.132], tilePale: [0.150, 0.158, 0.168], copper: [0.185, 0.330, 0.262], bark: [0.150, 0.112, 0.088],
  gold: [0.56, 0.37, 0.10], bronze: [0.105, 0.135, 0.105], black: [0.070, 0.066, 0.062],
  stone: [0.400, 0.390, 0.365], stoneDark: [0.270, 0.262, 0.245], concrete: [0.47, 0.46, 0.44],
  /** Dark enough for the facade light to put a lamp behind it at night (facade-shader). */
  inside: [0.026, 0.017, 0.011],
} as const satisfies Record<string, RGB>

const mul = (t: RGB, k: number): RGB => [t[0] * k, t[1] * k, t[2] * k]

export class Kit extends Soup {
  /** Metres along the eave and up the slope, two a vertex, of what is roof: its tiles are drawn per pixel (store-skin-shader). Not a number elsewhere. */
  uv: number[] = []
  /** Fill up for what is not roof. */
  pad(): void { const n = (this.pos.length / 3) * 2; while (this.uv.length < n) this.uv.push(NaN) }
  /** A triangle of a roof. */
  cover(p: readonly [P3, P3, P3], n: readonly [P3, P3, P3], t: RGB, uv: readonly [number, number, number, number, number, number]): void { this.pad(); this.smooth(p[0], p[1], p[2], n[0], n[1], n[2], t); this.uv.push(...uv) }
  /** A triangle whose corners have a light of their own: what makes a curve of a few faces round. */
  smooth(a: P3, b: P3, c: P3, na: P3, nb: P3, nc: P3, t: RGB): void {
    this.pos.push(...a, ...b, ...c); this.nor.push(...na, ...nb, ...nc); this.col.push(...t, ...t, ...t)
  }
  /** Seen from both sides, for what is a hand thick or less. */
  leaf(a: P3, b: P3, c: P3, d: P3, t: RGB): void { this.quad(a, b, c, d, t); this.quad(d, c, b, a, t) }

  /** A squared timber from `a` to `b`: `w` across, `h` tall. With its ends. */
  bar(a: P3, b: P3, w: number, h: number, t: RGB, end = t): void {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(d[0], d[1], d[2])
    if (l < 1e-4) return
    const e = [d[0] / l, d[1] / l, d[2] / l], flat = Math.hypot(e[0], e[1])
    const s = flat > 1e-3 ? [e[1] / flat, -e[0] / flat, 0] : [1, 0, 0]
    const u = [s[1] * e[2] - s[2] * e[1], s[2] * e[0] - s[0] * e[2], s[0] * e[1] - s[1] * e[0]]
    const at = (p: P3, i: number, j: number): P3 => [p[0] + (s[0] * w * i + u[0] * h * j) / 2, p[1] + (s[1] * w * i + u[1] * h * j) / 2, p[2] + (s[2] * w * i + u[2] * h * j) / 2]
    const k = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const
    for (let i = 0; i < 4; i++) {
      const [p, q] = [k[i], k[(i + 1) % 4]]
      this.quad(at(b, p[0], p[1]), at(a, p[0], p[1]), at(a, q[0], q[1]), at(b, q[0], q[1]), t)
    }
    this.quad(at(a, -1, -1), at(a, -1, 1), at(a, 1, 1), at(a, 1, -1), end)
    this.quad(at(b, -1, -1), at(b, 1, -1), at(b, 1, 1), at(b, -1, 1), end)
  }

  /** A box with its underside: what is looked at from below. */
  beam(x: number, y: number, hx: number, hy: number, z0: number, z1: number, t: RGB): void {
    this.box({ x, y }, { x: 1, y: 0 }, hx, hy, z0, z1, t)
    this.quad([x - hx, y - hy, z0], [x - hx, y + hy, z0], [x + hx, y + hy, z0], [x + hx, y - hy, z0], mul(t, 0.8))
  }

  /** Something turned or many-sided: radii at the foot and at the top, `n` sides. */
  drum(x: number, y: number, r0: number, r1: number, z0: number, z1: number, n: number, t: RGB, round = true, lid = true, x1 = x, y1 = y): void {
    const slope = (r0 - r1) / Math.max(1e-3, z1 - z0), k = Math.hypot(1, slope), turn = round ? 0 : Math.PI / n
    const at = (i: number): [number, number] => [Math.cos((i / n) * 2 * Math.PI + turn), Math.sin((i / n) * 2 * Math.PI + turn)]
    for (let i = 0; i < n; i++) {
      const [c0, s0] = at(i), [c1, s1] = at(i + 1), m = round ? null : Math.hypot(c0 + c1, s0 + s1)
      const n0: P3 = m ? [(c0 + c1) / m / k, (s0 + s1) / m / k, slope / k] : [c0 / k, s0 / k, slope / k]
      const n1: P3 = m ? n0 : [c1 / k, s1 / k, slope / k]
      const a: P3 = [x + c0 * r0, y + s0 * r0, z0], b: P3 = [x + c1 * r0, y + s1 * r0, z0], c: P3 = [x1 + c1 * r1, y1 + s1 * r1, z1], d: P3 = [x1 + c0 * r1, y1 + s0 * r1, z1]
      if (r0 > 1e-3) this.smooth(a, b, c, n0, n1, n1, t)
      if (r1 > 1e-3) { this.smooth(a, c, d, n0, n1, n0, t); if (lid) this.tri(d, c, [x1, y1, z1], [0, 0, 1], t) }
    }
  }
}

/** Put a finished piece where it stands: middle, and the bearing-free direction its front looks to. */
export function place<T extends Soup>(s: T, at: P2, front: P2): T {
  const v = { x: -front.x, y: -front.y }, u = { x: v.y, y: -v.x }
  const turn = (a: number[], ox: number, oy: number): void => {
    for (let i = 0; i < a.length; i += 3) {
      const x = a[i], y = a[i + 1]
      a[i] = ox + u.x * x + v.x * y; a[i + 1] = oy + u.y * x + v.y * y
    }
  }
  turn(s.pos, at.x, at.y); turn(s.nor, 0, 0)
  return s
}

// ── Roofs ─────────────────────────────────────────────────────────────────────

/** `irimoya` hips below and a gable above; `hip`, `tent` (to a point), `gable`; `skirt` a ring of roof round a storey. */
export type RoofKind = 'irimoya' | 'hip' | 'tent' | 'gable' | 'skirt'

export interface RoofSpec {
  kind: RoofKind
  /** Half sizes at the eaves; the ridge runs along x, so `a` is the long one. */
  a: number; b: number
  /** The eave, and how far over it the ridge is (for a skirt: were it to close). */
  z: number; rise: number
  /** How far up the corners turn. */
  lift: number
  /** How far a skirt, or the hips of an irimoya, go in. */
  s: number
  /** Half sizes of what stands under it: the soffit ends there. */
  wa: number; wb: number
  tone: RGB; edge: RGB; under: RGB; gable: RGB; ridge: RGB
  /** Rafters, ridges down the slopes, ornament. */
  fine: boolean
}

/** The curve of the slope: gentle at the eaves, steep at the ridge. */
const bend = (t: number): number => t * (0.64 + 0.36 * t)
const steep = (t: number): number => 0.64 + 0.72 * t
const turnUp = (x: number): number => Math.max(0, (Math.abs(x) - 0.42) / 0.58) ** 2.3
const ALONG = [-1, -0.88, -0.72, -0.5, 0, 0.5, 0.72, 0.88, 1]

/** Height of the slope `t` of the way in from the eave to the ridge. */
export const slopeAt = (r: Pick<RoofSpec, 'z' | 'rise'>, t: number): number => r.z + r.rise * bend(t)

export function roof(out: Kit, r: RoofSpec): void {
  const { a, b } = r, hips = r.kind === 'gable' ? 0 : r.kind === 'hip' || r.kind === 'tent' ? 1 : Math.min(0.92, r.s / b)
  const z = (t: number): number => slopeAt(r, t), lift = (x: number, t: number): number => r.lift * turnUp(x) * Math.max(0, 1 - t / Math.max(hips, 0.01)) ** 1.5
  const along = r.lift > 0.02 ? ALONG : [-1, 1]
  /** Metres of slope from the eave. */
  const run3 = (t: number): number => Math.hypot(b * t, z(t) - r.z)
  // The four sides below the gable: a strip per row, the corners lifted.
  if (hips > 0) {
    const rows = Math.max(2, Math.round((r.fine ? 6 : 3) * Math.min(1, hips + 0.25)))
    for (const side of [0, 1, 2, 3]) {
      const long = side % 2 === 0, run = long ? a : b, sign = side < 2 ? 1 : -1
      // Long sides look at ∓y, the ends at ±x. `x` goes from left to right as seen from outside.
      const at = (x: number, t: number): P3 => {
        const o = x * Math.max(0, run - b * t), d = (long ? b : a) - b * t, h = z(t) + lift(x, t)
        return long ? [sign * o, -sign * d, h] : [sign * d, sign * o, h]
      }
      for (let j = 0; j < rows; j++) {
        const t0 = (j / rows) * hips, t1 = ((j + 1) / rows) * hips
        const nn = (t: number): P3 => { const s = (r.rise * steep(t)) / b, l = Math.hypot(1, s); return long ? [0, (-sign * s) / l, 1 / l] : [(sign * s) / l, 0, 1 / l] }
        const n0 = nn(t0), n1 = nn(t1)
        for (let i = 0; i < along.length - 1; i++) {
          const p = at(along[i], t0), q = at(along[i + 1], t0), v = at(along[i + 1], t1), w = at(along[i], t1)
          const k = long ? 0 : 1, s0 = run3(t0), s1 = run3(t1)
          out.cover([p, q, v], [n0, n0, n1], r.tone, [p[k], s0, q[k], s0, v[k], s1])
          if (Math.abs(v[0] - w[0]) + Math.abs(v[1] - w[1]) > 1e-3) out.cover([p, v, w], [n0, n1, n1], r.tone, [p[k], s0, v[k], s1, w[k], s1])
        }
      }
    }
  }
  // The slopes over it, straight along, past the gable wall.
  const over = r.kind === 'irimoya' ? Math.min(0.9, 0.12 + b * 0.05) : 0, g = a - b * hips + (r.kind === 'gable' ? 0 : over), wall = r.kind === 'gable' ? Math.max(r.wa, a - Math.max(0.35, (a - r.wa))) : a - b * hips
  if (r.kind === 'irimoya' || r.kind === 'gable') {
    const rows = r.fine ? 5 : 3, thick = 0.10 + b * 0.022, board = Math.min(0.75, 0.16 + b * 0.04)
    const step = (j: number): number => hips + ((1 - hips) * j) / rows
    for (let j = 0; j < rows; j++) {
      const t0 = step(j), t1 = step(j + 1), y0 = b * (1 - t0), y1 = b * (1 - t1), z0 = z(t0), z1 = z(t1)
      const g0 = (r.rise * steep(t0)) / b, g1 = (r.rise * steep(t1)) / b, l0 = Math.hypot(1, g0), l1 = Math.hypot(1, g1)
      for (const f of [1, -1]) {
        const n0: P3 = [0, (-f * g0) / l0, 1 / l0], n1: P3 = [0, (-f * g1) / l1, 1 / l1]
        const p: P3 = [-f * g, -f * y0, z0], q: P3 = [f * g, -f * y0, z0], v: P3 = [f * g, -f * y1, z1], w: P3 = [-f * g, -f * y1, z1]
        const s0 = run3(t0), s1 = run3(t1)
        out.cover([p, q, v], [n0, n0, n1], r.tone, [p[0], s0, q[0], s0, v[0], s1]); out.cover([p, v, w], [n0, n1, n1], r.tone, [p[0], s0, v[0], s1, w[0], s1])
        // The board that closes the verge, and the wall set back behind it.
        for (const e of [1, -1]) {
          const A: P3 = [e * g, -f * y0, z0], B: P3 = [e * g, -f * y1, z1], A0: P3 = [e * g, -f * y0, z0 - board], B0: P3 = [e * g, -f * y1, z1 - board]
          if (e * f > 0) out.quad(A0, B0, B, A, r.edge); else out.quad(B0, A0, A, B, r.edge)
          const C: P3 = [e * wall, -f * y0, z0 - board], D: P3 = [e * wall, -f * y1, z1 - board]
          if (e * f > 0) out.quad(A0, C, D, B0, r.under); else out.quad(B0, D, C, A0, r.under)
        }
      }
      for (const e of [1, -1]) {
        const base = j === 0 && r.kind === 'gable' ? z0 - thick : z0
        out.quad([e * wall, -e * y0, base], [e * wall, e * y0, base], [e * wall, e * y1, z1], [e * wall, -e * y1, z1], r.gable)
      }
    }
    if (r.fine && b > 2.2) for (const e of [1, -1]) {
      // The pendant under the peak, and a tie across the gable.
      const k = Math.min(1.5, b * 0.09), x = e * (g + 0.05), top = z(1) - board * 0.4
      const d: P3[] = [[x, 0, top - k * 1.9], [x, e * k * 0.55, top - k * 0.9], [x, 0, top], [x, -e * k * 0.55, top - k * 0.9]]
      out.quad(d[0], d[1], d[2], d[3], r.edge === TONE.vermilion ? TONE.gold : mul(r.edge, 1.5))
      const t = hips + (1 - hips) * 0.38
      out.bar([e * (wall + 0.06), -b * (1 - t), z(t) - board], [e * (wall + 0.06), b * (1 - t), z(t) - board], 0.16, 0.22 + b * 0.012, r.edge)
      out.bar([e * (wall + 0.06), 0, z(t) - board], [e * (wall + 0.06), 0, z(1) - board], 0.16, 0.22 + b * 0.012, r.edge)
    }
  }
  eaves(out, r, hips, along, z(0), lift)
  ridges(out, r, hips, g, z, lift)
}

/** The edge of the roof and what one sees of it from the ground: rafter ends, and rafters to the wall. */
function eaves(out: Kit, r: RoofSpec, hips: number, along: number[], z0: number, lift: (x: number, t: number) => number): void {
  const thick = 0.12 + Math.min(r.b, 12) * 0.028, inner = z0 - thick + Math.min(0.9, Math.max(r.a - r.wa, r.b - r.wb) * 0.24)
  for (const side of [0, 1, 2, 3]) {
    const long = side % 2 === 0, sign = side < 2 ? 1 : -1
    if (!long && hips === 0) continue
    const at = (x: number, h: number, k: 0 | 1): P3 => {
      const o = x * (long ? (k ? r.wa : r.a) : (k ? r.wb : r.b)), d = long ? (k ? r.wb : r.b) : (k ? r.wa : r.a)
      return long ? [sign * o, -sign * d, h] : [sign * d, sign * o, h]
    }
    const top = (x: number): number => z0 + (hips > 0 ? lift(x, 0) : 0)
    for (let i = 0; i < along.length - 1; i++) {
      const [x0, x1] = [along[i], along[i + 1]]
      out.quad(at(x0, top(x0) - thick, 0), at(x1, top(x1) - thick, 0), at(x1, top(x1) - thick * 0.42, 0), at(x0, top(x0) - thick * 0.42, 0), r.edge)
      out.quad(at(x0, top(x0) - thick * 0.42, 0), at(x1, top(x1) - thick * 0.42, 0), at(x1, top(x1), 0), at(x0, top(x0), 0), mul(r.tone, 0.8))
    }
    const len = 2 * (long ? r.a : r.b), n = r.fine ? Math.max(8, Math.min(56, Math.round(len / 0.5))) * 2 : along.length - 1
    for (let i = 0; i < n; i++) {
      const x0 = r.fine ? -1 + (2 * i) / n : along[i], x1 = r.fine ? -1 + (2 * (i + 1)) / n : along[i + 1]
      out.quad(at(x1, top(x1) - thick, 0), at(x0, top(x0) - thick, 0), at(x0, inner, 1), at(x1, inner, 1), r.fine ? (i % 2 ? r.under : mul(r.under, 0.55)) : mul(r.under, 0.78))
    }
  }
}

/** A round of tiles along a line of points: two cheeks and a top. */
function rib(out: Kit, line: P3[], w: number, h: number, t: RGB): void {
  for (let i = 0; i < line.length - 1; i++) {
    const p = line[i], q = line[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, n = [((q[1] - p[1]) / l) * w / 2, (-(q[0] - p[0]) / l) * w / 2]
    const pt = (o: P3, k: number, up: number): P3 => [o[0] + n[0] * k, o[1] + n[1] * k, o[2] + up]
    out.quad(pt(p, 1, -0.06), pt(q, 1, -0.06), pt(q, 1, h), pt(p, 1, h), t)
    out.quad(pt(q, -1, -0.06), pt(p, -1, -0.06), pt(p, -1, h), pt(q, -1, h), t)
    out.quad(pt(p, 1, h), pt(q, 1, h), pt(q, -1, h), pt(p, -1, h), mul(t, 1.15))
  }
  const a = line[0], b = line[1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [((b[1] - a[1]) / l) * w / 2, (-(b[0] - a[0]) / l) * w / 2]
  out.quad([a[0] - n[0], a[1] - n[1], a[2] - 0.06], [a[0] + n[0], a[1] + n[1], a[2] - 0.06], [a[0] + n[0], a[1] + n[1], a[2] + h], [a[0] - n[0], a[1] - n[1], a[2] + h], mul(t, 1.3))
}

function ridges(out: Kit, r: RoofSpec, hips: number, g: number, z: (t: number) => number, lift: (x: number, t: number) => number): void {
  const w = 0.13 + Math.min(r.b, 14) * 0.036, h = 0.06 + Math.min(r.b, 14) * 0.036, x0 = r.kind === 'hip' ? r.a - r.b : g
  if (r.kind !== 'skirt' && x0 > 0.2) {
    const top = z(1), n = r.fine ? 4 : 1, H = h * 2.1
    const line: P3[] = Array.from({ length: n * 2 + 1 }, (_, i) => { const x = i / n - 1; return [x * (x0 + 0.04), 0, top + H * 0.22 * Math.abs(x) ** 3] })
    rib(out, line, w * 1.3, H, r.ridge); rib(out, [line[line.length - 1], line[line.length - 2]], w * 1.3, H, r.ridge)
    if (r.fine) for (const e of [1, -1]) out.box({ x: e * (x0 + 0.02), y: 0 }, { x: 1, y: 0 }, w * 0.35, w * 1.05, top - H * 0.3, top + H * 1.6, mul(r.ridge, 0.9))
  }
  if (!r.fine) return
  if (hips > 0) for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
    const n = 4, line: P3[] = Array.from({ length: n + 1 }, (_, k) => { const t = 0.015 + ((hips - 0.015) * k) / n; return [i * (r.a - r.b * t), j * (r.b - r.b * t), z(t) + lift(1, t)] })
    rib(out, line, w * 0.85, h * 1.05, r.ridge)
  }
  if (r.kind === 'irimoya' && r.b > 2.5) for (const i of [1, -1]) for (const j of [1, -1]) {
    const n = 3, x = i * (g - w * 1.2), line: P3[] = Array.from({ length: n + 1 }, (_, k) => { const t = hips * 0.72 + (1 - hips * 0.72) * (k / n); return [x, j * r.b * (1 - t), z(t)] })
    rib(out, line, w * 0.85, h, r.ridge)
  }
}

/** Forked finials and the billets across the ridge: only the shrines of the older kinds have them. */
export function finials(out: Kit, half: number, top: number, size: number, t: RGB): void {
  const h = 0.55 + size * 0.17, thin = 0.07 + size * 0.012
  for (const e of [1, -1]) for (const s of [1, -1]) {
    const x = e * (half - size * 0.09) + s * thin * 0.55
    out.bar([x, s * h * 0.62, top - h * 0.45], [x, -s * h * 0.72, top + h * 1.0], thin, thin * 2.6, t, TONE.gold)
  }
  const n = Math.max(3, Math.min(9, 2 * Math.round(half / 1.7) + 1))
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * ((2 * half * 0.72) / n)
    out.bar([x, -h * 0.5, top + size * 0.09 + 0.12], [x, h * 0.5, top + size * 0.09 + 0.12], thin * 2.1, thin * 2.1, t, TONE.gold)
  }
}

// ── Things that stand by themselves ───────────────────────────────────────────

export interface ToriiSpec {
  /** Between the middles of the two posts, metres. */
  span: number
  heightM?: number
  /** Curved lintels and a tablet, or straight round logs. */
  kind: 'myojin' | 'shinmei'
  paint: 'vermilion' | 'stone' | 'timber' | 'bronze'
}

/** Typical, from the many: about as high as it is wide, a little more when small. */
export const toriiHeightM = (span: number): number => Math.min(24, span * (span < 3 ? 1.22 : 1.06) + 0.25)

export function torii(t: ToriiSpec): Kit {
  const out = new Kit(), s = t.span / 2, H = t.heightM ?? toriiHeightM(t.span), r = Math.max(0.07, t.span * (t.paint === 'stone' ? 0.052 : 0.046))
  const body: RGB = t.paint === 'vermilion' ? TONE.vermilion : t.paint === 'stone' ? TONE.stone : t.paint === 'bronze' ? TONE.bronze : TONE.timberPale
  const cap: RGB = t.paint === 'vermilion' ? TONE.black : t.paint === 'timber' ? TONE.timber : mul(body, 0.88), sides = t.span > 6 ? 14 : 10
  const curved = t.kind === 'myojin', lean = curved ? H * 0.035 : H * 0.012, under = H - r * (curved ? 3.7 : 2.1)
  for (const e of [1, -1]) {
    out.drum(e * s, 0, r, r * 0.92, -0.6, under, sides, body, true, false, e * (s - lean), 0)
    if (curved) {
      out.drum(e * s, 0, r * 1.55, r * 1.38, -0.5, r * 1.1, sides, t.paint === 'vermilion' ? TONE.black : TONE.stoneDark)
      out.drum(e * (s - lean), 0, r * 1.22, r * 1.3, under - r * 0.42, under, sides, cap === TONE.black ? cap : body)
    } else out.drum(e * s, 0, r * 1.7, r * 1.6, -0.5, 0.14, sides, TONE.stone)
  }
  const reach = s + t.span * (curved ? 0.27 : 0.2), n = curved ? 8 : 1
  // One beam over another, both turned up at the ends; the ends are cut on the slant.
  const lintel = (half: number, z0: number, tall: number, deep: number, tone: RGB, curve: number): void => {
    const at = (i: number): { x: number; z: number } => { const k = i / n; return { x: k * half, z: z0 + curve * Math.max(0, (Math.abs(k) - 0.25) / 0.75) ** 2 } }
    for (let i = -n; i < n; i++) {
      const p = at(i), q = at(i + 1), d = deep / 2, D = d * 1.12
      out.quad([p.x, -d, p.z], [q.x, -d, q.z], [q.x, -D, q.z + tall], [p.x, -D, p.z + tall], tone)
      out.quad([q.x, d, q.z], [p.x, d, p.z], [p.x, D, p.z + tall], [q.x, D, q.z + tall], tone)
      out.quad([p.x, -D, p.z + tall], [q.x, -D, q.z + tall], [q.x, D, q.z + tall], [p.x, D, p.z + tall], tone)
      out.quad([p.x, d, p.z], [q.x, d, q.z], [q.x, -d, q.z], [p.x, -d, p.z], mul(tone, 0.8))
    }
    for (const e of [1, -1]) { const p = at(e * n), d = deep / 2, D = d * 1.12; out.quad([p.x, -e * d, p.z], [p.x, e * d, p.z], [p.x + e * tall * 0.3, e * D, p.z + tall], [p.x + e * tall * 0.3, -e * D, p.z + tall], tone) }
  }
  const nuki = under - H * (curved ? 0.155 : 0.17)
  if (curved) {
    lintel(reach * 0.955, under, r * 1.75, r * 1.75, body, H * 0.040)
    lintel(reach, under + r * 1.75, r * 1.35, r * 2.35, cap, H * 0.044)
    out.beam(0, 0, s + t.span * 0.13, r * 0.42, nuki - r * 0.85, nuki + r * 0.85, body)
    // The tablet over the way in. Blank: what it says is the shrine's own.
    const w = r * 1.5
    out.beam(0, 0, w * 0.4, r * 0.4, nuki + r * 0.85, under, body)
    out.box({ x: 0, y: -r * 0.75 }, { x: 1, y: 0 }, w, r * 0.22, nuki + r * 1.0, under - r * 0.1, cap)
    out.box({ x: 0, y: -r * 0.95 }, { x: 1, y: 0 }, w * 0.62, r * 0.08, nuki + r * 1.35, under - r * 0.5, TONE.gold)
  } else {
    const log = (z: number, half: number, k: number): void => {
      const m = 10
      for (let i = 0; i < m; i++) {
        const [p, q] = [i, i + 1].map((j) => { const f = (j / m) * 2 * Math.PI; return [Math.cos(f), Math.sin(f)] as const })
        out.smooth([-half, p[0] * k, z + p[1] * k], [half, q[0] * k, z + q[1] * k], [half, p[0] * k, z + p[1] * k], [0, p[0], p[1]], [0, q[0], q[1]], [0, p[0], p[1]], body)
        out.smooth([-half, p[0] * k, z + p[1] * k], [-half, q[0] * k, z + q[1] * k], [half, q[0] * k, z + q[1] * k], [0, p[0], p[1]], [0, q[0], q[1]], [0, q[0], q[1]], body)
        for (const e of [1, -1]) out.tri([e * half, 0, z], e > 0 ? [half, p[0] * k, z + p[1] * k] : [-half, q[0] * k, z + q[1] * k], e > 0 ? [half, q[0] * k, z + q[1] * k] : [-half, p[0] * k, z + p[1] * k], [e, 0, 0], mul(body, 1.15))
      }
    }
    log(under + r * 0.95, reach, r * 1.06)
    out.beam(0, 0, s - r * 0.6, r * 0.42, nuki - r * 0.8, nuki + r * 0.8, body)
  }
  return out
}

/** A stone lantern: foot, shaft, a box for the flame, a roof and its bud. */
export function lantern(h: number, tone: RGB = TONE.stone): Kit {
  const out = new Kit(), k = h / 2.2, d = (r0: number, r1: number, z0: number, z1: number, t: RGB = tone, n = 6): void => out.drum(0, 0, r0 * k, r1 * k, z0 * k, z1 * k, n, t, n > 6)
  d(0.46, 0.44, -0.3, 0.14); d(0.34, 0.24, 0.14, 0.32)
  d(0.155, 0.145, 0.32, 1.16, tone, 8)
  d(0.17, 0.37, 1.16, 1.32); d(0.37, 0.37, 1.32, 1.40)
  d(0.225, 0.225, 1.40, 1.72, mul(tone, 0.92))
  for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) out.box({ x: x * 0.17 * k, y: y * 0.17 * k }, { x: 1, y: 0 }, 0.062 * k, 0.062 * k, 1.46 * k, 1.66 * k, TONE.inside)
  d(0.50, 0.47, 1.72, 1.79); d(0.47, 0.13, 1.79, 2.00); d(0.09, 0.12, 2.00, 2.07); d(0.12, 0.012, 2.07, 2.24)
  return out
}

/** The basin where hands are washed: a block of stone with water in it. */
export function basin(out: Kit, hx: number, hy: number): void {
  out.box({ x: 0, y: 0 }, { x: 1, y: 0 }, hx + 0.35, hy + 0.35, -0.3, 0.12, TONE.stoneDark)
  out.box({ x: 0, y: 0 }, { x: 1, y: 0 }, hx, hy, 0.12, 0.82, TONE.stone)
  out.box({ x: 0, y: 0 }, { x: 1, y: 0 }, hx - 0.14, hy - 0.14, 0.80, 0.832, [0.10, 0.16, 0.17])
  out.bar([-hx * 0.8, -hy * 0.25, 0.92], [hx * 0.8, -hy * 0.25, 0.92], 0.06, 0.06, TONE.timberPale)
}
