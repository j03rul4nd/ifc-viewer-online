// ─── Framing a scan that lands next to a model ───────────────────────────────
// With a model on screen the camera normally stays where the user put it. That
// rule hid georeferenced tiles: a 1 km LiDAR tile around (or away from) a
// building loads fine, but the camera sits inside the building and the scan is
// never seen. A scan is framed when the current model view cannot show it.

export interface Box3Like {
  min: { x: number; y: number; z: number }
  max: { x: number; y: number; z: number }
}

/** A scan this many times the model's diagonal is a site scan, not a detail. */
export const DWARF_RATIO = 4

function diag(b: Box3Like): number {
  return Math.hypot(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z)
}

function disjoint(a: Box3Like, b: Box3Like): boolean {
  return a.max.x < b.min.x || a.min.x > b.max.x
    || a.max.y < b.min.y || a.min.y > b.max.y
    || a.max.z < b.min.z || a.min.z > b.max.z
}

/**
 * Should a freshly loaded scan be framed together with the model? True when
 * there is no model, when the scan does not touch the model's box (it would be
 * off screen), or when it dwarfs the model (the camera sits inside it).
 */
export function scanNeedsFraming(scan: Box3Like | null, model: Box3Like | null): boolean {
  if (!scan) return false
  if (!model) return true
  if (disjoint(scan, model)) return true
  const m = diag(model)
  return m <= 0 || diag(scan) > DWARF_RATIO * m
}
