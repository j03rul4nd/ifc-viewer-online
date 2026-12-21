import { describe, expect, it } from 'vitest'
import { CropCollector, strideFor, median, geoKeyDirectory } from './lidar-crop'
import { parseLasHeader, parseLasCrs } from '../las-reader'

describe('stride', () => {
  it('thins to the budget inside the circle', () => {
    // 22 M points per km², 150 m radius → ~1.55 M expected
    expect(strideFor(22_000_000, 1e6, 150, 1_200_000)).toBe(2)
    expect(strideFor(22_000_000, 1e6, 150, 4_000_000)).toBe(1)
    expect(strideFor(0, 1e6, 150, 1)).toBe(1)
  })
})

describe('crop → LAS', () => {
  it('keeps only points in the radius, writes a valid georeferenced LAS', () => {
    const c = new CropCollector({ centreE: 432500.37, centreN: 4583500.81, radiusM: 10, maxPoints: 100, epsg: 25831, keepEvery: 1 })
    c.push(432500.37, 4583500.81, 12.34, 255, 0, 10, 100, 2, 255)
    c.push(432505, 4583505, 13, 0, 255, 0, 0, 6, 255)
    c.push(432600, 4583600, 13, 0, 0, 0, 0, 2, 255) // outside
    expect(c.count).toBe(2)
    const las = c.toLas()
    const h = parseLasHeader(las)
    expect(h.numberOfPoints).toBe(2)
    expect(h.pointFormat).toBe(2)
    expect(h.min.x).toBeCloseTo(432500.37, 2)
    expect(h.max.y).toBeCloseTo(4583505, 2)
    expect(h.min.z).toBeCloseTo(12.34, 2)
    const crs = parseLasCrs(las.slice(h.headerSize, h.offsetToPointData), h.numberOfVlrs)
    expect(crs.epsg).toBe(25831)
    // first record decodes back to the absolute coordinates
    const v = new DataView(las, h.offsetToPointData)
    expect(v.getInt32(0, true) * h.scale.x + h.offset.x).toBeCloseTo(432500.37, 2)
    expect(v.getUint8(15)).toBe(2)
    expect(v.getUint16(20, true)).toBe(65535)
  })
  it('thins deterministically and caps at the budget', () => {
    const c = new CropCollector({ centreE: 0, centreN: 0, radiusM: 100, maxPoints: 3, epsg: 25830, keepEvery: 2 })
    for (let i = 0; i < 20; i++) c.push(i, 0, 0, 0, 0, 0, 0, 1, 255)
    expect(c.count).toBe(3)
    expect(c.full).toBe(true)
  })
  it('geokeys and median', () => {
    expect(new DataView(geoKeyDirectory(25829).buffer).getUint16(8 + 2 * 8 + 6, true)).toBe(25829)
    expect(median([3, 1, 2])).toBe(2)
    expect(median([])).toBeNull()
  })
})
