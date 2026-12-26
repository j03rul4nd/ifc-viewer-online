// ─── road-end-clear ───────────────────────────────────────────────────────────
// How far from its end a paved drive is still on the asphalt of the street it
// runs into. The stones of a drive stop at the kerb line: laid to the node, which
// is in the middle of the street, they lay on the asphalt like a tongue.
//
// PURE: metres in, metres out.

interface P2 { x: number; y: number }
export interface Carriageway { centre: ReadonlyArray<P2>; halfWidths: ReadonlyArray<number> }

const STEP_M = 0.4
/** Further than this from the node it is not a mouth but a street beside a street, metres. */
const MOST_M = 16

/** Metres from the end of `line` (its start, or its other end) until both its edges are off every one of `streets`. */
export function endInset(line: Carriageway, atStart: boolean, streets: ReadonlyArray<Carriageway>): number {
  const pts = atStart ? line.centre : [...line.centre].reverse(), half = (atStart ? line.halfWidths[0] : line.halfWidths[line.halfWidths.length - 1]) ?? 0
  if (pts.length < 2) return 0
  const o = pts[0], reach = MOST_M + half
  const near: Array<[P2, P2, number]> = []
  for (const s of streets) for (let i = 1; i < s.centre.length; i++) {
    const a = s.centre[i - 1], b = s.centre[i], h = Math.max(s.halfWidths[i - 1] ?? 0, s.halfWidths[i] ?? 0), by = reach + h
    if (Math.min(a.x, b.x) > o.x + by || Math.max(a.x, b.x) < o.x - by || Math.min(a.y, b.y) > o.y + by || Math.max(a.y, b.y) < o.y - by) continue
    near.push([a, b, h])
  }
  if (!near.length) return 0
  const on = (p: P2): boolean => near.some(([a, b, h]) => {
    const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
    return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t) < h
  })
  let run = 0, last = 0
  for (let i = 1; i < pts.length && run < MOST_M; i++) {
    const a = pts[i - 1], b = pts[i], len = Math.hypot(b.x - a.x, b.y - a.y)
    if (len < 1e-6) continue
    const u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len }
    for (let s = 0; s < len && run + s < MOST_M; s += STEP_M) {
      const c = { x: a.x + u.x * s, y: a.y + u.y * s }
      if ([-half, 0, half].some((k) => on({ x: c.x - u.y * k, y: c.y + u.x * k }))) last = run + s + STEP_M
      // Off it for the width of a car: whatever comes after is another street.
      else if (run + s - last > 2.4) return last
    }
    run += len
  }
  return run >= MOST_M && last >= MOST_M - STEP_M ? 0 : last
}
