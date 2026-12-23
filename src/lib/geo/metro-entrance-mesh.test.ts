import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import espanya from './__fixtures__/city/metro-espanya.json'
import { parseOsmFeatures } from './osm-features'
import { buildEntranceLayer } from './metro-entrance-mesh'

const { lat, lon } = espanya.centre
const features = parseOsmFeatures(espanya)
const mesh = (o: THREE.Object3D, name: string) => o.getObjectByName(`osm-street-access-${name}`) as THREE.Mesh

describe('entrances on the street', () => {
  it.each([
    ['flat map', {}],
    ['relief', { sampleGroundM: (nx: number, ny: number) => 30 + (nx + ny) * 2e5, anchorElevationM: 30 }],
  ])('builds finite geometry in three meshes: %s', (_name, over) => {
    const layer = buildEntranceLayer(features, { anchorLat: lat, anchorLon: lon, ...over })!
    expect(layer.counts).toMatchObject({ stairs: 2, lift: 1 })
    expect(layer.object.children).toHaveLength(3)
    expect(layer.object.userData.approximate).toBe(true)
    layer.object.traverse((o) => {
      const g = (o as THREE.Mesh).geometry
      if (!g) return
      for (const a of Object.values(g.attributes)) expect([...a.array].every(Number.isFinite)).toBe(true)
    })
    expect(layer.triangles).toBeLessThan(2500)
  })

  it('lays the openings flat on the pavement: no hole is cut, nothing casts from it', () => {
    const layer = buildEntranceLayer(features, { anchorLat: lat, anchorLon: lon })!
    const well = mesh(layer.object, 'stairwell')
    expect(well.userData.receiveOnly).toBe(true)
    const z = well.geometry.getAttribute('position')
    for (let i = 0; i < z.count; i++) expect(z.getZ(i)).toBeCloseTo(z.getZ(0), 6)
  })

  it('has nothing to build without an entrance', () => {
    expect(buildEntranceLayer(features.filter((f) => !f.style.access), { anchorLat: lat, anchorLon: lon })).toBeNull()
  })
})
