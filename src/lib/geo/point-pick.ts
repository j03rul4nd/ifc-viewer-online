// ─── point pick ───────────────────────────────────────────────────────────────
// Trees are instanced crowns and points, not faces in the merged buildings
// mesh, so a raycast never finds them (T-354h). Picking them in SCREEN space
// costs one projection per tree on a click — no extra geometry, no BVH, and
// nothing at all on hover — and a crown is small enough on screen that "the
// nearest stem within a few pixels" is what the eye means by "that tree".

export interface ScreenHit {
  /** Pixels from the cursor. */
  px: number
  /** Distance from the camera, scene units — to lose to a nearer building. */
  depth: number
}

/**
 * Index of the candidate nearest the cursor within `maxPx`, ignoring any
 * behind the camera (`toScreen` returns null) or farther than `maxDepth`.
 * -1 when none qualifies. Pure.
 */
export function nearestScreenPoint<T>(
  candidates: readonly T[],
  toScreen: (c: T) => { x: number; y: number; depth: number } | null,
  cursorX: number,
  cursorY: number,
  maxPx: number,
  maxDepth = Infinity,
): number {
  let best = -1
  let bestPx = maxPx
  for (let i = 0; i < candidates.length; i++) {
    const s = toScreen(candidates[i])
    if (!s || s.depth > maxDepth) continue
    const px = Math.hypot(s.x - cursorX, s.y - cursorY)
    if (px <= bestPx) { best = i; bestPx = px }
  }
  return best
}
