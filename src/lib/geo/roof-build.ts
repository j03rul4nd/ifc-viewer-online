// ─── roof-build ───────────────────────────────────────────────────────────────
// What a pitched roof is made of, over the slopes `roof-form` worked out: the gable walls
// under it, eaves that stand out past the wall and show their underside, a board along
// every edge, a cap on the ridge, party walls that rise through it, dormers and chimneys.
//
// Far away only the slopes and the gables are built (`trims` off).
//
// PURE: metres round the building's centre, up from its ground; a soup of triangles out.

import { Soup, type P2, type RGB } from './building-soup'
import { faceTriangles, type P3, type RoofForm } from './roof-form'

export interface RoofLook {
  eaveM: number
  riseM: number
  roof: RGB
  /** The gable walls. */
  wall: RGB
  /** The boards along the edges, and the underside of the eaves. */
  board: RGB
  under: RGB
  /** How far the roof stands out over a wall it drains to, and over a gable. */
  overhangM: number
  rakeM: number
  thickM: number
  /** Walls shared with a neighbour, by corner of `form.ring`: the roof ends flush with them. */
  party: ReadonlyArray<boolean>
  /** The party wall rises through the roof, with a stone on top. */
  upstandM?: number
  /** Everything but the slopes and the gables. */
  trims: boolean
  /** The cap along ridges and hips; absent for a roof without one (sheet metal). */
  ridge?: RGB
}

const off = (p: P2, n: P2, d: number): P2 => ({ x: p.x + n.x * d, y: p.y + n.y * d })

/** Outward unit normals of the ring's walls. */
export function wallNormals(ring: ReadonlyArray<P2>): P2[] {
  return ring.map((a, i) => { const b = ring[(i + 1) % ring.length], l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: (b.y - a.y) / l, y: -(b.x - a.x) / l } })
}

/** Where the edges of the roof turn a corner, given how far each stands out. */
function corners(ring: ReadonlyArray<P2>, nor: ReadonlyArray<P2>, out: ReadonlyArray<number>): P2[] {
  const n = ring.length
  return ring.map((p, i) => {
    const h = (i + n - 1) % n, a = nor[h], b = nor[i], d0 = out[h], d1 = out[i], det = a.x * b.y - a.y * b.x
    if (Math.abs(det) < 0.25) { const d = Math.min(d0, d1); return { x: p.x + b.x * d, y: p.y + b.y * d } }
    const v = { x: (d0 * b.y - d1 * a.y) / det, y: (a.x * d1 - b.x * d0) / det }
    const l = Math.hypot(v.x, v.y), most = 2.2 * Math.max(d0, d1), k = l > most ? most / l : 1
    return { x: p.x + v.x * k, y: p.y + v.y * k }
  })
}

