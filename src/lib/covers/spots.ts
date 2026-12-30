// ─── Where a thing is in a picture that is already made ───────────────────────
// The same camera that made it says where each piece falls: nothing is guessed.
// What falls outside, or has no shape, has no place, and the screen says so.

import { falls, type Pose, type V3 } from './camera'

/** Shares of the picture from its top left. `behind`: something stands in front of it. */
export interface Spot { x: number; y: number; behind?: true }

/**
 * The middle of the thing, when it is there that it is seen (or when it is not seen at all).
 * Of one that is half covered, or has a hole in its middle: its nearest point that is seen.
 * `ids`: who is in each point of the picture, one more than its number; 0 is nobody.
 */
export function spotOf(pose: Pose, centre: V3, its: readonly number[], ids: Uint32Array, w: number, h: number, /** That very point, seen or not. */ exact = false): Spot | null {
  const f = falls(pose, centre, w / h); if (!f) return null
  const mine = new Set(its.map((i) => i + 1)), px = Math.floor(f.x * w), py = Math.floor(f.y * h), inside = f.x > 0 && f.x < 1 && f.y > 0 && f.y < 1
  if (inside && mine.has(ids[py * w + px])) return { x: f.x, y: f.y }
  let best = Infinity, at = -1
  if (!exact) for (let i = 0; i < ids.length; i++) if (ids[i] && mine.has(ids[i])) { const d = ((i % w) - px) ** 2 + (Math.floor(i / w) - py) ** 2; if (d < best) { best = d; at = i } }
  if (at >= 0) return { x: ((at % w) + 0.5) / w, y: (Math.floor(at / w) + 0.5) / h }
  return inside ? { x: f.x, y: f.y, behind: true } : null
}
