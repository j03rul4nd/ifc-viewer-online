import { describe, expect, it } from 'vitest'
import { buildBuildingContact, CONTACT_RADIUS_M } from './building-contact'
import { metresToNormalized } from './geo-math'

const lat0 = 41.39, lon0 = 2.16
const dLat = 1 / 111_195, dLon = 1 / (111_195 * Math.cos((lat0 * Math.PI) / 180))
const box = (x: number, y: number, w: number, h: number, extra = {}) => ({
  id: 'b', ring: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map(([a, b]) => ({ lat: lat0 + b * dLat, lon: lon0 + a * dLon })),
  height: { heightM: 20, minHeightM: 0, estimated: false }, ...extra,
})
const OPTS = { anchorLat: lat0, anchorLon: lon0 }

describe('ground occlusion', () => {
  it('rings a building 3 m out, dark at the wall and nothing at the rim', () => {
    const m = buildBuildingContact([box(0, 0, 12, 10)], OPTS)!
    const p = m.geometry.getAttribute('position'), a = m.geometry.getAttribute('aShade')
    const k = metresToNormalized(lat0)
    let minX = Infinity
    for (let i = 0; i < p.count; i++) {
      minX = Math.min(minX, p.getX(i) / k)
      const inside = p.getX(i) / k > -0.1 && p.getX(i) / k < 12.1 && p.getY(i) / k > -0.1 && p.getY(i) / k < 10.1
      expect(a.getX(i) > 0).toBe(inside)
    }
    expect(minX).toBeCloseTo(-CONTACT_RADIUS_M, 1)
  })
  it('faces up whichever way the ring was traced', () => {
    for (const rev of [false, true]) {
      const b = box(0, 0, 12, 10); if (rev) b.ring.reverse()
      const g = buildBuildingContact([b], OPTS)!.geometry
      const p = g.getAttribute('position'), ix = g.index!
      for (let t = 0; t < ix.count; t += 3) {
        const [i, j, l] = [ix.getX(t), ix.getX(t + 1), ix.getX(t + 2)]
        expect((p.getX(j) - p.getX(i)) * (p.getY(l) - p.getY(i)) - (p.getY(j) - p.getY(i)) * (p.getX(l) - p.getX(i))).toBeGreaterThan(0)
      }
    }
  })
  it('follows the ground, and skips what does not touch it', () => {
    const g = buildBuildingContact([box(0, 0, 40, 10)], { ...OPTS, anchorElevationM: 0, sampleGroundM: (nx) => nx * 1e5 })!.geometry
    g.computeBoundingBox()
    expect(g.boundingBox!.max.z).toBeGreaterThan(g.boundingBox!.min.z)
    expect(buildBuildingContact([box(0, 0, 12, 10, { height: { heightM: 20, minHeightM: 6, estimated: false } })], OPTS)).toBeNull()
    expect(buildBuildingContact([box(2000, 0, 12, 10)], OPTS)).toBeNull()
  })
})