export function roofSoup(form: RoofForm, look: RoofLook): Soup {
  const s = new Soup(), { ring, gables } = form, n = ring.length
  const { eaveM, riseM, roof, wall, board, under, thickM } = look
  const Z = (h: number): number => eaveM + riseM * h
  const at = (p: P3): P3 => [p[0], p[1], Z(p[2])]
  for (const f of form.faces) {
    const q = f.p.map(at)
    for (const [a, b, c] of faceTriangles(f.p)) flat(s, q[a], q[b], q[c], roof)
  }
  // The wall goes on up to the roof.
  for (let i = 0; i < n; i++) {
    const g = gables[i]
    if (!g) continue
    const a = ring[i], b = ring[(i + 1) % n], l = Math.hypot(b.x - a.x, b.y - a.y)
    const ux = (b.x - a.x) / l, uy = (b.y - a.y) / l
    const line = g.map((p): P3 => [(p[0] - a.x) * ux + (p[1] - a.y) * uy, p[2] * riseM, 0])
    const poly: P3[] = [[0, 0, 0], [l, 0, 0], ...line.slice().reverse()].filter((p, k, all) => { const q = all[(k + all.length - 1) % all.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.01 }) as P3[]
    if (poly.length < 3) continue
    const w = (p: P3): P3 => [a.x + ux * p[0], a.y + uy * p[0], eaveM + p[1]]
    for (const [i0, i1, i2] of faceTriangles(poly)) flat(s, w(poly[i0]), w(poly[i1]), w(poly[i2]), wall)
  }
  if (!look.trims) return s

  const nor = wallNormals(ring)
  const out = ring.map((_, i) => (look.party[i] ? 0 : gables[i] ? look.rakeM : look.overhangM))
  const C = corners(ring, nor, out)
  // Past the wall the slope goes on down; on a steep mansard it only kicks out.
  const drop = Math.min(form.footSlope * riseM, 1)
  const low = ring.map((_, i) => {
    const h = (i + n - 1) % n
    const d = Math.min(...[h, i].filter((k) => !gables[k]).map((k) => out[k]))
    return Number.isFinite(d) ? eaveM - drop * d : gables[i] ? Z(gables[i]![0][2]) : eaveM
  })
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = ring[i], b = ring[j], A = C[i], B = C[j]
    if (Math.hypot(b.x - a.x, b.y - a.y) < 0.05) continue
    const g = gables[i]
    if (!g) {
      if (out[i] <= 0) continue
      s.quad([A.x, A.y, low[i]], [B.x, B.y, low[j]], [b.x, b.y, eaveM], [a.x, a.y, eaveM], roof)
      s.quad([A.x, A.y, low[i] - thickM], [B.x, B.y, low[j] - thickM], [B.x, B.y, low[j]], [A.x, A.y, low[i]], board)
      s.quad([a.x, a.y, eaveM - thickM], [b.x, b.y, eaveM - thickM], [B.x, B.y, low[j] - thickM], [A.x, A.y, low[i] - thickM], under)
      continue
    }
    const pts = g.map(at)
    if (out[i] > 0) {
      const rim = pts.map((p, k): P3 => {
        if (k === 0) return [A.x, A.y, gables[(i + n - 1) % n] ? p[2] : low[i]]
        if (k === pts.length - 1) return [B.x, B.y, gables[j] ? p[2] : low[j]]
        const q = off({ x: p[0], y: p[1] }, nor[i], out[i])
        return [q.x, q.y, p[2]]
      })
      const down = (p: P3): P3 => [p[0], p[1], p[2] - thickM]
      for (let k = 0; k + 1 < pts.length; k++) {
        s.quad(pts[k], rim[k], rim[k + 1], pts[k + 1], roof)
        s.quad(down(rim[k]), down(rim[k + 1]), rim[k + 1], rim[k], board)
        s.quad(down(pts[k]), down(pts[k + 1]), down(rim[k + 1]), down(rim[k]), under)
      }
    } else if (look.upstandM) {
      const u = look.upstandM, w = 0.24, stone: RGB = [wall[0] * 1.06, wall[1] * 1.06, wall[2] * 1.06]
      const up = (p: P3, d: number, z: number): P3 => [p[0] - nor[i].x * d, p[1] - nor[i].y * d, p[2] + z]
      for (let k = 0; k + 1 < pts.length; k++) {
        const p = pts[k], q = pts[k + 1]
        s.quad(up(p, 0, -0.02), up(q, 0, -0.02), up(q, 0, u), up(p, 0, u), wall)
        s.quad(up(q, w, -0.05), up(p, w, -0.05), up(p, w, u), up(q, w, u), wall)
        s.quad(up(p, 0, u), up(q, 0, u), up(q, w, u), up(p, w, u), stone)
      }
    }
  }
  if (look.ridge) for (const c of form.creases) {
    if (c.kind !== 'ridge') continue
    const a = at(c.a), b = at(c.b), l = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (l < 0.3) continue
    const nx = (-(b[1] - a[1]) / l) * 0.15, ny = ((b[0] - a[0]) / l) * 0.15, e = 0.09, d = 0.02
    s.quad([a[0], a[1], a[2] + e], [a[0] - nx, a[1] - ny, a[2] - d], [b[0] - nx, b[1] - ny, b[2] - d], [b[0], b[1], b[2] + e], look.ridge)
    s.quad([b[0], b[1], b[2] + e], [b[0] + nx, b[1] + ny, b[2] - d], [a[0] + nx, a[1] + ny, a[2] - d], [a[0], a[1], a[2] + e], look.ridge)
  }
  return s
}

/** A triangle with the light of its own slope. */
function flat(s: Soup, a: P3, b: P3, c: P3, t: RGB): void {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
  const x = u[1] * v[2] - u[2] * v[1], y = u[2] * v[0] - u[0] * v[2], z = u[0] * v[1] - u[1] * v[0], l = Math.hypot(x, y, z)
  if (l > 1e-9) s.tri(a, b, c, [x / l, y / l, z / l], t)
}

