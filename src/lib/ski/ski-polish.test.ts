// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import * as THREE from 'three'
import { GRANDVALIRA_FILES, parseSkiArea } from './ski-data'
import { buildSkiLayer, type SkiProjection } from './ski-layer'
import { createMapHole, insideEdges, quadEdges } from './ski-ground'
import { createVegetationLayer } from './ski-vegetation'

const pub = (u: string) => JSON.parse(readFileSync(resolve(__dirname, '../../../public', u.replace(/^\//, '')), 'utf8')) as unknown
const area = parseSkiArea(pub(GRANDVALIRA_FILES.runs), pub(GRANDVALIRA_FILES.lifts), pub(GRANDVALIRA_FILES.peaks), {
  offPiste: pub(GRANDVALIRA_FILES.offPiste), stations: pub(GRANDVALIRA_FILES.stations), pois: pub(GRANDVALIRA_FILES.pois),
})
const LAT0 = 42.55; const LON0 = 1.68
const proj: SkiProjection = {
  project: (lon, lat) => ({ x: (lon - LON0) * 111_320 * Math.cos(LAT0 * Math.PI / 180), z: -(lat - LAT0) * 110_574 }),
  groundAt: (x, z) => 0.05 * x - 0.03 * z,
}

describe('piste layer budget', () => {
  it('drapes the runs, area pistes and snow parks in at most ~100k triangles', () => {
    const built = buildSkiLayer(area, proj, { labels: false, lifts3d: false, pois: false })
    expect(built.stats.triangles).toBeLessThanOrEqual(100_000)
    expect(built.stats.triangles).toBeGreaterThan(20_000)
    built.dispose()
  })
})

describe('map tiles under the drape', () => {
  const quad = [{ x: -100, z: 100 }, { x: 100, z: 100 }, { x: 100, z: -100 }, { x: -100, z: -100 }]

  it('insets the footprint edges whichever way the quad winds', () => {
    for (const q of [quad, [...quad].reverse()]) {
      const e = quadEdges(q, 10)
      expect(insideEdges(e, 0, 0)).toBe(true)
      expect(insideEdges(e, 95, 0)).toBe(false)
      expect(insideEdges(e, 85, -85)).toBe(true)
      expect(insideEdges(e, 0, 200)).toBe(false)
    }
  })

  it('patches the map tiles once and turns the hole off on dispose', () => {
    const scene = new THREE.Scene()
    const map = new THREE.Group(); map.name = 'basemap-engine'; scene.add(map)
    const tile = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial())
    map.add(tile)
    const other = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial())
    scene.add(other)
    const hole = createMapHole(scene, quad)
    expect(hole.patch()).toBe(1)
    expect(hole.patch()).toBe(0)
    expect(tile.material.customProgramCacheKey()).toContain('ski-hole')
    expect(other.material.customProgramCacheKey()).not.toContain('ski-hole')
    map.add(new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial()))
    expect(hole.patch()).toBe(1)
    hole.dispose()
    expect(hole.patch()).toBe(0)
  })
})

describe('unload', () => {
  it('frees the vegetation instances, geometries and materials', () => {
    const veg = createVegetationLayer({ trees: 100, scrub: 20, rocks: 20 })
    let freed = 0
    veg.group.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.geometry) m.geometry.addEventListener('dispose', () => { freed++ })
      for (const mat of Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) mat.addEventListener('dispose', () => { freed++ })
    })
    const scene = new THREE.Scene(); scene.add(veg.group)
    veg.dispose()
    expect(veg.group.parent).toBeNull()
    expect(freed).toBeGreaterThanOrEqual(6)
  })

  it('frees the cabins, chairs and labels of the ski layer', () => {
    const built = buildSkiLayer(area, proj, { labels: true, capScale: 0.25 })
    const names = new Set<string>()
    let freed = 0
    built.group.traverse((o) => {
      names.add(o.name.replace(/-\d.*$/, ''))
      const m = o as THREE.Mesh
      if (m.geometry && /ski-cabin|ski-chair/.test(o.name)) m.geometry.addEventListener('dispose', () => { freed++ })
    })
    expect([...names].some((n) => n.startsWith('ski-cabin'))).toBe(true)
    built.dispose()
    expect(freed).toBeGreaterThanOrEqual(3)
    expect(built.group.children.length).toBe(0)
  })
})
