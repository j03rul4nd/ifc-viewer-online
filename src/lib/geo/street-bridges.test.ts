// Bridges between two banks, on real streets: cropped OpenStreetMap data
// (© contributors, ODbL), through the parser, the solver and the meshes.

import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { parseOsmFeatures, type OsmFeature } from './osm-features'
import { buildBridgeLayer, buildLinearLayer, groundFrameFor, solveSceneVertical, type LayerMeshOptions } from './osm-scene'
import { sceneStreetBridges } from './street-earthworks'
import { planStreetBridges, streetBridgeZ, type BridgeWay, type P2 } from './street-bridges'
import { bridgeEvidence, bridgeForm } from './bridge-form'
import { latLonToNormalized } from './geo-math'
import river from './__fixtures__/city/bridge-river.json'
import tram from './__fixtures__/city/bridge-tram.json'

/** Banks at 6 m, the river between them at 0. */
function scene(json: unknown, lat: number, lon: number, halfM: number, bearing: number): { features: OsmFeature[]; opts: LayerMeshOptions; mToN: number } {
  const features = parseOsmFeatures(json), o = latLonToNormalized(lat, lon)
  const opts: LayerMeshOptions = { anchorLat: lat, anchorLon: lon, quality: 'detailed', anchorElevationM: 6 }
  const mToN = groundFrameFor(opts).mToN, b = (bearing * Math.PI) / 180
  opts.sampleGroundM = (nx, ny) => {
    const s = Math.abs(((nx - o.nx) * Math.sin(b) + (ny - o.ny) * Math.cos(b)) / mToN)
    return 6 * Math.max(0, Math.min(1, (s - halfM) / 8))
  }
  opts.vertical = solveSceneVertical(features, opts)
  return { features, opts, mToN }
}

const SITES = [
  ['a wide road bridge with an underpass at its head', scene(river, 48.86345, 2.30155, 56, 20), 100, 30],
  ['trams, cars and pavements side by side', scene(tram, 47.3769, 8.5427, 22, 75), 40, 20],
] as const

describe.each(SITES)('street bridge: %s', (_name, s, minLength, minWidth) => {
  const bridges = sceneStreetBridges(s.features, s.opts)
  const main = [...bridges.list].sort((a, b) => b.lengthM * b.widthM - a.lengthM * a.widthM)[0]

  it('finds one deck for all the ways side by side', () => {
    expect(main).toBeDefined()
    expect(main.lengthM).toBeGreaterThan(minLength)
    expect(main.widthM).toBeGreaterThan(minWidth)
    expect(main.ways.length).toBeGreaterThan(4)
  })

  it('meets both banks on the ground, and climbs no steeper than a street', () => {
    const { slices } = main
    for (const end of [slices[0], slices[slices.length - 1]]) for (const t of [0.05, 0.5, 0.95]) {
      const p = { x: end.a.x + (end.b.x - end.a.x) * t, y: end.a.y + (end.b.y - end.a.y) * t }, l = main.levelM(p)
      expect(l.riseM).toBeLessThan(0.02)
    }
    for (const t of [0.1, 0.5, 0.9]) for (let i = 1; i < slices.length; i++) {
      const at = (c: (typeof slices)[number]): P2 => ({ x: c.a.x + (c.b.x - c.a.x) * t, y: c.a.y + (c.b.y - c.a.y) * t })
      const p = at(slices[i - 1]), q = at(slices[i]), a = main.levelM(p), b = main.levelM(q)
      const run = Math.hypot(q.x - p.x, q.y - p.y)
      expect(Math.abs(a.groundM + a.riseM - b.groundM - b.riseM)).toBeLessThan(run * 0.09 + 0.02)
    }
  })

  it('is as high for the ways on it as for the street drawn over it', () => {
    let seen = 0
    for (const id of main.ways) {
      const p = s.opts.vertical!.get(id)
      if (!p) continue
      p.points.forEach((q, i) => {
        const z = streetBridgeZ(s.opts.vertical, q.x, q.y)
        if (z === null) return
        seen++
        expect(Math.abs((p.elevationM[i] - 6) - z / s.mToN)).toBeLessThan(0.05)
      })
    }
    expect(seen).toBeGreaterThan(10)
  })

  it('lays asphalt all along the middle of each carriageway, on the deck', () => {
    const road = buildLinearLayer(s.features, 'road', s.opts)!.object
    const meshes: THREE.Mesh[] = []
    road.traverse((o) => { if ((o as THREE.Mesh).isMesh && !(o as THREE.InstancedMesh).isInstancedMesh && o.name !== 'osm-road-structures') meshes.push(o as THREE.Mesh) })
    road.updateMatrixWorld(true)
    for (const m of meshes) for (const mat of [m.material].flat()) mat.side = THREE.DoubleSide
    const ray = new THREE.Raycaster(), o = latLonToNormalized(s.opts.anchorLat, s.opts.anchorLon!)
    const cars = s.features.filter((f) => main.ways.includes(f.id) && f.functional === 'road')
    expect(cars.length).toBeGreaterThan(0)
    let looked = 0
    for (const f of cars) for (let i = 1; i < f.ring!.length; i++) for (const t of [0.3, 0.7]) {
      const a = latLonToNormalized(f.ring![i - 1].lat, f.ring![i - 1].lon), b = latLonToNormalized(f.ring![i].lat, f.ring![i].lon)
      const x = a.nx + (b.nx - a.nx) * t, y = a.ny + (b.ny - a.ny) * t, z = streetBridgeZ(s.opts.vertical, x, y)
      if (z === null || !main.along({ x: (x - o.nx) / s.mToN, y: (y - o.ny) / s.mToN })) continue
      ray.set(new THREE.Vector3(x, y, z + 40 * s.mToN), new THREE.Vector3(0, 0, -1))
      const hit = ray.intersectObjects(meshes, false)[0]
      looked++
      expect(hit).toBeDefined()
      const over = (hit.point.z - z) / s.mToN
      expect(over).toBeGreaterThan(0.05)
      expect(over).toBeLessThan(0.6)
    }
    expect(looked).toBeGreaterThan(5)
  })

  it('leaves its outline to the street', () => {
    if (!main.outline) return
    const rest = buildBridgeLayer(s.features.filter((f) => f.id === main.outline || f.kind !== 'bridge'), s.opts)
    let triangles = 0
    rest?.object.traverse((q) => { const g = (q as THREE.Mesh).geometry; if (g) triangles += g.index ? g.index.count / 3 : g.attributes.position.count / 3 })
    expect(triangles).toBe(0)
  })
})

