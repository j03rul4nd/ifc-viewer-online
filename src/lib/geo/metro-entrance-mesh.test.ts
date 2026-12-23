import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import espanya from './__fixtures__/city/metro-espanya.json'
import { parseOsmFeatures } from './osm-features'
import { buildEntranceLayer } from './metro-entrance-mesh'
import { buildLinearLayer } from './osm-scene'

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

  it('stands on the ground at its threshold: nothing hangs where there is no paving', () => {
    const { plans, object } = buildEntranceLayer(features, { anchorLat: lat, anchorLon: lon })!
    const solid = mesh(object, 'solid').geometry.getAttribute('position')
    const opening = mesh(object, 'stairwell').geometry.getAttribute('position').getZ(0)
    for (const p of plans.filter((q) => q.kind === 'stairs')) {
      // Points of solid just outside the tactile strip, along the way in.
      const z: number[] = []
      for (let i = 0; i < solid.count; i++) {
        const dx = solid.getX(i) - p.x, dy = solid.getY(i) - p.y
        const along = dx * Math.cos(p.yaw) + dy * Math.sin(p.yaw), across = -dx * Math.sin(p.yaw) + dy * Math.cos(p.yaw)
        if (along < -0.5 && along > -0.6 && Math.abs(across) < p.widthM / 2 + 0.2) z.push(solid.getZ(i))
      }
      expect(Math.min(...z)).toBeLessThan(opening - 0.32)
      expect(Math.max(...z)).toBeLessThan(opening)
      expect(Math.max(...z)).toBeGreaterThan(opening - 0.08)
    }
  })

  it('leaves a mark on the ground at the quality that draws no street furniture', () => {
    const count = (quality: 'simple' | 'detailed', list = features) => {
      let n = 0
      buildLinearLayer(list, 'road', { anchorLat: lat, anchorLon: lon, quality })!.object
        .traverse((o) => { n += (o as THREE.Mesh).geometry?.getAttribute('position').count ?? 0 })
      return n
    }
    const without = features.filter((f) => !f.style.access)
    const mark = count('simple') - count('simple', without)
    expect(mark).toBeGreaterThan(0)
    expect(mark / 3).toBeLessThan(200)
    expect(count('detailed')).toBe(count('detailed', without))
  })

  it('has nothing to build without an entrance', () => {
    expect(buildEntranceLayer(features.filter((f) => !f.style.access), { anchorLat: lat, anchorLon: lon })).toBeNull()
  })
})
