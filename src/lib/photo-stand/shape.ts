// ─── Where a photo stands ────────────────────────────────────────────────────
// Pure. In the axes of the scene: x east, y up, z towards the south.

import { axesOf, type P3, type Pose } from '../evidence/camera'

export type V3 = [number, number, number]
/** `pose` in the metres of the project; `shift` takes the scene to them, in the axes of the scene. */
export interface Shot { id: string; pose: Pose; shift: V3 }

/** Metres before the eye. Near, so that no wall is between: a photo of a phone is there 1.5 m wide. */
export const AHEAD = 1.2
const put = (p: P3 | readonly number[], s: V3): V3 => [p[0] - s[0], p[2] - s[1], -p[1] - s[2]], turn = (d: readonly number[]): V3 => [d[0], d[2], -d[1]]

export function pictureOf(s: Shot, far = AHEAD): { eye: V3; right: V3; up: V3; ahead: V3; middle: V3; corners: [V3, V3, V3, V3]; w: number; h: number } {
  const x = axesOf(s.pose), eye = put(s.pose.eye, s.shift), right = turn(x.right), up = turn(x.up), ahead = turn(x.ahead), w = 2 * far * Math.tan((s.pose.field * Math.PI) / 360), h = w / s.pose.shape, middle = eye.map((v, i) => v + ahead[i] * far) as V3
  const at = (a: number, b: number): V3 => middle.map((v, i) => v + right[i] * a * (w / 2) + up[i] * b * (h / 2)) as V3
  return { eye, right, up, ahead, middle, corners: [at(-1, 1), at(1, 1), at(1, -1), at(-1, -1)], w, h }
}

/** Photos are taken from the corners, and a step back is behind the wall. From there, how near the camera begins to see: past the wall, and before the ring. `was`: where it began. */
export const beginsAt = (camera: V3, eye: V3, was: number): number => Math.max(was, Math.hypot(camera[0] - eye[0], camera[1] - eye[1], camera[2] - eye[2]) - 0.85)

/** Before the eye, and a step behind it and a little higher, turned to the photo. It stays inside of the level. */
export function stepBack(s: Shot): Record<'eye' | 'back', { position: V3; target: V3 }> {
  const { eye, middle, ahead, right } = pictureOf(s), flat = Math.hypot(ahead[0], ahead[2]) || 1, a: V3 = [ahead[0] / flat, 0, ahead[2] / flat]
  return { eye: { position: eye, target: middle }, back: { position: [eye[0] - a[0] * 2.3 + right[0] * 0.35, eye[1] + 0.75, eye[2] - a[2] * 2.3 + right[2] * 0.35], target: middle } }
}

/** The ring is this much under the lowest corner of the photo, so that it does not cover it, and never at the floor or under it. */
const UNDER = 0.06, LOWEST = 1.45, INNER = 0.5
/** What it sees and where the others look, as a ring lying under the photo. `points`: three for each triangle. */
export function roseOf(s: Shot, others: readonly Shot[]): { ring: V3[]; seen: V3[]; arrows: Array<{ id: string; points: V3[] }> } {
  const { eye, corners } = pictureOf(s), y = Math.max(eye[1] - LOWEST, Math.min(...corners.map((c) => c[1])) - UNDER), on = (deg: number, r: number): V3 => { const a = (deg * Math.PI) / 180; return [eye[0] + Math.sin(a) * r, y, eye[2] - Math.cos(a) * r] }, half = Math.min(170, s.pose.field) / 2, n = 12
  return {
    ring: Array.from({ length: 48 }, (_, i) => on((i * 360) / 48, INNER)),
    seen: Array.from({ length: n }, (_, i): V3[] => [on(0, 0), on(s.pose.look - half + (2 * half * i) / n, INNER), on(s.pose.look - half + (2 * half * (i + 1)) / n, INNER)]).flat(),
    arrows: others.filter((o) => o.id !== s.id).map((o) => ({ id: o.id, points: [on(o.pose.look, INNER + 0.24), on(o.pose.look - 9, INNER + 0.05), on(o.pose.look + 9, INNER + 0.05)] })),
  }
}