describe('what is no street bridge', () => {
  const way = (id: string, points: P2[], structure: BridgeWay['structure'], functional: BridgeWay['functional'] = 'road'): BridgeWay =>
    ({ id, points, structure, functional, halfWidthM: 4, layer: structure === 'bridge' ? 1 : 0 })
  const line = (...x: number[]): P2[] => x.map((v) => ({ x: v, y: 0 }))
  const street = [way('a', line(-60, -20), 'ground'), way('b', line(-20, 20), 'bridge'), way('c', line(20, 60), 'ground')]

  it('a deck with a road under it keeps its own level', () => {
    expect(planStreetBridges(street, [], () => 0).list).toHaveLength(1)
    const under = way('u', [{ x: 0, y: -40 }, { x: 0, y: 40 }], 'ground')
    expect(planStreetBridges([...street, under], [], () => 0).list).toHaveLength(0)
  })
  it('a railway mapped as a tunnel under the span counts too', () => {
    const under = way('u', [{ x: 0, y: -40 }, { x: 0, y: 40 }], 'tunnel', 'railway')
    expect(planStreetBridges([...street, under], [], () => 0).list).toHaveLength(0)
  })
  it('a deck that ends in the air is a viaduct', () => {
    expect(planStreetBridges(street.slice(0, 2), [], () => 0).list).toHaveLength(0)
  })
  it('a footbridge is not a street', () => {
    expect(planStreetBridges([way('f', line(-20, 20), 'bridge', 'pedestrian')], [], () => 0).list).toHaveLength(0)
  })
})

describe('the form of a bridge', () => {
  it('is the mapped one where there is one', () => {
    const e = bridgeEvidence({ bridge: 'yes', 'bridge:structure': 'arch', 'bridge:material': 'stone' })!
    expect(bridgeForm([e], 80, 8)).toMatchObject({ kind: 'arch', stone: true, estimated: false })
  })
  it('is a guess otherwise, and says so', () => {
    expect(bridgeForm([], 80, 8)).toMatchObject({ kind: 'girder', estimated: true })
    expect(bridgeForm([bridgeEvidence({ bridge: 'yes', historic: 'bridge' })!], 80, 8)).toMatchObject({ kind: 'arch', stone: true, estimated: true })
  })
  it('puts no arch where there is no height for one, and no pier in midstream', () => {
    expect(bridgeForm([{ structure: 'arch' }], 80, 2).kind).toBe('girder')
    for (const l of [20, 60, 90, 130, 200, 400]) expect(bridgeForm([], l, 8).spans % 2).toBe(1)
  })
})
