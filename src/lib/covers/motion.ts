// ─── The movement of a clip ───────────────────────────────────────────────────
// A slow arc and back, on a cosine: it starts still, ends still, and its last
// frame meets its first. The photo of the cover is that first frame.

import { fit, type Pose, type V3, type Way } from './camera'

export interface Clip { seconds: number; fps: number; width: number; height: number }
export const CLIP: Clip = { seconds: 4.8, fps: 25, width: 640, height: 400 }
/** Whole arc, radians. */
export const ARC = (36 * Math.PI) / 180

/** 0 at both ends of the clip and 1 in the middle, with no speed in any of the three. */
export const swing = (t: number): number => (1 - Math.cos(2 * Math.PI * t)) / 2

export const frames = (c: Clip): number => Math.round(c.seconds * c.fps)

/** The way at each moment: around, and a little lower half way, so that near and far move apart. */
export const wayAt = (from: Way, hand: 1 | -1, t: number, arc = ARC): Way => { const s = swing(t); return { azimuth: from.azimuth + hand * arc * s, up: from.up * (1 - 0.14 * s) } }

const STOPS = 9
/**
 * The camera along the arc. In each direction the frame needs another distance;
 * following it to the letter would breathe, so it goes along a soft curve that is
 * never nearer than what is needed, and starts exactly in the photo.
 */
export function cameraPath(points: ArrayLike<number>, from: Way, hand: 1 | -1, aspect: number, o: Parameters<typeof fit>[3] = {}, arc = ARC): (t: number) => Pose {
  const poses = Array.from({ length: STOPS }, (_, i) => { const s = i / (STOPS - 1); return fit(points, { azimuth: from.azimuth + hand * arc * s, up: from.up * (1 - 0.14 * s) }, aspect, o) })
  const far = poses.map((p) => Math.hypot(...p.eye.map((x, k) => x - p.target[k])))
  // Distance = d0 + a·s + b·s²: the lowest such curve through the photo that is over all the stops.
  const d0 = far[0]
  let best = { a: 0, b: 0, cost: Infinity }
  for (let i = 0; i <= 40; i++) {
    const a = d0 * (-0.6 + i * 0.03)
    let b = -Infinity
    for (let k = 1; k < STOPS; k++) { const s = k / (STOPS - 1); b = Math.max(b, (far[k] - d0 - a * s) / (s * s)) }
    let cost = 0
    for (let k = 1; k < STOPS; k++) { const s = k / (STOPS - 1); cost += (d0 + a * s + b * s * s - far[k]) ** 2 }
    cost += (b * b + a * a) * 0.02
    if (cost < best.cost) best = { a, b, cost }
  }
  const mix = (l: V3[], s: number): V3 => { const x = s * (STOPS - 1), i = Math.min(STOPS - 2, Math.floor(x)), f = x - i; return l[i].map((v, k) => v + (l[i + 1][k] - v) * f) as V3 }
  const targets = smooth(poses.map((p) => p.target))
  return (t) => {
    const s = swing(t), way = wayAt(from, hand, t, arc), target = mix(targets, s), d = d0 + best.a * s + best.b * s * s
    const dir: V3 = [Math.cos(way.up) * Math.cos(way.azimuth), Math.sin(way.up), Math.cos(way.up) * Math.sin(way.azimuth)]
    return { eye: [target[0] + dir[0] * d, target[1] + dir[1] * d, target[2] + dir[2] * d], target, fov: poses[0].fov }
  }
}
/** The ends stay; what is between them goes to the mean of its neighbours. */
function smooth(l: V3[]): V3[] {
  let out = l
  for (let r = 0; r < 6; r++) out = out.map((p, i) => (i === 0 || i === out.length - 1 ? p : (p.map((x, k) => (out[i - 1][k] + 2 * x + out[i + 1][k]) / 4) as V3)))
  return out
}
