import { describe, expect, it } from 'vitest'
import { parseOsmFeatures } from './osm-features'

const LAT = 47.378, LON = 8.536, KX = 111_320 * Math.cos((LAT * Math.PI) / 180)
let id = 1
const way = (pts: number[][], tags: Record<string, string>) => ({
  type: 'way', id: id++, tags, geometry: pts.map(([x, y]) => ({ lat: LAT + y / 111_132, lon: LON + x / KX })),
})
const box = (x0: number, y0: number, x1: number, y1: number, tags: Record<string, string>) =>
  way([[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]], tags)
const heights = (...els: unknown[]) => parseOsmFeatures({ elements: els }).filter((f) => f.kind === 'building').map((f) => f.height)
const track = (x: number, tags: Record<string, string> = {}) => way([[x, -100], [x, 200]], { railway: 'rail', ...tags })

describe('roofs over trains', () => {
  it('leaves room for people under the canopy of a platform', () => {
    const [h] = heights(box(0, 0, 8, 100, { railway: 'platform' }), box(1, 5, 7, 90, { building: 'roof' }))
    expect(h.heightM).toBeGreaterThan(4)
    expect(h.estimated).toBe(true)
  })

  it('clears the train and its wire, and grows with the tracks of a hall', () => {
    expect(heights(track(4), box(0, 0, 8, 60, { building: 'roof' }))[0].heightM).toBeGreaterThan(6.4)
    const hall = (n: number) => heights(...Array.from({ length: n }, (_, i) => track(5 + i * 5)), box(0, 0, 60, 90, { building: 'train_station', 'building:levels': '2' }))[0].heightM
    expect(hall(2)).toBeGreaterThan(8)
    expect(hall(8)).toBeGreaterThan(hall(2))
    expect(hall(11)).toBeLessThanOrEqual(14)
  })

  it('never touches a mapped height, a roof with no track, or one over a tunnel', () => {
    expect(heights(track(4), box(0, 0, 8, 60, { building: 'roof', height: '5' }))[0].heightM).toBe(5)
    const alone = heights(track(40), box(0, 0, 8, 60, { building: 'roof' }))[0].heightM
    expect(alone).toBeLessThan(4)
    expect(heights(track(4, { tunnel: 'yes', layer: '-1' }), box(0, 0, 8, 60, { building: 'roof' }))[0].heightM).toBe(alone)
  })
})