/** Height of the roof over a point as a share of its rise, and the wall that slope drains to; null outside. */
export function roofAt(form: RoofForm, x: number, y: number): { h: number; edge: number } | null {
  for (const f of form.faces) {
    let hit = false
    for (let i = 0, j = f.p.length - 1; i < f.p.length; j = i++) {
      const a = f.p[i], b = f.p[j]
      if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) hit = !hit
    }
    if (!hit) continue
    // Its plane, from the largest corner triangle.
    let best = 0, h = 0
    const o = f.p[0]
    for (let i = 1; i + 1 < f.p.length; i++) {
      const p = f.p[i], q = f.p[i + 1], det = (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0])
      if (Math.abs(det) <= Math.abs(best)) continue
      best = det
      const k = ((x - o[0]) * (q[1] - o[1]) - (y - o[1]) * (q[0] - o[0])) / det, m = ((p[0] - o[0]) * (y - o[1]) - (p[1] - o[1]) * (x - o[0])) / det
      h = o[2] + k * (p[2] - o[2]) + m * (q[2] - o[2])
    }
    return { h, edge: f.edge }
  }
  return null
}

const GLASS: RGB = [0.028, 0.034, 0.040]

export interface DormerLook { widthM: number; heightM: number; setbackM: number; spacingM: number; most: number; gabled: boolean; cheek: RGB; frame: RGB; roof: RGB }

/** Dormers along the slopes that drain to `edges`. Only where the slope has room for them; returns how many. */
export function dormers(s: Soup, form: RoofForm, eaveM: number, riseM: number, edges: ReadonlyArray<number>, look: DormerLook): number {
  const { ring } = form, nor = wallNormals(ring)
  let built = 0
  for (const i of edges) {
    if (form.gables[i]) continue
    const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b.x - a.x, b.y - a.y), u = { x: (b.x - a.x) / L, y: (b.y - a.y) / L }
    const count = Math.min(look.most, Math.floor((L - 0.8) / look.spacingM))
    const w = look.widthM / 2, slope = form.footSlope * riseM
    if (count < 1 || slope < 0.35) continue
    const at = (along: number, inM: number): P2 => ({ x: a.x + u.x * along - nor[i].x * inM, y: a.y + u.y * along - nor[i].y * inM })
    for (let k = 0; k < count; k++) {
      const mid = (L * (k + 0.5)) / count, d0 = look.setbackM, z0 = eaveM + slope * d0, top = z0 + look.heightM, d1 = d0 + look.heightM / slope
      const crown = look.gabled ? look.widthM * 0.32 : 0.1
      const ok = [[mid - w - 0.1, d1 + 0.05], [mid + w + 0.1, d1 + 0.05], [mid, d1 + crown / slope]].every(([x, d]) => {
        const p = at(x, d), r = roofAt(form, p.x, p.y)
        return r && r.edge === i && eaveM + riseM * r.h > top - 0.12
      })
      if (!ok) continue
      built++
      const P = (x: number, d: number, z: number): P3 => { const p = at(mid + x, d); return [p.x, p.y, z] }
      s.quad(P(-w, d0, z0 - 0.05), P(w, d0, z0 - 0.05), P(w, d0, top), P(-w, d0, top), look.frame)
      s.quad(P(-w + 0.13, d0 - 0.03, z0 + 0.16), P(w - 0.13, d0 - 0.03, z0 + 0.16), P(w - 0.13, d0 - 0.03, top - 0.14), P(-w + 0.13, d0 - 0.03, top - 0.14), GLASS)
      s.quad(P(-0.03, d0 - 0.045, z0 + 0.16), P(0.03, d0 - 0.045, z0 + 0.16), P(0.03, d0 - 0.045, top - 0.14), P(-0.03, d0 - 0.045, top - 0.14), look.frame)
      flat(s, P(-w, d1, top), P(-w, d0, z0), P(-w, d0, top), look.cheek)
      flat(s, P(w, d0, z0), P(w, d1, top), P(w, d0, top), look.cheek)
      const e = 0.14, o = d0 - 0.18
      if (look.gabled) {
        const back = d1 + crown / slope
        flat(s, P(-w, d0, top), P(w, d0, top), P(0, d0, top + crown), look.frame)
        s.quad(P(-w - e, o, top - 0.05), P(0, o, top + crown), P(0, back, top + crown), P(-w - e, d1, top - 0.05), look.roof)
        s.quad(P(0, o, top + crown), P(w + e, o, top - 0.05), P(w + e, d1, top - 0.05), P(0, back, top + crown), look.roof)
        s.quad(P(-w - e, o, top - 0.15), P(0, o, top + crown - 0.1), P(0, o, top + crown), P(-w - e, o, top - 0.05), look.frame)
        s.quad(P(0, o, top + crown - 0.1), P(w + e, o, top - 0.15), P(w + e, o, top - 0.05), P(0, o, top + crown), look.frame)
      } else {
        s.quad(P(-w - e, o, top + 0.02), P(w + e, o, top + 0.02), P(w + e, d1 + 0.1, top + 0.1), P(-w - e, d1 + 0.1, top + 0.1), look.roof)
        s.quad(P(-w - e, o, top - 0.1), P(w + e, o, top - 0.1), P(w + e, o, top + 0.02), P(-w - e, o, top + 0.02), look.frame)
        s.quad(P(-w - e, d1, top - 0.02), P(-w - e, o, top - 0.1), P(-w - e, o, top + 0.02), P(-w - e, d1, top + 0.1), look.frame)
        s.quad(P(w + e, o, top - 0.1), P(w + e, d1, top - 0.02), P(w + e, d1, top + 0.1), P(w + e, o, top + 0.02), look.frame)
      }
    }
  }
  return built
}

