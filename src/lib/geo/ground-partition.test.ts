import { describe, expect, it } from 'vitest'
import { parseOsmFeatures } from './osm-features'
import { buildLinearLayer } from './osm-scene'
import { streetSurfaceSteps, EDGING, type StreetSurfaces, type SurfacePolygon } from './street-surface'
import plaza from './__fixtures__/city/plaza-floors.json'

// A big city square mapped the usual way: pedestrian areas of asphalt and of slabs
// laid over one another, across pavements, carriageways and islands.
let surfaces: StreetSurfaces | null = null
buildLinearLayer(parseOsmFeatures({ elements: plaza.elements } as Parameters<typeof parseOsmFeatures>[0]), 'road', {
  anchorLat: plaza.lat, anchorLon: plaza.lon, quality: 'detailed',
  joinStreets: function* (input) { surfaces = yield* streetSurfaceSteps(input); return surfaces },
})

const inRing = (r: ReadonlyArray<{ x: number; y: number }>, x: number, y: number): boolean => {
  let c = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    if ((r[i].y > y) !== (r[j].y > y) && x < ((r[j].x - r[i].x) * (y - r[i].y)) / (r[j].y - r[i].y) + r[i].x) c = !c
  }
  return c
}
const covers = (list: ReadonlyArray<SurfacePolygon>, x: number, y: number): number =>
  list.filter((p) => inRing(p.outer, x, y) && !p.holes.some((h) => inRing(h, x, y))).length

describe('the ground of a real square', () => {
  it('is one surface at every point', () => {
    const s = surfaces!
    expect(s.floors.length).toBeGreaterThan(1)
    const layers = [
      ...s.carriageway.map((g) => g.polygons), s.pavement, ...s.floors.map((g) => g.polygons),
      ...s.borders.filter((g) => g.key !== EDGING).map((g) => g.polygons),
    ]
    let paved = 0
    const twice: string[] = []
    for (let x = -90; x <= 90; x += 1.37) {
      for (let y = -90; y <= 90; y += 1.31) {
        const n = layers.reduce((sum, l) => sum + covers(l, x, y), 0)
        if (n > 0) paved++
        if (n > 1) twice.push(`${x.toFixed(2)},${y.toFixed(2)}:${layers.map((l) => covers(l, x, y)).join('')}`)
      }
    }
    expect(paved).toBeGreaterThan(6000)
    // Tiles meet edge to edge, so a sample can fall on a seam; a sheet over another cannot hide in that.
    expect(twice.length, twice.slice(0, 8).join(' ')).toBeLessThan(paved * 0.001)
  })
})
