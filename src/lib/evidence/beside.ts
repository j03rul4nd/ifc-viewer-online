// ─── The model from where the photo was taken ────────────────────────────────
// Pure. In the axes of the scene: x east, y up, z towards the south.

import { axesOf, fieldDown, type P3, type Pose } from './camera'
import type { PlanPoint, Storey } from './types'

/** Height of the eyes over the floor when nobody says another. */
export const EYE_M = 1.6

export interface Camera { eye: [number, number, number]; target: [number, number, number]; /** Vertical, in degrees. */ field: number; /** Whoever held the camera had it turned so many degrees clockwise. */ roll?: number }

/** `pitch`: degrees over the horizon, only when a drone says it. */
export function cameraOf(at: PlanPoint, deg: number, field: { v: number }, storey: Pick<Storey, 'z'>, pitch = 0, height = EYE_M): Camera {
  const a = (deg * Math.PI) / 180, p = (Math.max(-89, Math.min(89, pitch)) * Math.PI) / 180, y = storey.z + height, far = 5
  return { eye: [at.x, y, -at.y], target: [at.x + Math.sin(a) * Math.cos(p) * far, y + Math.sin(p) * far, -(at.y + Math.cos(a) * Math.cos(p) * far)], field: Math.max(15, Math.min(110, field.v)) }
}

/** The same as a photo laid over the model. */
export function cameraFrom(p: Pose): Camera {
  const { ahead: [x, y, z] } = axesOf(p), far = 5
  return { eye: [p.eye[0], p.eye[2], -p.eye[1]], target: [p.eye[0] + x * far, p.eye[2] + z * far, -(p.eye[1] + y * far)], field: fieldDown(p), roll: p.roll }
}
/** A picture that is turned needs a bigger frame around it: how much wider and taller, and the lens for it. */
export function frameFor(field: number, roll: number, shape: number): { w: number; h: number; field: number } {
  const c = Math.abs(Math.cos((roll * Math.PI) / 180)), s = Math.abs(Math.sin((roll * Math.PI) / 180)), h = c + s * shape
  return { w: c + s / shape, h, field: (Math.atan(Math.tan((field * Math.PI) / 360) * h) * 360) / Math.PI }
}

interface Vec { x: number; y: number; z: number }
/** What the viewer says of its camera, as a photo of the model. `shift`: from its scene to the metres of the project, in the axes of the scene. */
export function poseSeen(c: { position: Vec; direction: Vec; up?: Vec; fovDeg: number; aspect?: number }, shift: Vec): Pose {
  const eye: P3 = [c.position.x + shift.x, -(c.position.z + shift.z), c.position.y + shift.y], [x, y, z] = [c.direction.x, -c.direction.z, c.direction.y], shape = c.aspect || 1
  // Straight down or up, where it looks says nothing of how it is turned: the top of the picture does.
  const flat = Math.hypot(x, y) < 1e-3 && c.up ? [c.up.x * -Math.sign(z), -c.up.z * -Math.sign(z)] : [x, y]
  return { eye, look: ((Math.atan2(flat[0], flat[1]) * 180) / Math.PI + 360) % 360, tilt: (Math.asin(Math.max(-1, Math.min(1, z / (Math.hypot(x, y, z) || 1)))) * 180) / Math.PI, roll: 0, field: (Math.atan(Math.tan((c.fovDeg * Math.PI) / 360) * shape) * 360) / Math.PI, shape }
}
