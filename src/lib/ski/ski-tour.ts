// ─── ski-tour ─────────────────────────────────────────────────────────────────
// An automatic flythrough along one run or one lift: a chase camera that
// follows the line a little behind and above it, looking ahead. Produces
// both a dense camera path (sample(t) for a recorder driving the camera frame
// by frame) and a short Tour of stops, so the existing tour player and
// video capture can play it without knowing anything about skiing.
//
// Pure: plain numbers in, plain numbers out (no three.js).

import type { CameraState, Tour, TourStep, Vec3Like } from '../../types'

export interface FlyOptions {
  /** Camera height above the line, metres. */
  heightM?: number
  /** How far behind the current point the camera sits, metres. */
  behindM?: number
  /** How far ahead along the line it looks, metres. */
  lookAheadM?: number
  /** Ground speed along the line, m/s (drives duration). */
  speedMps?: number
}

export interface CameraPath {
  lengthM: number
  durationS: number
  /** Camera at normalised time t in [0, 1]. */
  sample(t: number): CameraState
}

const DEF: Required<FlyOptions> = { heightM: 60, behindM: 120, lookAheadM: 150, speedMps: 40 }

/** Point at a distance along a polyline (clamped), linear between vertices. */
export function pointAt(pts: readonly Vec3Like[], cum: readonly number[], d: number): Vec3Like {
  const total = cum[cum.length - 1]
  const s = Math.max(0, Math.min(total, d))
  let i = 1
  while (i < cum.length - 1 && cum[i] < s) i++
  const seg = cum[i] - cum[i - 1] || 1
  const t = (s - cum[i - 1]) / seg
  const a = pts[i - 1]; const b = pts[i]
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t }
}

function cumulative(pts: readonly Vec3Like[]): number[] {
  const cum = [0]
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]; const b = pts[i]
    cum.push(cum[i - 1] + Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z))
  }
  return cum
}

/** Chase-camera path along a scene polyline (a draped run or a lift cable). */
export function flythroughPath(pts: readonly Vec3Like[], options: FlyOptions = {}): CameraPath {
  if (pts.length < 2) throw new Error('ski-tour: a path needs at least two points.')
  const o = { ...DEF, ...options }
  const cum = cumulative(pts)
  const lengthM = cum[cum.length - 1]
  const sample = (t: number): CameraState => {
    const d = Math.max(0, Math.min(1, t)) * lengthM
    const here = pointAt(pts, cum, d)
    const target = pointAt(pts, cum, d + o.lookAheadM)
    const back = pointAt(pts, cum, d - o.behindM)
    // At the very start "behind" collapses onto "here": extrapolate backwards.
    let bx = back.x; let bz = back.z
    if (Math.hypot(here.x - back.x, here.z - back.z) < o.behindM * 0.5) {
      const dx = target.x - here.x; const dz = target.z - here.z
      const len = Math.hypot(dx, dz) || 1
      bx = here.x - dx / len * o.behindM; bz = here.z - dz / len * o.behindM
    }
    return {
      position: { x: bx, y: Math.max(here.y, back.y) + o.heightM, z: bz },
      target,
    }
  }
  return { lengthM, durationS: lengthM / Math.max(1, o.speedMps), sample }
}

/** The path as `stops` tour steps (first and last included) for the tour player / video export. */
export function skiTour(title: string, pts: readonly Vec3Like[], stops = 8, options: FlyOptions = {}): Tour {
  const path = flythroughPath(pts, options)
  const n = Math.max(2, Math.floor(stops))
  const steps: TourStep[] = []
  for (let i = 0; i < n; i++) {
    steps.push({ id: `ski-${i}`, camera: path.sample(i / (n - 1)), aspect: 16 / 9 } as TourStep)
  }
  return { id: `ski-tour-${Math.round(path.lengthM)}`, title, steps, createdFrom: 'auto' }
}
