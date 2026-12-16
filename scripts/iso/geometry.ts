// Scene geometry: Wukang Mansion floors cropped in the main wing's own frame,
// mapped to drawing materials, plus a plan-polygon clash test (SAT).
import { clipPrism, type Prism, type Vec2 } from './iso-render'
import { loadWukang, type Element } from './wukang'

/** Axis of the main (Huaihai Road) wing, degrees from IFC +X. */
export const WING_DEG = 35.5
const A = (WING_DEG * Math.PI) / 180
const CA = Math.cos(A), SA = Math.sin(A)

/** Wing frame: s along the wing, t across it (toward the courtyard). */
export const toWorld = (s: number, t: number): Vec2 => [s * CA - t * SA, s * SA + t * CA]
export const toWing = (x: number, y: number): Vec2 => [x * CA + y * SA, -x * SA + y * CA]

export interface Crop { s0: number; s1: number; t0: number; t1: number }

export interface ScenePrism extends Prism { el?: Element; key: string }

/** Clip a prism to the crop box; edges on the box become section cuts. */
export function cropPrism(p: Prism, c: Crop): Prism | null {
  let q: Prism | null = p
  // s >= s0  ⇔  -(CA x + SA y) <= -s0, and so on for the other three sides.
  q = q && clipPrism(q, -CA, -SA, -c.s0)
  q = q && clipPrism(q, CA, SA, c.s1)
  q = q && clipPrism(q, SA, -CA, -c.t0)
  q = q && clipPrism(q, -SA, CA, c.t1)
  return q
}

const MAT: Record<string, string> = {
  wall: 'w', slab: 's', column: 'b', beam: 'b', member: 'b', duct: 'd', pipe: 'p', window: 'g', door: 'o',
  sanitary: 'f', light: 'f', railing: 'f', stair: 's', covering: 's', proxy: 'f', roof: 's', plate: 'b',
}
export const matFor = (cls: string) => MAT[cls] ?? 'f'

export interface FloorOpts {
  storey: number
  crop: Crop
  skip?: string[]
  /** Material override per element. */
  mat?: (e: Element) => string | undefined
  /** Lower the top of walls/columns (a cut plan height), metres above storey. */
  cutHeight?: number
}

/** Elements of one storey inside the crop, as clipped prisms. */
export function floor(o: FloorOpts): ScenePrism[] {
  const m = loadWukang()
  const elev = m.storeys[o.storey].elev
  const out: ScenePrism[] = []
  for (const e of m.els) {
    if (e.storey !== o.storey || o.skip?.includes(e.cls)) continue
    const [cs, ct] = toWing(e.cx, e.cy)
    // quick reject well outside the crop
    if (cs < o.crop.s0 - 30 || cs > o.crop.s1 + 30 || ct < o.crop.t0 - 30 || ct > o.crop.t1 + 30) continue
    // risers and full-height shafts would spear through the exploded floors
    if (e.z1 - e.z0 > 4.5 && e.cls !== 'slab') continue
    let z1 = e.z1
    if (o.cutHeight !== undefined && e.cls !== 'slab') z1 = Math.min(z1, elev + o.cutHeight)
    if (z1 <= e.z0 + 0.01) continue
    const clipped = cropPrism({ pts: e.pts, z0: e.z0, z1, mat: o.mat?.(e) ?? matFor(e.cls) }, o.crop)
    if (clipped) out.push({ ...clipped, el: e, key: `${e.cls}-${e.id}` })
  }
  return out
}

// ── Clash test ───────────────────────────────────────────────────────────────

function axes(p: Vec2[]): Vec2[] {
  const r: Vec2[] = []
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (l > 1e-6) r.push([(a[1] - b[1]) / l, (b[0] - a[0]) / l])
  }
  return r
}

/** Penetration depth of two convex prisms in metres (0 = no clash). */
export function overlap(a: Prism, b: Prism): number {
  const dz = Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0)
  if (dz <= 0) return 0
  let best = dz
  for (const ax of [...axes(a.pts), ...axes(b.pts)]) {
    const pr = (p: Vec2[]) => { let lo = Infinity, hi = -Infinity; for (const q of p) { const d = q[0] * ax[0] + q[1] * ax[1]; lo = Math.min(lo, d); hi = Math.max(hi, d) } return [lo, hi] }
    const [a0, a1] = pr(a.pts), [b0, b1] = pr(b.pts)
    const o = Math.min(a1, b1) - Math.max(a0, b0)
    if (o <= 0) return 0
    best = Math.min(best, o)
  }
  return best
}

/** Rectangle prism in the wing frame. */
export function wingBox(s0: number, s1: number, t0: number, t1: number, z0: number, z1: number, mat: string): Prism {
  return { pts: [toWorld(s0, t0), toWorld(s1, t0), toWorld(s1, t1), toWorld(s0, t1)], z0, z1, mat }
}

export function centroid(p: Prism): [number, number, number] {
  const x = p.pts.reduce((s, q) => s + q[0], 0) / p.pts.length
  const y = p.pts.reduce((s, q) => s + q[1], 0) / p.pts.length
  return [x, y, (p.z0 + p.z1) / 2]
}
