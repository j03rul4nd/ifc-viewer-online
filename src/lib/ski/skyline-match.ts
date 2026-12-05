// ─── skyline-match ────────────────────────────────────────────────────────────
// PURE: find where a photo looks from the shape of its skyline. The DEM
// horizon (one elevation angle per azimuth, clockwise from north) is compared
// with the sky/terrain boundary found in the photo (one row per column) over
// candidate yaw / horizontal FOV / roll. Pitch is solved in closed form (the
// mean offset), so the score is a zero-mean correlation of the two curves.
//
// Camera model: pinhole, principal point at the image centre, square pixels.
// Column x looks at azimuth yaw + atan((x − cx)/f); row y sits at elevation
// pitch + atan((cy − y)/f) (small-angle split, fine for |pitch|,|roll| ≲ 10°).

export interface HorizonProfile {
  stepDeg: number
  elevDeg: ArrayLike<number>
}

export interface PhotoSkyline {
  width: number
  height: number
  /** Boundary row per column (0 = top); NaN where unknown. Length = width. */
  rows: ArrayLike<number>
}

export interface MatchOptions {
  /** Horizontal FOV range, degrees. Default [40, 75] (phone main/wide lenses). */
  fovRangeDeg?: [number, number]
  fovStepDeg?: number
  /** Only search yaw within ±yawWindowDeg of yawHintDeg (e.g. EXIF heading). */
  yawHintDeg?: number
  yawWindowDeg?: number
  /** Roll searched in ±rollMaxDeg. Default 3. */
  rollMaxDeg?: number
  /** Columns sampled (evenly). Default 160. */
  samples?: number
}

export interface CameraPose {
  yawDeg: number
  pitchDeg: number
  rollDeg: number
  hfovDeg: number
}

export interface MatchResult extends CameraPose {
  /** Zero-mean normalised correlation, −1..1. */
  score: number
  /** RMS residual after the pitch offset, degrees. */
  rmsDeg: number
}

const DEG = Math.PI / 180

export function horizonAngleAt(p: HorizonProfile, azDeg: number): number {
  const n = p.elevDeg.length
  const f = (((azDeg % 360) + 360) % 360) / p.stepDeg
  const i = Math.floor(f) % n, t = f - Math.floor(f)
  return p.elevDeg[i] * (1 - t) + p.elevDeg[(i + 1) % n] * t
}

export function focalPx(width: number, hfovDeg: number): number {
  return width / 2 / Math.tan((hfovDeg * DEG) / 2)
}

/** Image point → (azimuth, elevation) in degrees under a pose. */
export function pixelToAngles(x: number, y: number, w: number, h: number, pose: CameraPose): { az: number; el: number } {
  const f = focalPx(w, pose.hfovDeg)
  const r = pose.rollDeg * DEG
  const dx = x - w / 2, dy = h / 2 - y
  const u = dx * Math.cos(r) + dy * Math.sin(r)
  const v = -dx * Math.sin(r) + dy * Math.cos(r)
  return { az: pose.yawDeg + Math.atan(u / f) / DEG, el: pose.pitchDeg + Math.atan(v / f) / DEG }
}

/** (azimuth, elevation) → image point; null when behind the camera. */
export function anglesToPixel(az: number, el: number, w: number, h: number, pose: CameraPose): { x: number; y: number } | null {
  const da = ((az - pose.yawDeg) % 360 + 540) % 360 - 180
  if (Math.abs(da) >= 89) return null
  const f = focalPx(w, pose.hfovDeg)
  const u = f * Math.tan(da * DEG)
  const v = f * Math.tan((el - pose.pitchDeg) * DEG)
  const r = pose.rollDeg * DEG
  const dx = u * Math.cos(r) - v * Math.sin(r)
  const dy = u * Math.sin(r) + v * Math.cos(r)
  return { x: w / 2 + dx, y: h / 2 - dy }
}

interface Sample { dx: number; dy: number }

function evaluate(p: HorizonProfile, s: Sample[], w: number, yaw: number, fov: number, roll: number): { score: number; pitch: number; rms: number } {
  const f = focalPx(w, fov)
  const r = roll * DEG, c = Math.cos(r), sn = Math.sin(r)
  const n = s.length
  let sa = 0, sb = 0
  const a = new Float64Array(n), b = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const u = s[i].dx * c + s[i].dy * sn
    const v = -s[i].dx * sn + s[i].dy * c
    a[i] = Math.atan(v / f) / DEG // photo elevation without pitch
    b[i] = horizonAngleAt(p, yaw + Math.atan(u / f) / DEG)
    sa += a[i]; sb += b[i]
  }
  const ma = sa / n, mb = sb / n
  let sab = 0, saa = 0, sbb = 0
  for (let i = 0; i < n; i++) {
    const da = a[i] - ma, db = b[i] - mb
    sab += da * db; saa += da * da; sbb += db * db
  }
  const pitch = mb - ma
  let e2 = 0
  for (let i = 0; i < n; i++) { const e = a[i] + pitch - b[i]; e2 += e * e }
  const score = saa > 1e-12 && sbb > 1e-12 ? sab / Math.sqrt(saa * sbb) : 0
  return { score, pitch, rms: Math.sqrt(e2 / n) }
}

/** Exhaustive coarse search then local refinement. */
export function matchSkyline(profile: HorizonProfile, sky: PhotoSkyline, o: MatchOptions = {}): MatchResult | null {
  const { width: w, height: h } = sky
  const want = Math.max(8, o.samples ?? 160)
  const samples: Sample[] = []
  const stride = Math.max(1, Math.floor(w / want))
  for (let x = 0; x < w; x += stride) {
    const y = sky.rows[x]
    if (Number.isFinite(y)) samples.push({ dx: x + 0.5 - w / 2, dy: h / 2 - y })
  }
  if (samples.length < 8) return null
  const [f0, f1] = o.fovRangeDeg ?? [40, 75]
  const fStep = o.fovStepDeg ?? 2.5
  const rMax = o.rollMaxDeg ?? 3
  const yawFrom = o.yawHintDeg != null && o.yawWindowDeg != null ? o.yawHintDeg - o.yawWindowDeg : 0
  const yawTo = o.yawHintDeg != null && o.yawWindowDeg != null ? o.yawHintDeg + o.yawWindowDeg : 359.999

  let best = { yaw: 0, fov: f0, roll: 0, score: -Infinity, pitch: 0, rms: Infinity }
  const consider = (yaw: number, fov: number, roll: number): void => {
    const e = evaluate(profile, samples, w, yaw, fov, roll)
    if (e.score > best.score) best = { yaw, fov, roll, ...e }
  }
  for (let fov = f0; fov <= f1 + 1e-9; fov += fStep) {
    for (let yaw = yawFrom; yaw <= yawTo; yaw += 1) consider(yaw, fov, 0)
  }
  // Refine: shrinking steps around the best.
  for (const [dy, df, dr] of [[1, fStep / 2, 1], [0.25, 0.5, 0.5], [0.05, 0.1, 0.1]]) {
    const c = best
    for (let k = -4; k <= 4; k++) for (let j = -2; j <= 2; j++) for (let m = -2; m <= 2; m++) {
      const fov = c.fov + j * df, roll = c.roll + m * dr
      if (fov < f0 - fStep || fov > f1 + fStep || Math.abs(roll) > rMax) continue
      consider(c.yaw + k * dy, fov, roll)
    }
  }
  const yawDeg = ((best.yaw % 360) + 360) % 360
  return { yawDeg, pitchDeg: best.pitch, rollDeg: best.roll, hfovDeg: best.fov, score: best.score, rmsDeg: best.rms }
}
