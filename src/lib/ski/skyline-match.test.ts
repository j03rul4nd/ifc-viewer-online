import { describe, it, expect } from 'vitest'
import { computeHorizon } from '../solar-analysis/horizon'
import type { HeightGrid } from '../geo/elevation/types'
import { matchSkyline, anglesToPixel, pixelToAngles, horizonAngleAt, type CameraPose } from './skyline-match'

const LAT = 42.55, LON = 1.7
function coneGrid(): HeightGrid {
  const nx = 400, ny = 400, half = 20000
  const dLat = half / 111320, dLon = half / (111320 * Math.cos((LAT * Math.PI) / 180))
  const bbox: [number, number, number, number] = [LON - dLon, LAT - dLat, LON + dLon, LAT + dLat]
  const heights = new Float32Array(nx * ny)
  const cones = [{ e: 6000, n: 8000, h: 2900, r: 5000 }, { e: -9000, n: 3000, h: 2600, r: 7000 }]
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const e = -half + (i + 0.5) * ((2 * half) / nx), n = half - (j + 0.5) * ((2 * half) / ny)
    let z = 1500
    for (const c of cones) z = Math.max(z, c.h - ((c.h - 1500) * Math.hypot(e - c.e, n - c.n)) / c.r)
    heights[j * nx + i] = z
  }
  return { heights, nx, ny, bbox4326: bbox, cellM: 100, nodata: NaN, provenance: { sourceId: 'synthetic', limitations: [] } as unknown as HeightGrid['provenance'] }
}

function render(mask: { stepDeg: number; elevDeg: ArrayLike<number> }, pose: CameraPose, w: number, h: number, noise = 0): Float32Array {
  const rows = new Float32Array(w)
  for (let x = 0; x < w; x++) {
    let y = h / 2
    for (let k = 0; k < 6; k++) {
      const { az } = pixelToAngles(x + 0.5, y, w, h, pose)
      const p = anglesToPixel(az, horizonAngleAt(mask, az), w, h, pose)
      if (p) y = p.y
    }
    const jitter = noise ? (Math.abs(Math.sin(x * 12.9898) * 43758.5453) % 1 - 0.5) * 2 * noise : 0
    rows[x] = y + jitter
  }
  return rows
}

const yawErr = (a: number, b: number): number => Math.abs((((a - b) % 360) + 540) % 360 - 180)

describe('matchSkyline', () => {
  const mask = computeHorizon(coneGrid(), { lat: LAT, lon: LON })
  it('recovers a known yaw within 1 degree on a two-cone DEM', () => {
    for (const yaw of [20, 300]) {
      const pose = { yawDeg: yaw, pitchDeg: 3, rollDeg: 0, hfovDeg: 63 }
      const r = matchSkyline(mask, { width: 800, height: 600, rows: render(mask, pose, 800, 600) })!
      expect(yawErr(r.yawDeg, yaw)).toBeLessThan(1)
      expect(Math.abs(r.hfovDeg - 63)).toBeLessThan(3)
      expect(Math.abs(r.pitchDeg - 3)).toBeLessThan(0.5)
      expect(r.score).toBeGreaterThan(0.95)
    }
  })
  it('is robust to pixel noise and small roll', () => {
    const pose = { yawDeg: 45, pitchDeg: -1, rollDeg: 1.5, hfovDeg: 55 }
    const r = matchSkyline(mask, { width: 640, height: 480, rows: render(mask, pose, 640, 480, 2) })!
    expect(yawErr(r.yawDeg, 45)).toBeLessThan(1)
  })
  it('honours a yaw hint window', () => {
    const pose = { yawDeg: 20, pitchDeg: 0, rollDeg: 0, hfovDeg: 60 }
    const r = matchSkyline(mask, { width: 400, height: 300, rows: render(mask, pose, 400, 300) }, { yawHintDeg: 25, yawWindowDeg: 15 })!
    expect(yawErr(r.yawDeg, 20)).toBeLessThan(1)
  })
  it('returns null without enough skyline', () => {
    expect(matchSkyline(mask, { width: 100, height: 100, rows: new Float32Array(100).fill(NaN) })).toBeNull()
  })
})
