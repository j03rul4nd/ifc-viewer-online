// ─── A splat dropped on its own, without its capture ─────────────────────────
// A splat trained from a COLMAP project keeps COLMAP's world frame: Y points
// down and the ground is tilted by however the first camera was held. With the
// project in the scene, splat-align takes the capture's levelling; without it
// the splat opened tilted (often upside down) and wrapped in its smeared sky,
// which in a clip read as a dark smudge. For a site capture (wide and flat, a
// drone over buildings) the ground is the plane of least spread and buildings
// stick UP out of it, so both the tilt and the sign can be read from the
// splat centres. Anything not clearly flat is left as authored.

import * as THREE from 'three'

export interface LooseSplatFrame {
  /** Rotation that takes the splat's ground normal to +Y. */
  quaternion: THREE.Quaternion
  /** Crop in the splat's own frame (same shape as splat-align's). */
  crop: { center: THREE.Vector3; radius: number; up: THREE.Vector3; top: number; maxSize: number }
  /** Height of the site's ground above `crop.center`, along `crop.up` (usually negative). */
  ground: number
}

/** Share of the subject's splats taken to lie under its ground (stray splats below it). */
const GROUND_QUANTILE = 0.05

/** Smallest spread / middle spread below which a cloud counts as a flat site. */
export const FLAT_RATIO = 0.25
/** Tilts smaller than this are left alone (already levelled). */
export const MIN_TILT_DEG = 12

const median = (a: number[]): number => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] }
const quantile = (sorted: number[], q: number): number => sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(sorted.length * q)))]

/** Eigen decomposition of a symmetric 3×3 (Jacobi). Columns of `vectors` pair with `values`. */
export function symmetricEigen3(m: number[][]): { values: number[]; vectors: number[][] } {
  const a = m.map((r) => [...r])
  const v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
  for (let sweep = 0; sweep < 50; sweep++) {
    let p = 0, q = 1
    if (Math.abs(a[0][2]) > Math.abs(a[p][q])) { p = 0; q = 2 }
    if (Math.abs(a[1][2]) > Math.abs(a[p][q])) { p = 1; q = 2 }
    if (Math.abs(a[p][q]) < 1e-12) break
    const theta = (a[q][q] - a[p][p]) / (2 * a[p][q])
    const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1))
    const c = 1 / Math.sqrt(t * t + 1), s = t * c
    for (let k = 0; k < 3; k++) {
      const akp = a[k][p], akq = a[k][q]
      a[k][p] = c * akp - s * akq; a[k][q] = s * akp + c * akq
    }
    for (let k = 0; k < 3; k++) {
      const apk = a[p][k], aqk = a[q][k]
      a[p][k] = c * apk - s * aqk; a[q][k] = s * apk + c * aqk
    }
    for (let k = 0; k < 3; k++) {
      const vkp = v[k][p], vkq = v[k][q]
      v[k][p] = c * vkp - s * vkq; v[k][q] = s * vkp + c * vkq
    }
  }
  return { values: [a[0][0], a[1][1], a[2][2]], vectors: v }
}

/**
 * Read a level frame and a floater crop out of splat centres (x,y,z triplets,
 * already subsampled). Null when the cloud is not a flat site or too small.
 */
export function looseSplatFrame(centres: ArrayLike<number>): LooseSplatFrame | null {
  const n = Math.floor(centres.length / 3)
  if (n < 200) return null
  const xs: number[] = [], ys: number[] = [], zs: number[] = []
  for (let i = 0; i < n; i++) { xs.push(centres[i * 3]); ys.push(centres[i * 3 + 1]); zs.push(centres[i * 3 + 2]) }
  const c = new THREE.Vector3(median(xs), median(ys), median(zs))
  const d: number[] = []
  for (let i = 0; i < n; i++) d.push(Math.hypot(xs[i] - c.x, ys[i] - c.y, zs[i] - c.z))
  const core = quantile([...d].sort((x, y) => x - y), 0.5)
  if (!(core > 0)) return null

  const cov = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
  let k = 0
  for (let i = 0; i < n; i++) {
    if (d[i] > core) continue
    const p = [xs[i] - c.x, ys[i] - c.y, zs[i] - c.z]
    for (let r = 0; r < 3; r++) for (let s = 0; s < 3; s++) cov[r][s] += p[r] * p[s]
    k++
  }
  if (k < 100) return null
  const { values, vectors } = symmetricEigen3(cov)
  const order = [0, 1, 2].sort((a, b) => values[a] - values[b])
  if (!(values[order[0]] < FLAT_RATIO * values[order[1]])) return null
  const up = new THREE.Vector3(vectors[0][order[0]], vectors[1][order[0]], vectors[2][order[0]]).normalize()

  // Buildings rise out of the ground: heights skew towards "up".
  const hs: number[] = []
  for (let i = 0; i < n; i++) if (d[i] <= core * 1.6) hs.push((xs[i] - c.x) * up.x + (ys[i] - c.y) * up.y + (zs[i] - c.z) * up.z)
  const mean = hs.reduce((s, h) => s + h, 0) / hs.length
  let m2 = 0, m3 = 0
  for (const h of hs) { m2 += (h - mean) ** 2; m3 += (h - mean) ** 3 }
  if (m3 < 0) up.negate()
  void m2

  const Y = new THREE.Vector3(0, 1, 0)
  const tilt = (Math.acos(Math.min(1, Math.max(-1, up.dot(Y)))) * 180) / Math.PI
  const quaternion = tilt < MIN_TILT_DEG ? new THREE.Quaternion() : new THREE.Quaternion().setFromUnitVectors(up, Y)
  const sorted = hs.map((h) => (m3 < 0 ? -h : h)).sort((a, b) => a - b)
  // hs were measured on the pre-flip axis; after a flip they change sign.
  const top = quantile(sorted, 0.98)
  return {
    quaternion,
    crop: { center: c, radius: core * 1.5, up, top: top + core * 0.08, maxSize: core * 0.04 },
    ground: quantile(sorted, GROUND_QUANTILE),
  }
}

/**
 * Level a loose splat and stand its ground on the scene floor (y = 0). Its
 * height was wherever the first camera happened to be, which left aerial
 * captures hanging metres under the grid. A splat that arrives level is not
 * moved: its author chose its frame, and it may share it with an IFC or a
 * neighbouring tile.
 */
export function seatLooseSplat(object: THREE.Object3D, f: LooseSplatFrame): void {
  if (f.quaternion.equals(new THREE.Quaternion())) return
  object.quaternion.premultiply(f.quaternion)
  object.updateMatrixWorld(true)
  const ground = f.crop.center.clone().addScaledVector(f.crop.up, f.ground).applyMatrix4(object.matrixWorld)
  object.position.y -= ground.y
  object.updateMatrixWorld(true)
}

/** Up to `max` centres of a Spark mesh (opaque enough to count). */
export function sampleSplatCentres(mesh: THREE.Object3D, max = 40_000): Float32Array | null {
  const m = mesh as unknown as { forEachSplat?: (cb: (i: number, c: THREE.Vector3, s: THREE.Vector3, q: THREE.Quaternion, o: number) => void) => void; numSplats?: number }
  if (typeof m.forEachSplat !== 'function') return null
  const total = m.numSplats ?? 0
  const step = Math.max(1, Math.floor(total / max))
  const out: number[] = []
  m.forEachSplat((i, c, _s, _q, o) => { if (i % step === 0 && o > 0.3) out.push(c.x, c.y, c.z) })
  return out.length ? new Float32Array(out) : null
}