/** Windows that lie in the slope. */
export function skylights(s: Soup, form: RoofForm, eaveM: number, riseM: number, edge: number, count: number): void {
  const { ring } = form, nor = wallNormals(ring)[edge], a = ring[edge], b = ring[(edge + 1) % ring.length]
  const L = Math.hypot(b.x - a.x, b.y - a.y), u = { x: (b.x - a.x) / L, y: (b.y - a.y) / L }, slope = form.footSlope * riseM
  if (form.gables[edge]) return
  const lift = 0.07, l = Math.hypot(slope, 1)
  for (let k = 0; k < count; k++) {
    const mid = (L * (k + 0.5)) / count, d0 = form.runM * 0.42, d1 = d0 + 1.1 / l
    const P = (x: number, d: number, up: number): P3 => [a.x + u.x * (mid + x) - nor.x * (d - (up * slope) / l), a.y + u.y * (mid + x) - nor.y * (d - (up * slope) / l), eaveM + slope * d + up / l]
    if (![-0.55, 0.55].every((x) => { const p = P(x, d1 + 0.2, 0), r = roofAt(form, p[0], p[1]); return r?.edge === edge })) continue
    const frame: RGB = [0.10, 0.10, 0.105]
    s.quad(P(-0.42, d0, lift), P(0.42, d0, lift), P(0.42, d1, lift), P(-0.42, d1, lift), frame)
    s.quad(P(-0.34, d0 + 0.07, lift + 0.01), P(0.34, d0 + 0.07, lift + 0.01), P(0.34, d1 - 0.07, lift + 0.01), P(-0.34, d1 - 0.07, lift + 0.01), GLASS)
    s.quad(P(-0.42, d0, -0.02), P(0.42, d0, -0.02), P(0.42, d0, lift), P(-0.42, d0, lift), frame)
    s.quad(P(0.42, d0, -0.02), P(0.42, d1, -0.02), P(0.42, d1, lift), P(0.42, d0, lift), frame)
    s.quad(P(-0.42, d1, -0.02), P(-0.42, d0, -0.02), P(-0.42, d0, lift), P(-0.42, d1, lift), frame)
  }
}

/** A stack with its pots, its foot inside the roof. */
export function chimney(s: Soup, at: P2, u: P2, longM: number, wideM: number, footM: number, topM: number, wall: RGB, pots: number): void {
  const cap: RGB = [wall[0] * 0.82, wall[1] * 0.82, wall[2] * 0.82]
  s.box(at, u, longM / 2, wideM / 2, footM, topM - 0.14, wall)
  s.box(at, u, longM / 2 + 0.07, wideM / 2 + 0.07, topM - 0.14, topM, cap)
  const clay: RGB = [0.38, 0.17, 0.09]
  for (let k = 0; k < pots; k++) {
    const x = ((k + 0.5) / pots - 0.5) * (longM - 0.1)
    s.box({ x: at.x + u.x * x, y: at.y + u.y * x }, u, 0.11, 0.11, topM, topM + 0.34, clay)
  }
}
