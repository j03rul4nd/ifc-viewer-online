import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import soldeu from './__fixtures__/ski/soldeu-base.json'
import { extractSkiContext } from './ski-context'
import { createSkiMapLayer, dockPoint, withAlpineRoofs } from './ski-context-layer'
import { latLonToNormalized, metresToNormalized } from './geo-math'
import type { OsmFeature } from './osm-features'
import { skiGroundActive } from '../ski/ski-ground-shader'
import type { LayerMeshOptions } from './osm-scene'

const run = <T,>(steps: Generator<unknown, T>): T => { for (;;) { const r = steps.next(); if (r.done) return r.value } }
const at = { lat: 42.5765, lon: 1.6675 }

describe('ski area on the map', () => {
  it('lies white on the relief before the area is built, and gives it back', () => {
    const layer = createSkiMapLayer(), root = new THREE.Group(), c = latLonToNormalized(at.lat, at.lon)
    const opts = { anchorLat: at.lat, anchorElevationM: 1800, sampleGroundM: (_: number, ny: number) => 1800 + ((ny - c.ny) / metresToNormalized(at.lat)) / 3 } as unknown as LayerMeshOptions
    const white = (measured: boolean): void => run(layer.whitenSteps(opts, at, root, measured) as Generator<unknown, void>)
    // Nothing known of the place: the ground stays as the map has it.
    white(false); expect(skiGroundActive()).toBe(false)
    white(true); expect(skiGroundActive()).toBe(true)
    // The answer of the map: no ski area here after all.
    run(layer.prepareSteps(null, at) as Generator<unknown, void>); layer.commit(root)
    expect(skiGroundActive()).toBe(false); expect(root.children).toHaveLength(0)
    run(layer.prepareSteps(extractSkiContext(soldeu)!, at) as Generator<unknown, void>)
    white(false); expect(skiGroundActive()).toBe(true); expect(root.children).toHaveLength(1)
    run(layer.buildSteps(opts, [], true) as Generator<unknown, void>); layer.commit(root)
    expect(root.children.map((o) => o.name)).toEqual(['ski-context'])
    white(true); expect(root.children).toHaveLength(1)
    layer.clear(); expect(skiGroundActive()).toBe(false); expect(root.children).toHaveLength(0)
  })

  it('builds, clears its pistes of trees and gives everything back', () => {
    const layer = createSkiMapLayer()
    const ski = extractSkiContext(soldeu)!
    run(layer.prepareSteps(ski, at) as Generator<unknown, void>)
    expect(layer.present).toBe(true)
    expect(layer.winter).toBe(true)
    // A point on a groomed run is cleared; one in the village is not.
    const p = ski.pistes.find((q) => !q.area && q.groomed && q.type === 'downhill')!
    const mid = p.line[Math.floor(p.line.length / 2)]
    const n = latLonToNormalized(mid[1], mid[0])
    expect(layer.clears(n.nx, n.ny)).toBe(true)

    const centre = latLonToNormalized(at.lat, at.lon)
    // A hillside rising north, 1 in 3.
    const sampleGroundM = (_: number, ny: number): number => 1800 + ((ny - centre.ny) / metresToNormalized(at.lat)) / 3
    const opts = { anchorLat: at.lat, anchorNx: centre.nx, anchorNy: centre.ny, anchorElevationM: 1800, sampleGroundM } as unknown as LayerMeshOptions
    run(layer.buildSteps(opts, [], true) as Generator<unknown, void>)
    const root = new THREE.Group()
    layer.commit(root)
    const stats = layer.stats()!
    expect(stats.pylons).toBeGreaterThan(4)
    expect(stats.vehicles).toBeGreaterThan(20)
    expect(stats.triangles).toBeLessThan(700_000)
    expect(stats.drawCalls).toBeLessThan(30)
    expect(stats.snowLineM).toBeLessThan(1800)
    layer.setWinter(false)
    expect(layer.winter).toBe(false)
    layer.clear()
    expect(root.children.length).toBe(0)
    expect(layer.stats()).toBeNull()
  })

  it('leaves the roofs of a town below the snow line bare, and its blocks as they are', () => {
    const layer = createSkiMapLayer()
    run(layer.prepareSteps(extractSkiContext(soldeu)!, at) as Generator<unknown, void>)
    const block = (id: string, m: number, heightM: number): OsmFeature => {
      const e = m / 81_900, n = m / 110_574, ring = [[0, 0], [e, 0], [e, n], [0, n]].map(([x, y]) => ({ lat: at.lat + y, lon: at.lon + x }))
      return { id, kind: 'building', ring, height: { heightM, minHeightM: 0, estimated: true }, style: {} } as unknown as OsmFeature
    }
    const town = [block('house', 12, 7), block('flats', 30, 18)]
    const up = (town0: number) => (lat: number, lon: number): number => (Math.hypot(lat - at.lat, lon - at.lon) < 1e-6 ? town0 : 1900)
    const [house, flats] = layer.village(town, up(1000))
    expect(layer.winter).toBe(true)
    expect(layer.white).toBe(false)
    expect(house.style.alpine).toBe(true)
    expect(flats.style.alpine).toBeUndefined()
    layer.village(town, up(1850))
    expect(layer.white).toBe(true)
  })

  it('draws a city cableway without turning the city into a ski village', () => {
    const cableway = { ...extractSkiContext(soldeu)!, pistes: [], laid: undefined }
    expect(cableway.lifts.length).toBeGreaterThan(0)
    const layer = createSkiMapLayer()
    run(layer.prepareSteps(cableway, at) as Generator<unknown, void>)
    expect(layer.present).toBe(true)
    expect(layer.resort).toBe(false)
    expect(layer.winter).toBe(false)
    // Not even when winter was left on from another place.
    layer.setWinter(true)
    expect(layer.winter).toBe(false)
  })

  it('is nothing at all without a ski area', () => {
    const layer = createSkiMapLayer()
    run(layer.prepareSteps(null, at) as Generator<unknown, void>)
    run(layer.buildSteps({} as LayerMeshOptions, [], true) as Generator<unknown, void>)
    const root = new THREE.Group()
    layer.commit(root)
    expect(layer.present).toBe(false)
    expect(layer.winter).toBe(false)
    expect(root.children.length).toBe(0)
  })
})

