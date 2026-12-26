// ─── building-soup ────────────────────────────────────────────────────────────
// Triangles for the buildings a prism with windows cannot stand for (parking-decks,
// mall-form), in metres round the building's centre and up from its ground. They
// end in the one mesh of the district like every other building: same draw call,
// same light, same pick.

export type RGB = readonly [number, number, number]
export interface P2 { x: number; y: number }
type P3 = readonly [number, number, number]

export class Soup {
  pos: number[] = []; nor: number[] = []; col: number[] = []

  tri(a: P3, b: P3, c: P3, n: P3, ta: RGB, tb = ta, tc = ta): void {
    // Spelled out: spreading nine arrays a triangle was most of the time a district took.
    this.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2])
    this.nor.push(n[0], n[1], n[2], n[0], n[1], n[2], n[0], n[1], n[2])
    this.col.push(ta[0], ta[1], ta[2], tb[0], tb[1], tb[2], tc[0], tc[1], tc[2])
  }
  /** Counter-clockwise from the side it is seen from. */
  quad(a: P3, b: P3, c: P3, d: P3, t: RGB, td = t): void {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]) || 1
    const m: P3 = [n[0] / l, n[1] / l, n[2] / l]
    this.tri(a, b, c, m, t, t, td); this.tri(a, c, d, m, t, td, td)
  }
  /** A wall from `a` to `b`, seen from its right hand: out of a ring that runs counter-clockwise. */
  wall(a: P2, b: P2, z0: number, z1: number, t: RGB, top = t): void {
    this.quad([a.x, a.y, z0], [b.x, b.y, z0], [b.x, b.y, z1], [a.x, a.y, z1], t, top)
  }
  /** The same with a thickness `w` inwards, and its top. */
  parapet(a: P2, b: P2, w: number, z0: number, z1: number, t: RGB): void {
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1, n = { x: (-(b.y - a.y) / l) * w, y: ((b.x - a.x) / l) * w }
    const ia = { x: a.x + n.x, y: a.y + n.y }, ib = { x: b.x + n.x, y: b.y + n.y }
    this.wall(a, b, z0, z1, t); this.wall(ib, ia, z0, z1, [t[0] * 0.8, t[1] * 0.8, t[2] * 0.8])
    this.quad([a.x, a.y, z1], [b.x, b.y, z1], [ib.x, ib.y, z1], [ia.x, ia.y, z1], t)
  }
  /** An upright box: middle, half sizes along `u` and across it. */
  box(c: P2, u: P2, hu: number, hv: number, z0: number, z1: number, t: RGB, lid = t): void {
    const at = (i: number, j: number): P2 => ({ x: c.x + u.x * hu * i - u.y * hv * j, y: c.y + u.y * hu * i + u.x * hv * j })
    const r = [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)]
    for (let i = 0; i < 4; i++) this.wall(r[i], r[(i + 1) % 4], z0, z1, t)
    this.quad([r[0].x, r[0].y, z1], [r[1].x, r[1].y, z1], [r[2].x, r[2].y, z1], [r[3].x, r[3].y, z1], lid)
  }
  /** A flat piece from a triangulation, seen from above or from below. */
  flat(points: ReadonlyArray<P2>, faces: ReadonlyArray<ReadonlyArray<number>>, z: number, t: RGB, down = false): void {
    for (const [i, j, k] of faces) {
      const a = points[i], b = points[j], c = points[k], ccw = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0
      const [q, r] = ccw === down ? [c, b] : [b, c]
      this.tri([a.x, a.y, z], [q.x, q.y, z], [r.x, r.y, z], [0, 0, down ? -1 : 1], t)
    }
  }
}

/** Direction of the longest side. */
export function mainAxis(ring: ReadonlyArray<P2>): P2 {
  let best = { x: 1, y: 0 }, d = 0
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], l = Math.hypot(b.x - a.x, b.y - a.y)
    if (l > d) { d = l; best = { x: (b.x - a.x) / l, y: (b.y - a.y) / l } }
  }
  return best
}

/** A ring moved `d` inwards, corner by corner; a corner that folds back stays where the ring was. */
export function insetRing(ring: ReadonlyArray<P2>, d: number): P2[] {
  const n = ring.length
  return ring.map((p, i) => {
    const a = ring[(i + n - 1) % n], b = ring[(i + 1) % n]
    const la = Math.hypot(p.x - a.x, p.y - a.y) || 1, lb = Math.hypot(b.x - p.x, b.y - p.y) || 1
    const na = { x: -(p.y - a.y) / la, y: (p.x - a.x) / la }, nb = { x: -(b.y - p.y) / lb, y: (b.x - p.x) / lb }
    const k = Math.max(0.35, 1 + na.x * nb.x + na.y * nb.y)
    return { x: p.x + ((na.x + nb.x) * d) / k, y: p.y + ((na.y + nb.y) * d) / k }
  })
}

/** The same shape in the one tone of a discreet context: only its own light and dark stays. */
export function greySoup(s: Soup, tone: RGB): void {
  for (let i = 0; i < s.col.length; i += 3) {
    const k = 0.62 + 0.55 * Math.min(1, 1.6 * (0.3 * s.col[i] + 0.6 * s.col[i + 1] + 0.1 * s.col[i + 2]))
    s.col[i] = tone[0] * k; s.col[i + 1] = tone[1] * k; s.col[i + 2] = tone[2] * k
  }
}
