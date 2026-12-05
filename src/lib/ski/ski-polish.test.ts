// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import * as THREE from 'three'
import { GRANDVALIRA_FILES, parseSkiArea } from './ski-data'
import { buildSkiLayer, type SkiProjection } from './ski-layer'
import { cabinGeometry, chairGeometry, CABIN_SIZE_M } from './ski-lifts3d'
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
const bbox = (...g: THREE.BufferGeometry[]) => {
  const b = new THREE.Box3()
  for (const x of g) { x.computeBoundingBox(); b.union(x.boundingBox!) }
  return b
}
const tris = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.getAttribute('position').count) / 3

describe('gondola cabin and chair models', () => {
  it('sizes an 8–10 seat cabin about 2.2 × 1.9 × 2.3 m', () => {
    const c = cabinGeometry()
    const b = bbox(c.body, c.glass)
    const s = b.getSize(new THREE.Vector3())
    expect(s.x).toBeCloseTo(CABIN_SIZE_M.w, 1)
    expect(s.y).toBeGreaterThan(2.1); expect(s.y).toBeLessThan(2.45)
    expect(s.z).toBeGreaterThan(2.0); expect(s.z).toBeLessThan(2.4)
  })

  it('hangs the cabin from the cable: the hanger reaches from the grip to the roof', () => {
    const c = cabinGeometry()
    const steel = bbox(c.steel)
    const body = bbox(c.body, c.glass)
    expect(steel.max.y).toBeGreaterThan(0) // grip around the cable at y = 0
    // The hanger arm meets the roof (no gap): its lowest roof-side part is at or below the roof top.
    c.steel.computeBoundingBox()
    const pos = c.steel.getAttribute('position')
    let lowestAboveRoof = Infinity
    for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); if (y >= body.max.y - 0.05) lowestAboveRoof = Math.min(lowestAboveRoof, y) }
    expect(lowestAboveRoof).toBeLessThanOrEqual(body.max.y + 0.01)
  })

  it('stays low-poly (instanced per part)', () => {
    const c = cabinGeometry()
    expect(tris(c.body) + tris(c.glass) + tris(c.steel)).toBeLessThan(500)
    const ch = chairGeometry(4, false)
    expect(tris(ch.seat) + tris(ch.steel)).toBeLessThan(160)
  })

  it('gives a chair a seat, a back and a safety bar in front of the riders', () => {
    const ch = chairGeometry(4, false)
    const seat = bbox(ch.seat); const steel = bbox(ch.steel)
    expect(seat.getSize(new THREE.Vector3()).y).toBeGreaterThan(0.5) // seat + back
    expect(steel.max.z).toBeGreaterThan(seat.max.z) // bar and footrest ahead of the seat
    expect(steel.max.y).toBeGreaterThan(0) // grip on the cable
  })
})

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
    expect(names.has('ski-cabins')).toBe(true)
    built.dispose()
    expect(freed).toBeGreaterThanOrEqual(3)
    expect(built.group.children.length).toBe(0)
  })
})