describe('a line that docks to a model', () => {
  const box = (x0: number, z0: number, x1: number, z1: number) => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }]

  it('comes in through the near wall, on its own axis', () => {
    // From the west along z = 0 to a mapped end short of the hall.
    const p = dockPoint({ x: 100, z: 0 }, { x: 0, z: 0 }, [box(110, -15, 150, 15)])
    expect(p.z).toBeCloseTo(0)
    expect(p.x).toBeCloseTo(116)
  })

  it('stays where it is mapped when its axis misses the model', () => {
    const end = { x: 100, z: 0 }
    expect(dockPoint(end, { x: 0, z: 0 }, [box(90, 20, 130, 40)])).toEqual(end)
  })
})

describe('roofs of a mountain village', () => {
  const house = (half: number, over: object = {}): OsmFeature => ({
    kind: 'building', id: 'w1',
    ring: [[-half, -half], [half, -half], [half, half], [-half, half], [-half, -half]].map(([x, y]) => ({ lat: 42.5 + y / 110_574, lon: 1.6 + x / (111_320 * Math.cos((42.5 * Math.PI) / 180)) })),
    style: { roofShape: 'flat', ...over },
  } as unknown as OsmFeature)

  it('pitches a small roof nobody mapped and leaves a mapped or a big one', () => {
    expect(withAlpineRoofs([house(6)])[0].style.roofShape).toBe('gabled')
    expect(withAlpineRoofs([house(6)])[0].style.roofTagged).toBeUndefined()
    expect(withAlpineRoofs([house(6, { roofTagged: true })])[0].style.roofShape).toBe('flat')
    expect(withAlpineRoofs([house(30)])[0].style.roofShape).toBe('flat')
  })
})
