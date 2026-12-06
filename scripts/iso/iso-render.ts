// Pure isometric/dimetric SVG renderer for the explainer scenes.
//
// Input: convex prisms (plan polygon + z range) in metres, IFC axes (Z up).
// Output: SVG path markup, one path per visible face, painter-sorted, with
// three flat tones per material picked from a light direction, cut faces where
// a prism was clipped by a section plane, and thin edges. No DOM, no randomness:
// the same input always gives the same bytes (scripts/iso/iso-render.test.ts).

export type Vec2 = [number, number]
export type Vec3 = [number, number, number]

export interface Prism {
  /** Plan polygon, any winding, convex. */
  pts: Vec2[]
  z0: number
  z1: number
  /** Material key, mapped to CSS classes `${mat}0|1|2`. */
  mat: string
  /** Extra classes on every face of this prism (e.g. "lift-2"). */
  cls?: string
  /** Index of plan edges (i → i+1) created by a section cut. */
  cutEdges?: number[]
  /** Draw only the top face (floor plates seen from above). */
  topOnly?: boolean
}

export interface View {
  /** Rotation of the plan around Z, degrees. */
  az: number
  /** Camera elevation above the horizon, degrees (30 ≈ dimetric). */
  el: number
  /** Light direction in view-plan coordinates (u right, v away from viewer). */
  light?: Vec2
}

export interface Projected { x: number; y: number; d: number }

const rad = (deg: number) => (deg * Math.PI) / 180

/** World point → screen (x right, y down) and depth (bigger = farther). */
export function project(p: Vec3, view: View): Projected {
  const t = rad(view.az), f = rad(view.el)
  const u = p[0] * Math.cos(t) - p[1] * Math.sin(t)
  const v = p[0] * Math.sin(t) + p[1] * Math.cos(t)
  return { x: u, y: -(v * Math.sin(f) + p[2] * Math.cos(f)), d: v * Math.cos(f) - p[2] * Math.sin(f) }
}

function signedArea(pts: Vec2[]): number {
  let a = 0
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length]
    a += x0 * y1 - x1 * y0
  }
  return a / 2
}

/** Counter-clockwise copy; cut edge indices follow the reversal. */
function ccw(p: Prism): { pts: Vec2[]; cuts: Set<number> } {
  const n = p.pts.length
  if (signedArea(p.pts) >= 0) return { pts: p.pts, cuts: new Set(p.cutEdges ?? []) }
  const pts = [...p.pts].reverse()
  // edge i (pts[i]→pts[i+1]) of the reversed list is edge n-2-i of the original
  return { pts, cuts: new Set((p.cutEdges ?? []).map((i) => (((n - 2 - i) % n) + n) % n)) }
}

/** Clip a convex prism by the half-plane a·x + b·y <= c. Returns null if empty. */
export function clipPrism(p: Prism, a: number, b: number, c: number): Prism | null {
  const { pts, cuts } = ccw(p)
  const side = (q: Vec2) => a * q[0] + b * q[1] - c
  const out: Vec2[] = []
  const flags: boolean[] = []
  const n = pts.length
  for (let i = 0; i < n; i++) {
    const P = pts[i], Q = pts[(i + 1) % n]
    const dp = side(P), dq = side(Q)
    const pin = dp <= 1e-9, qin = dq <= 1e-9
    const cross = (): Vec2 => { const t = dp / (dp - dq); return [P[0] + t * (Q[0] - P[0]), P[1] + t * (Q[1] - P[1])] }
    if (pin) { out.push(P); flags.push(cuts.has(i)) }
    if (pin && !qin) { out.push(cross()); flags.push(true) }
    else if (!pin && qin) { out.push(cross()); flags.push(cuts.has(i)) }
  }
  if (out.length < 3 || Math.abs(signedArea(out)) < 1e-6) return null
  return { ...p, pts: out, cutEdges: flags.flatMap((f, i) => (f ? [i] : [])) }
}

interface Face { d: number; cls: string; pts: Projected[]; order: number }

const fmt = (n: number) => {
  const r = Math.round(n * 10) / 10
  return Object.is(r, -0) ? '0' : String(r)
}

export interface RenderOut {
  svg: string
  minX: number; minY: number; maxX: number; maxY: number
  faces: number
}

/** Visible faces of all prisms → painter-sorted SVG paths. */
export function renderPrisms(prisms: Prism[], view: View, scale = 1): RenderOut {
  const t = rad(view.az)
  const L = view.light ?? [-0.55, -0.83]
  const faces: Face[] = []
  let order = 0
  for (const p of prisms) {
    if (!(p.z1 > p.z0) || p.pts.length < 3) continue
    const { pts, cuts } = ccw(p)
    const extra = p.cls ? ` ${p.cls}` : ''
    const top = pts.map(([x, y]) => project([x, y, p.z1], view))
    const avg = (fs: Projected[]) => fs.reduce((s, q) => s + q.d, 0) / fs.length
    if (!p.topOnly) {
      for (let i = 0; i < pts.length; i++) {
        const A = pts[i], B = pts[(i + 1) % pts.length]
        const dx = B[0] - A[0], dy = B[1] - A[1]
        const len = Math.hypot(dx, dy)
        if (len < 1e-4) continue
        const nx = dy / len, ny = -dx / len
        const nu = nx * Math.cos(t) - ny * Math.sin(t)
        const nv = nx * Math.sin(t) + ny * Math.cos(t)
        if (nv >= -1e-6) continue // faces away from the viewer
        const lit = nu * L[0] + nv * L[1]
        const tone = cuts.has(i) ? 'k' : `${p.mat}${lit > 0.35 ? 1 : 2}`
        const q = [
          project([A[0], A[1], p.z0], view), project([B[0], B[1], p.z0], view),
          project([B[0], B[1], p.z1], view), project([A[0], A[1], p.z1], view),
        ]
        // Vertical faces sort by their nearest bottom edge midpoint: robust for
        // long walls next to small items.
        const mid = project([(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (p.z0 + p.z1) / 2], view)
        faces.push({ d: mid.d, cls: tone + extra, pts: q, order: order++ })
      }
    }
    faces.push({ d: avg(top) - 1e-3, cls: `${p.mat}0${extra}`, pts: top, order: order++ })
  }
  faces.sort((a, b) => b.d - a.d || a.order - b.order)
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  const out: string[] = []
  for (const f of faces) {
    const d = f.pts.map((q, i) => {
      const x = q.x * scale, y = q.y * scale
      if (x < minX) minX = x; if (x > maxX) maxX = x
      if (y < minY) minY = y; if (y > maxY) maxY = y
      return `${i ? 'L' : 'M'}${fmt(x)} ${fmt(y)}`
    }).join('')
    out.push(`<path class="${f.cls}" d="${d}Z"/>`)
  }
  if (!faces.length) { minX = minY = maxX = maxY = 0 }
  return { svg: out.join(''), minX, minY, maxX, maxY, faces: faces.length }
}

/** Screen point of a world point at the same scale as renderPrisms. */
export function screen(p: Vec3, view: View, scale = 1): Vec2 {
  const q = project(p, view)
  return [q.x * scale, q.y * scale]
}

export const f1 = fmt
