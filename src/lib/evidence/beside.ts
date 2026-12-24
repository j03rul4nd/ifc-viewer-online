// ─── The model from where the photo was taken ────────────────────────────────
// Pure. In the axes of the scene: x east, y up, z towards the south.

import type { PlanPoint, Storey } from './types'

/** Height of the eyes over the floor when nobody says another. */
export const EYE_M = 1.6

export interface Camera { eye: [number, number, number]; target: [number, number, number]; /** Vertical, in degrees. */ field: number }

/** `pitch`: degrees over the horizon, only when a drone says it. */
export function cameraOf(at: PlanPoint, deg: number, field: { v: number }, storey: Pick<Storey, 'z'>, pitch = 0, height = EYE_M): Camera {
  const a = (deg * Math.PI) / 180, p = (Math.max(-89, Math.min(89, pitch)) * Math.PI) / 180, y = storey.z + height, far = 5
  return { eye: [at.x, y, -at.y], target: [at.x + Math.sin(a) * Math.cos(p) * far, y + Math.sin(p) * far, -(at.y + Math.cos(a) * Math.cos(p) * far)], field: Math.max(15, Math.min(110, field.v)) }
}
