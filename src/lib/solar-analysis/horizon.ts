// ─── horizon ──────────────────────────────────────────────────────────────────
// PURE, worker-safe: the far horizon of a site from a wide elevation grid —
// the mountains the shadow map cannot see, because the 3D terrain patch ends
// a few hundred metres out. One elevation angle per azimuth (1° by default),
// clockwise from true north, with earth curvature and standard refraction.
//
// HOW. From the observer, march outwards along each azimuth over the grid
// (bilinear), and keep the steepest angle seen:
//   angle = atan((z(d) − drop(d) − z0) / d),   drop = d² · (1 − k) / (2R)
// k = 0.13 is the usual terrestrial refraction coefficient. The step grows with
// the distance (half a cell near, ~1 % of the distance far): beyond a few km a
// cell is a fraction of a degree, and 360 rays × a few hundred samples is
// nothing even on a phone.
//
// Validated against PVGIS' own DEM horizon (offline fixtures, horizon.test.ts).
// The value is DEM-derived: never an official figure.

import type { HeightGrid, Provenance } from '../geo/elevation/types'

const R_EARTH = 6371000
const M_PER_DEG = 111320
const DEG = Math.PI / 180

/** Grids above this are refused (≈16 MB of Float32): downsample first. */
export const MAX_HORIZON_CELLS = 2048 * 2048

export interface HorizonOptions {
  lat: number
  lon: number
  /** Eye height above the ground, metres. Default 2 (a roof is higher: pass it). */
  observerHeightM?: number
  /** Absolute observer elevation; overrides ground + observerHeightM. */
  observerElevationM?: number
  /** Azimuth step, degrees. Default 1 (360 values). */
  azStepDeg?: number
  /** Ignore terrain closer than this, metres (the 3D terrain covers it). Default half a cell. */
  minDistM?: number
  /** Look this far, metres. Default: to the grid's edge. */
  maxDistM?: number
  /** Refraction coefficient. Default 0.13. */
  refractionK?: number
  /**
   * A finer grid around the site (e.g. 25–30 m over a few km). Where it has
   * data it is used instead of the wide one: in a steep valley the slope a few
   * hundred metres off decides the horizon, and a coarse cell flattens it.
   */
  near?: HeightGrid
}

export interface HorizonMask {
  /** Azimuth step, degrees; elevDeg[i] is at azimuth i · stepDeg (clockwise from north). */
  stepDeg: number
  /** Horizon elevation angle per azimuth, degrees (negative when the land falls away). */
  elevDeg: Float32Array
  observerElevationM: number
  maxDistM: number
  provenance: Provenance
}

/** Bilinear height at (lat, lon) on a north-up grid; NaN outside or on nodata. */
export function sampleGrid(g: HeightGrid, lat: number, lon: number): number {
  const [w, s, e, n] = g.bbox4326
  const fx = ((lon - w) / (e - w)) * g.nx - 0.5
  const fy = ((n - lat) / (n - s)) * g.ny - 0.5
  if (fx < 0 || fy < 0 || fx > g.nx - 1 || fy > g.ny - 1) return NaN
  const x0 = Math.min(g.nx - 2, Math.floor(fx)), y0 = Math.min(g.ny - 2, Math.floor(fy))
  const tx = fx - x0, ty = fy - y0
  const h = g.heights, k = y0 * g.nx + x0
  const a = h[k], b = h[k + 1], c = h[k + g.nx], d = h[k + g.nx + 1]
  return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty
}

export function horizonProvenance(g: HeightGrid, near?: HeightGrid): Provenance {
  return {
    ...g.provenance,
    method: 'shadow-map + DEM horizon',
    label: 'dem-derived',
    limitations: [
      ...g.provenance.limitations,
      `Far horizon from a ${Math.round(g.cellM)} m elevation grid${near ? `, ${Math.round(near.cellM)} m close in` : ''}; trees and buildings beyond the 3D scene are not in it`,
      'Earth curvature and refraction k = 0.13 applied',
    ],
  }
}

