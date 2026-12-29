// ─── map-object-distance ──────────────────────────────────────────────────────
// How far a thing of the map is from a model: over the ground, and in height.
//
// Border to border, not middle to middle: what decides whether a façade clears
// a street is its kerb, and whether a tower clears a viaduct is its parapet.
//
// PURE plan geometry in metres.

export interface P2 { x: number; y: number }
export interface Shape {
  /** A closed outline, or an open line with a half width. */
  pts: ReadonlyArray<P2>
  closed: boolean
  half: number
}
export interface PlanGap { gapM: number; from: P2; to: P2 }

function insideOf(p: P2, r: ReadonlyArray<P2>): boolean {
  let inside = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    if ((r[i].y > p.y) !== (r[j].y > p.y) && p.x < ((r[j].x - r[i].x) * (p.y - r[i].y)) / (r[j].y - r[i].y) + r[i].x) inside = !inside
  }
  return inside
}

function nearestOn(p: P2, a: P2, b: P2): P2 {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0
  return { x: a.x + dx * t, y: a.y + dy * t }
}

const cross = (a: P2, b: P2, c: P2): number => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
function crossing(a: P2, b: P2, c: P2, d: P2): P2 | null {
  const p = cross(a, b, c), q = cross(a, b, d), r = cross(c, d, a), s = cross(c, d, b)
  if (!((p > 0) !== (q > 0) && (r > 0) !== (s > 0))) return null
  const t = r / (r - s)
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
}

const edges = (s: Shape): Array<[P2, P2]> => {
  const out: Array<[P2, P2]> = []
  if (s.pts.length === 1) return [[s.pts[0], s.pts[0]]]
  for (let i = 1; i < s.pts.length; i++) out.push([s.pts[i - 1], s.pts[i]])
  if (s.closed && s.pts.length > 2) out.push([s.pts[s.pts.length - 1], s.pts[0]])
  return out
}

/** The shortest way between two shapes; zero where they touch or overlap. */
export function planGap(a: Shape, b: Shape): PlanGap | null {
  if (!a.pts.length || !b.pts.length) return null
  if (a.closed && insideOf(b.pts[0], a.pts)) return { gapM: 0, from: b.pts[0], to: b.pts[0] }
  if (b.closed && insideOf(a.pts[0], b.pts)) return { gapM: 0, from: a.pts[0], to: a.pts[0] }
  let best = Infinity, from = a.pts[0], to = b.pts[0]
  const B = edges(b)
  for (const [p, q] of edges(a)) for (const [r, s] of B) {
    const x = crossing(p, q, r, s)
    if (x) return { gapM: 0, from: x, to: x }
    const tries: Array<[P2, P2]> = [[p, nearestOn(p, r, s)], [q, nearestOn(q, r, s)], [nearestOn(r, p, q), r], [nearestOn(s, p, q), s]]
    for (const [u, v] of tries) {
      const d = Math.hypot(u.x - v.x, u.y - v.y)
      if (d < best) { best = d; from = u; to = v }
    }
  }
  const slack = a.half + b.half
  if (best <= slack) { const m = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }; return { gapM: 0, from: m, to: m } }
  const step = (p: P2, q: P2, by: number): P2 => ({ x: p.x + ((q.x - p.x) * by) / best, y: p.y + ((q.y - p.y) * by) / best })
  return { gapM: best - slack, from: step(from, to, a.half), to: step(to, from, b.half) }
}
