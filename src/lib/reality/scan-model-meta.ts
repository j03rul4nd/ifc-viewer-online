// ─── A clean model derived from a scan: sidecar, pairing, placement ──────────
// A scan can travel with a companion model: `model.glb` (walls, slabs, roof,
// arches as simple solids, fitted on the scan) plus `model.json` saying which
// frame its vertices are in and how well it fits. Dropped together with the
// scan, the model attaches to it and follows its placement.
//
// Pure: no three.js scene, no DOM. The runtime is scan-model.ts.

/** Frame the GLB's vertices are in, after `toScan`. */
export type ScanModelFrame =
  /** COLMAP / splat coordinates (a splat trained on that reconstruction shares them). */
  | 'colmap'
  /** A point cloud's own file coordinates (LAS/LAZ), before the viewer re-centres it. */
  | 'pointcloud'

export interface ScanModelMeta {
  kind: 'scan-model'
  version: 1
  frame: ScanModelFrame
  /** Column-major 4×4 taking GLB coordinates to the scan's coordinates. */
  toScan: number[]
  /** RMS distance from the scan's points to the model, in scan units. */
  rms: number
  /** RMS as a share of the model's diagonal (0.01 = 1 %), when known. */
  rmsRelative?: number
  /** Up axis of the scan's own file (a Z-up LAS lays onto the Y-up scene). */
  upAxis?: 'y' | 'z'
  units?: string
  parts?: string[]
  method?: string
}

export const IDENTITY_MATRIX: readonly number[] = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]

/** Validate a `model.json`. Returns null when it is not a scan-model sidecar. */
export function parseScanModelMeta(raw: unknown): ScanModelMeta | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  if (o.kind !== 'scan-model' || o.version !== 1) return null
  if (o.frame !== 'colmap' && o.frame !== 'pointcloud') return null
  const toScan = o.toScan === undefined ? [...IDENTITY_MATRIX] : o.toScan
  if (!Array.isArray(toScan) || toScan.length !== 16 || !toScan.every((v) => typeof v === 'number' && Number.isFinite(v))) return null
  const rms = typeof o.rms === 'number' && Number.isFinite(o.rms) && o.rms >= 0 ? o.rms : NaN
  if (Number.isNaN(rms)) return null
  const meta: ScanModelMeta = { kind: 'scan-model', version: 1, frame: o.frame, toScan: toScan as number[], rms }
  if (typeof o.rmsRelative === 'number' && Number.isFinite(o.rmsRelative)) meta.rmsRelative = o.rmsRelative
  if (o.upAxis === 'y' || o.upAxis === 'z') meta.upAxis = o.upAxis
  if (typeof o.units === 'string') meta.units = o.units
  if (Array.isArray(o.parts)) meta.parts = o.parts.filter((p): p is string => typeof p === 'string')
  if (typeof o.method === 'string') meta.method = o.method
  return meta
}

const stem = (name: string): string => name.replace(/\.[^./\\]+$/, '').toLowerCase()
const ext = (name: string): string => (/\.([^./\\]+)$/.exec(name)?.[1] ?? '').toLowerCase()

export interface ScanModelPair<F extends { name: string }> {
  glb: F
  meta: F
}

/**
 * Pick a companion model out of a drop: a `.glb` and a `.json` with the same
 * stem (`model.glb` + `model.json`). The JSON still has to say `scan-model`;
 * a pair whose JSON does not goes back to the normal routing.
 */
export function splitScanModelDrop<F extends { name: string }>(files: readonly F[]): { pair: ScanModelPair<F> | null; rest: F[] } {
  const jsons = new Map<string, F>()
  for (const f of files) if (ext(f.name) === 'json' && !/\.scene\.json$/i.test(f.name)) jsons.set(stem(f.name), f)
  const glb = files.find((f) => ext(f.name) === 'glb' && jsons.has(stem(f.name)))
  if (!glb) return { pair: null, rest: [...files] }
  const meta = jsons.get(stem(glb.name))!
  return { pair: { glb, meta }, rest: files.filter((f) => f !== glb && f !== meta) }
}

/** a × b, column-major 4×4. */
export function mul4(a: readonly number[], b: readonly number[]): number[] {
  const out = new Array<number>(16).fill(0)
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    let s = 0
    for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]
    out[c * 4 + r] = s
  }
  return out
}

export function translation4(x: number, y: number, z: number): number[] {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]
}

/**
 * Local matrix of the model under the scan's own scene object.
 * - colmap: the capture / splat object already holds COLMAP coordinates, so `toScan` alone.
 * - pointcloud: the cloud's root holds file coordinates minus its source origin.
 */
export function scanModelLocalMatrix(meta: Pick<ScanModelMeta, 'frame' | 'toScan'>, sourceOrigin?: { x: number; y: number; z: number }): number[] {
  if (meta.frame === 'pointcloud' && sourceOrigin) return mul4(translation4(-sourceOrigin.x, -sourceOrigin.y, -sourceOrigin.z), meta.toScan)
  return [...meta.toScan]
}

/** "0.70 m RMS" / "0.8 % RMS": how the inspector states the fit. */
export function formatScanModelFit(meta: Pick<ScanModelMeta, 'rms' | 'rmsRelative' | 'units'>): string {
  if (meta.units === 'm') return `${meta.rms < 1 ? meta.rms.toFixed(2) : meta.rms.toFixed(1)} m`
  if (typeof meta.rmsRelative === 'number') return `${(meta.rmsRelative * 100).toFixed(1)} %`
  return meta.rms.toPrecision(2)
}

/** Opacity of the model for the inspector's two switches. */
export const SEE_THROUGH_OPACITY = 0.45
export function scanModelOpacity(shown: boolean, seeThrough: boolean): number {
  return shown ? (seeThrough ? SEE_THROUGH_OPACITY : 1) : 0
}

/**
 * Height-ordered reveal: the share of the model (from its base up) drawn at
 * progress p. The top keeps a small soft band so the cut never looks like a
 * hard slab. Returns the cut height between `minY` and `maxY`.
 */
export function revealCutHeight(minY: number, maxY: number, p: number): number {
  const q = Math.max(0, Math.min(1, p))
  if (q >= 1) return Number.POSITIVE_INFINITY
  return minY + (maxY - minY) * q
}