export function computeHorizon(g: HeightGrid, o: HorizonOptions): HorizonMask {
  const near = o.near
  if (g.nx * g.ny > MAX_HORIZON_CELLS || (near && near.nx * near.ny > MAX_HORIZON_CELLS)) {
    throw new Error('horizon: elevation grid too large, downsample it first')
  }
  const step = o.azStepDeg ?? 1
  const nAz = Math.round(360 / step)
  const k = o.refractionK ?? 0.13
  const cosLat = Math.cos(o.lat * DEG)
  const nearGround = near ? sampleGrid(near, o.lat, o.lon) : NaN
  const ground = Number.isFinite(nearGround) ? nearGround : sampleGrid(g, o.lat, o.lon)
  const z0 = o.observerElevationM ?? (Number.isFinite(ground) ? ground : 0) + (o.observerHeightM ?? 2)
  const cell = Math.max(1, g.cellM)
  const nearCell = near ? Math.max(1, near.cellM) : cell
  const minD = o.minDistM ?? 0.5 * nearCell
  // Distance to the grid's nearest edge along any direction bounds the useful reach.
  const [w, s, e, n] = g.bbox4326
  const edge = Math.min((o.lon - w) * M_PER_DEG * cosLat, (e - o.lon) * M_PER_DEG * cosLat, (o.lat - s) * M_PER_DEG, (n - o.lat) * M_PER_DEG)
  const maxD = o.maxDistM ?? Math.max(minD, edge)
  const drop = (1 - k) / (2 * R_EARTH)
  const elev = new Float32Array(nAz)

  for (let i = 0; i < nAz; i++) {
    const az = i * step * DEG
    const dN = Math.cos(az) / M_PER_DEG, dE = Math.sin(az) / (M_PER_DEG * cosLat)
    let best = -Infinity
    let inNear = !!near
    for (let d = minD; d <= maxD; d += Math.max((inNear ? nearCell : cell) * 0.5, d * 0.01)) {
      const la = o.lat + d * dN, lo = o.lon + d * dE
      let z = NaN
      if (inNear) {
        z = sampleGrid(near!, la, lo)
        if (!Number.isFinite(z)) { inNear = false; z = sampleGrid(g, la, lo) }
      } else z = sampleGrid(g, la, lo)
      if (!Number.isFinite(z)) continue
      const t = (z - d * d * drop - z0) / d
      if (t > best) best = t
    }
    elev[i] = Number.isFinite(best) ? Math.atan(best) / DEG : 0
  }
  return { stepDeg: step, elevDeg: elev, observerElevationM: z0, maxDistM: maxD, provenance: horizonProvenance(g, near) }
}

/** Horizon angle at an azimuth (degrees clockwise from north), linearly interpolated. */
export function horizonAt(m: Pick<HorizonMask, 'stepDeg' | 'elevDeg'>, azDeg: number): number {
  const n = m.elevDeg.length
  const f = ((((azDeg % 360) + 360) % 360) / m.stepDeg)
  const i = Math.floor(f) % n, t = f - Math.floor(f)
  return m.elevDeg[i] * (1 - t) + m.elevDeg[(i + 1) % n] * t
}

/** A sun at (az, alt) is hidden by the far horizon. */
export function belowHorizon(m: Pick<HorizonMask, 'stepDeg' | 'elevDeg'>, azDeg: number, altDeg: number): boolean {
  return altDeg <= horizonAt(m, azDeg)
}

/**
 * Share of the isotropic sky a horizontal surface still sees: (1/2π)∫cos²h dφ
 * (h clamped at 0 — land below eye level hides no sky).
 */
export function horizonSkyView(m: Pick<HorizonMask, 'elevDeg'>): number {
  let acc = 0
  for (let i = 0; i < m.elevDeg.length; i++) {
    const c = Math.cos(Math.max(0, m.elevDeg[i]) * DEG)
    acc += c * c
  }
  return acc / m.elevDeg.length
}
