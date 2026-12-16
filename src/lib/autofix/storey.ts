// ─── Storey suggestion for orphan elements ────────────────────────────────────
// Pure: the validator worker reads the heights, this picks the storey.

export interface StoreyLevel {
  id: number
  /** Absolute height of the storey's floor, in model length units. */
  elevation: number
}

/**
 * The storey whose elevation range holds `z`: the highest storey at or below
 * it (the top storey's range is open upwards). undefined when `z` is below
 * every storey, when there are no storeys, or when the matching level is
 * shared by two storeys (nothing tells them apart).
 */
export function suggestStoreyForZ(storeys: readonly StoreyLevel[], z: number): number | undefined {
  if (!Number.isFinite(z)) return undefined
  const levels = storeys.filter((s) => Number.isFinite(s.elevation))
  if (levels.length === 0) return undefined
  // Placement maths in floating point: a wall placed "on" a level may land a
  // hair under it.
  const span = Math.max(...levels.map((s) => Math.abs(s.elevation)), Math.abs(z), 1)
  const eps = span * 1e-9
  let best: StoreyLevel[] = []
  for (const s of levels) {
    if (s.elevation > z + eps) continue
    if (best.length === 0 || s.elevation > best[0].elevation + eps) best = [s]
    else if (Math.abs(s.elevation - best[0].elevation) <= eps) best.push(s)
  }
  return best.length === 1 ? best[0].id : undefined
}
