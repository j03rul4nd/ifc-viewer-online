// ─── framing a clash ──────────────────────────────────────────────────────────
// Where to put the camera so both elements read in one picture. Scene axes
// (Y up). The smaller element is the one people look for (the pipe, not the
// slab it crosses), or the strip where two big ones meet, so the shot is sized on it and taken across its long
// side, from 30° above, aimed at the clash point. A huge host (a slab, a
// facade) only adds context; it never pushes the camera kilometres away.

export interface Box3Like { min: { x: number; y: number; z: number }; max: { x: number; y: number; z: number } }
type P = [number, number, number]

const size = (b: Box3Like): P => [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z]
const diag = (s: P) => Math.hypot(s[0], s[1], s[2])

export interface ClashShot { position: { x: number; y: number; z: number }; target: { x: number; y: number; z: number } }

export function clashShot(point: P, a: Box3Like | null, b: Box3Like | null): ClashShot {
  const target = { x: point[0], y: point[1], z: point[2] }
  const boxes = [a, b].filter((x): x is Box3Like => !!x && isFinite(x.min.x) && x.max.x >= x.min.x)
  if (!boxes.length) return { target, position: { x: point[0] + 4.5, y: point[1] + 3.5, z: point[2] + 4.5 } }
  // Two big elements (a facade against a slab): what matters is where they
  // meet, so the overlap of their boxes competes as the "small" thing.
  if (boxes.length === 2) {
    const [p, q] = boxes
    const pad = 0.15
    const o: Box3Like = {
      min: { x: Math.max(p.min.x, q.min.x) - pad, y: Math.max(p.min.y, q.min.y) - pad, z: Math.max(p.min.z, q.min.z) - pad },
      max: { x: Math.min(p.max.x, q.max.x) + pad, y: Math.min(p.max.y, q.max.y) + pad, z: Math.min(p.max.z, q.max.z) + pad },
    }
    if (o.max.x >= o.min.x && o.max.y >= o.min.y && o.max.z >= o.min.z) boxes.push(o)
  }
  const small = boxes.reduce((p, c) => (diag(size(c)) < diag(size(p)) ? c : p))
  const s = size(small)
  // Across the small element's long horizontal side; for a vertical riser or a
  // square-ish element, from the diagonal.
  let hx = 0.7071, hz = 0.7071
  if (s[0] > s[2] * 1.5) { hx = 0.25; hz = 0.97 } else if (s[2] > s[0] * 1.5) { hx = 0.97; hz = 0.25 }
  // Size on the small element, but not on its full length when it is a long run:
  // the clash is a spot on it, so cap at a few metres of context.
  const spot = Math.min(diag(s), Math.max(Math.min(s[0], s[1], s[2]) * 4, 4.5))
  const dist = Math.min(18, Math.max(3, spot * 1.3 + 1.2))
  // Stand on the side away from where the two elements spread in plan
  // (centre weighted by plan area): outside the building looking at a
  // facade, not inside it looking down at the slab's top.
  let ax = 0, az = 0, aw = 0
  for (const bx of [a, b]) {
    if (!bx) continue
    const w = Math.max(1e-3, (bx.max.x - bx.min.x) * (bx.max.z - bx.min.z))
    ax += w * (bx.min.x + bx.max.x) / 2; az += w * (bx.min.z + bx.max.z) / 2; aw += w
  }
  const cx = ax / aw, cz = az / aw
  if ((point[0] - cx) * hx < 0) hx = -hx
  if ((point[2] - cz) * hz < 0) hz = -hz
  const up = Math.sin(Math.PI / 6), flat = Math.cos(Math.PI / 6)
  return { target, position: { x: point[0] + hx * flat * dist, y: point[1] + up * dist, z: point[2] + hz * flat * dist } }
}

export interface BoxCut { point: { x: number; y: number; z: number }; normal: { x: number; y: number; z: number } }

/**
 * A section box around the clash: six half-spaces in scene axes, each keeping
 * the inside (normal points in), padded so both elements read in context.
 * Same shape as the section system's cuts and BCF's clipping planes.
 */
export function sectionBoxCuts(b: Box3Like, pad = 0.6): BoxCut[] {
  const lo = { x: b.min.x - pad, y: b.min.y - pad, z: b.min.z - pad }
  const hi = { x: b.max.x + pad, y: b.max.y + pad, z: b.max.z + pad }
  return [
    { point: { x: lo.x, y: b.min.y, z: b.min.z }, normal: { x: 1, y: 0, z: 0 } },
    { point: { x: hi.x, y: b.min.y, z: b.min.z }, normal: { x: -1, y: 0, z: 0 } },
    { point: { x: b.min.x, y: lo.y, z: b.min.z }, normal: { x: 0, y: 1, z: 0 } },
    { point: { x: b.min.x, y: hi.y, z: b.min.z }, normal: { x: 0, y: -1, z: 0 } },
    { point: { x: b.min.x, y: b.min.y, z: lo.z }, normal: { x: 0, y: 0, z: 1 } },
    { point: { x: b.min.x, y: b.min.y, z: hi.z }, normal: { x: 0, y: 0, z: -1 } },
  ]
}

/** The box both elements fill, or a cube around the clash point when a box is missing. */
export function pairBox(point: P, a: Box3Like | null, b: Box3Like | null, fallback = 1): Box3Like {
  const boxes = [a, b].filter((x): x is Box3Like => !!x && isFinite(x.min.x) && x.max.x >= x.min.x)
  if (!boxes.length) return { min: { x: point[0] - fallback, y: point[1] - fallback, z: point[2] - fallback }, max: { x: point[0] + fallback, y: point[1] + fallback, z: point[2] + fallback } }
  // A slab or facade would make the box the whole floor: clamp each side to
  // a few metres around the clash point.
  const R = 3
  const min = { x: Infinity, y: Infinity, z: Infinity }, max = { x: -Infinity, y: -Infinity, z: -Infinity }
  for (const bx of boxes) for (const k of ['x', 'y', 'z'] as const) { min[k] = Math.min(min[k], bx.min[k]); max[k] = Math.max(max[k], bx.max[k]) }
  const c = { x: point[0], y: point[1], z: point[2] }
  for (const k of ['x', 'y', 'z'] as const) { min[k] = Math.max(min[k], c[k] - R); max[k] = Math.min(max[k], c[k] + R) }
  return { min, max }
}
