// ─── beach-profile ────────────────────────────────────────────────────────────
// The slope a beach goes into the water with.
//
// No open elevation has it. The tiles are 5 to 30 m a sample and flattened over the
// sea along an outline of their own, so the sand reached the mapped shore half a
// metre up and ended there, as a step, or a step further in, as a row of teeth.
//
// What a beach has is known in general and not here: from the line of the water the
// sand climbs about one in twelve to a berm, a metre or two up, and runs level from
// there. That profile is laid between the mapped shore and the first measured ground
// that can be trusted. An ESTIMATE, only within `BERM_FULL_M` of the sea; the sand
// further in, and any shore that is not sand, stay as measured.
//
// Pure, in local metres.

/** The sand meets the water this much over its level: where the water is drawn. */
export const WATERLINE_M = 0.12
/** The berm is reached this far in, metres. */
export const BERM_M = 18
/** From here on the ground is what was measured, metres. */
export const BERM_FULL_M = 29
/** Fall under the water, metres a metre: only so the ground passes under it cleanly. */
const UNDER = 0.085

/**
 * Ground on a beach `d` metres in from the shore (negative in the water), where
 * `measuredM` was read and the water stands at `levelM`.
 */
export function beachProfileM(d: number, measuredM: number, levelM: number): number {
  if (d >= BERM_FULL_M) return measuredM
  if (d <= 0) return levelM + WATERLINE_M + d * UNDER
  // The berm takes the height of the sand behind it, kept to what a berm can be.
  const berm = Math.max(0.9, Math.min(2.2, measuredM - levelM))
  const x = Math.min(1, d / BERM_M), climb = levelM + WATERLINE_M + (berm - WATERLINE_M) * x * (1.5 - 0.5 * x * x)
  const t = Math.max(0, Math.min(1, (d - BERM_M) / (BERM_FULL_M - BERM_M)))
  return climb + (measuredM - climb) * t * t * (3 - 2 * t)
}

type P = { x: number; y: number }

/** Signed distance to the nearest of several outlines up to `reachM`, positive outside; Infinity past it. */
export function outlineDistance(rings: ReadonlyArray<ReadonlyArray<P>>, reachM: number): (x: number, y: number) => number {
  const boxes = rings.map((r) => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (const p of r) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y) }
    return { x0: x0 - reachM, x1: x1 + reachM, y0: y0 - reachM, y1: y1 + reachM }
  })
  return (x, y) => {
    let out = Infinity
    for (let k = 0; k < rings.length; k++) {
      const b = boxes[k]
      if (x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1) continue
      const r = rings[k]
      let inside = false, d2 = Infinity
      for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
        const a = r[j], c = r[i], dx = c.x - a.x, dy = c.y - a.y
        if ((c.y > y) !== (a.y > y) && x < ((a.x - c.x) * (y - c.y)) / (a.y - c.y) + c.x) inside = !inside
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)))
        d2 = Math.min(d2, (x - a.x - dx * t) ** 2 + (y - a.y - dy * t) ** 2)
      }
      const d = Math.sqrt(d2) * (inside ? -1 : 1)
      if (d <= reachM && d < out) out = d
    }
    return out
  }
}
