// The pale triangles on the harbour, from the geometry that made them.
//
// Around the Hotel Vela the fetched square ends 700 m west of the model. The sea
// is cut there; the basin beside it (Dàrsena de Sant Bertran, way 1554492941) is
// a mapped polygon and is drawn whole, its east side running at a slant across
// that same edge. Between the two lies a wedge of open water no 3D water covers.

import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import shores from './__fixtures__/shorelines.json'
import { getSceneMapStyle, MAP_STYLE_IDS } from './basemap/map-styles'
import { bboxAround } from './buildings'
import { latLonToNormalized, metresToNormalized, normalizedToLatLon } from './geo-math'
import { attachLevelWater, createLevelWaterUniforms, isPhotoMap, mapWaterColor, paintMapWater, setLevelWater, settleMapWater } from './map-water'
import { parseOsmFeatures } from './osm-features'
import { buildSurfaceLayer, buildWaterMask, seaDistanceFor } from './osm-scene'
import { createGroundFrame } from './ground-frame'
import { waterExposureAt } from './water-exposure'
import { BUILTIN_PROVIDERS } from './providers'
import { createSurfaceMaterial } from './surface-shaders'

const { anchor: [LAT, LON], halfM, ways } = shores.hotel
const BOX = bboxAround(LAT, LON, halfM)
const features = parseOsmFeatures({ elements: ways.map((w) => ({
  type: 'way', id: w.id, tags: { natural: w.natural },
  geometry: w.pts.map(([lon, lat]) => ({ lat, lon })),
})) }, { bbox: BOX })
const water = buildSurfaceLayer(features, 'water', { anchorLat: LAT, quality: 'simple' })!
const material = water.object.material as THREE.MeshBasicMaterial

/** Whether the 3D water covers a point, metres east and north of the model. */
function covered(x: number, y: number): boolean {
  const o = latLonToNormalized(LAT, LON), k = metresToNormalized(LAT)
  const at = water.object.position, px = o.nx + x * k - at.x, py = o.ny + y * k - at.y
  const pos = water.object.geometry.getAttribute('position')
  const side = (a: number, b: number) =>
    (pos.getX(b) - pos.getX(a)) * (py - pos.getY(a)) - (pos.getY(b) - pos.getY(a)) * (px - pos.getX(a))
  for (let i = 0; i < pos.count; i += 3) {
    const s = [side(i, i + 1), side(i + 1, i + 2), side(i + 2, i)]
    if (s.every((v) => v >= 0) || s.every((v) => v <= 0)) return true
  }
  return false
}

const vt = (styleId: (typeof MAP_STYLE_IDS)[number]) =>
  ({ kind: 'streets' as const, vector: { tileJsonUrl: '', styleId } })

describe('water where the fetched square ends', () => {
  it('leaves the wedge between the sea and the basin that the pictures showed', () => {
    // At 250 m south: basin, wedge, sea, from west to east.
    expect(covered(-790, -250)).toBe(true)
    expect(covered(-725, -250)).toBe(false)
    expect(covered(-680, -250)).toBe(true)
    // It closes to nothing where the basin's side crosses the edge.
    expect(covered(-725, 120)).toBe(true)
    // And it really is open water: neither edge there is a mapped shore.
    const p = normalizedToLatLon(latLonToNormalized(LAT, LON).nx - 725 * metresToNormalized(LAT), latLonToNormalized(LAT, LON).ny)
    expect(p.lon).toBeLessThan(BOX.west)
  })

  it('fills it with the same water in every map style, by day and in a tinted light', () => {
    expect(material.userData.mapWater).toBe(true)
    for (const id of MAP_STYLE_IDS) {
      const style = getSceneMapStyle(id)
      if (style.knobs.imagery) continue
      for (const tint of ['#ffffff', '#aab2cc']) {
        paintMapWater(material, vt(id), tint)
        // What a painted tile shows: its texel times the tile's tint.
        const painted = new THREE.Color(style.palette.water).multiply(new THREE.Color(tint))
        expect(material.color.getHexString(), id).toBe(painted.getHexString())
      }
    }
  })

  it('starts in the default map\'s water, before any map has spoken', () => {
    const fresh = buildSurfaceLayer(features, 'water', { anchorLat: LAT, quality: 'simple' })!
    expect((fresh.object.material as THREE.MeshBasicMaterial).color.getHexString())
      .toBe(new THREE.Color(mapWaterColor(vt('standard'))!).getHexString())
  })

  it('leaves the sea to the photograph when the map is one', () => {
    for (const p of [vt('hybrid'), { kind: 'satellite' as const }]) {
      paintMapWater(material, p)
      expect(material.visible).toBe(false)
    }
    paintMapWater(material, vt('standard'))
    expect(material.visible).toBe(true)
    // Where the photograph is missing the style still paints water, under it.
    expect(getSceneMapStyle('hybrid').layers.find((l) => l.id === 'water')).toMatchObject({ beneath: true })
  })
})

describe('water over a relief that does not show the photograph', () => {
  it('is drawn: a ground coloured by height has no sea in it', () => {
    const u = createSurfaceMaterial('water', { sun: { azimuthDeg: 0, altitudeDeg: 45 } }).userData.uniforms
    for (const p of BUILTIN_PROVIDERS.filter((q) => isPhotoMap(q))) {
      paintMapWater(material, p, '#ffffff', false)
      expect(material.visible, p.id).toBe(true)
      settleMapWater(u, p, '#ffffff', false)
      expect(u.uMapWaterMode.value).toBe(1)
      expect(u.uMapWater.value.getHex()).toBe(material.color.getHex())
      paintMapWater(material, p, '#ffffff', true)
      expect(material.visible, p.id).toBe(false)
    }
  })
})

describe('painted water on the relief', () => {
  it('is recognised in drawn styles only', () => {
    const u = createLevelWaterUniforms()
    setLevelWater(u, 'dark')
    expect(u.uMapWaterOn.value).toBe(1)
    expect(u.uMapWater.value.getHexString()).toBe(new THREE.Color(getSceneMapStyle('dark').palette.water).getHexString())
    setLevelWater(u, 'hybrid')
    expect(u.uMapWaterOn.value).toBe(0)
    setLevelWater(u, null)
    expect(u.uMapWaterOn.value).toBe(0)
  })

  it('no style paints land in a colour close enough to be taken for water', () => {
    const root = (hex: string) => {
      const c = new THREE.Color(hex)
      return new THREE.Vector3(Math.sqrt(c.r), Math.sqrt(c.g), Math.sqrt(c.b))
    }
    for (const id of MAP_STYLE_IDS) {
      const { palette: p, knobs } = getSceneMapStyle(id)
      if (knobs.imagery) continue
      for (const land of [p.background, p.park, p.wood, p.grass, p.sand, p.residential, p.industrial, p.building, p.motorway]) {
        expect(root(p.water).distanceTo(root(land)), `${id} ${land}`).toBeGreaterThan(0.05)
      }
    }
  })

  it('keeps what the material was already doing to its shader', () => {
    const m = new THREE.MeshBasicMaterial({ vertexColors: true })
    let first = false
    m.onBeforeCompile = () => { first = true }
    attachLevelWater(m, createLevelWaterUniforms())
    const shader = { uniforms: {}, vertexShader: '', fragmentShader: '#include <common>\n#include <color_fragment>' }
    m.onBeforeCompile(shader as never, null as never)
    expect(first).toBe(true)
    expect(shader.fragmentShader).toContain('uMapWater')
    expect(m.customProgramCacheKey()).toContain('level-water')
  })
})

describe('the shore of a cut sea', () => {
  const frame = createGroundFrame({ anchorLat: LAT })
  const at = (x: number, y: number): [number, number] => {
    const o = latLonToNormalized(LAT, LON), k = metresToNormalized(LAT)
    return [o.nx + x * k, o.ny + y * k]
  }
  it('is the coast, not the edge of the fetched square', () => {
    const d = seaDistanceFor(features, frame)!
    // Open sea at the square's south edge: no shore within reach.
    expect(d(...at(300, -698))).toBe(Infinity)
  })

  it('goes round an island, whose ground is not water', () => {
    const isle = [[-20, -20], [20, -20], [20, 20], [-20, 20]].map(([x, y]) => {
      const p = normalizedToLatLon(...at(x, y)); return { lat: p.lat, lon: p.lon }
    })
    const ring = [[-90, -90], [90, -91], [91, 90], [-91, 91]].map(([x, y]) => {
      const p = normalizedToLatLon(...at(x, y)); return { lat: p.lat, lon: p.lon }
    })
    const sea = [{ ...features.find((f) => f.isSea)!, id: 's', ring, holes: [isle] }]
    const mask = buildWaterMask(sea, { mToN: metresToNormalized(LAT) })!
    expect(mask(...at(0, 0))).toBe(false)
    expect(mask(...at(50, 0))).toBe(true)
    // A house on the island is 20 m from the water, not in it.
    expect(waterExposureAt({ lat: LAT, lon: LON }, sea)!.distanceM).toBeGreaterThan(15)
  })
})

describe('detailed water', () => {
  const uniforms = () => createSurfaceMaterial('water', { sun: { azimuthDeg: 0, altitudeDeg: 45 } }).userData.uniforms

  it('settles into the same colour the flat water takes, in the same light', () => {
    const u = uniforms(), flat = new THREE.MeshBasicMaterial()
    expect(u.uMapWaterMode.value).toBe(0)
    for (const p of BUILTIN_PROVIDERS.filter((q) => mapWaterColor(q))) {
      settleMapWater(u, p, '#8090a0')
      paintMapWater(flat, p, '#8090a0')
      expect(u.uMapWaterMode.value).toBe(1)
      expect(u.uMapWater.value.getHex()).toBe(flat.color.getHex())
    }
  })

  it('clears over a photograph', () => {
    const u = uniforms()
    settleMapWater(u, BUILTIN_PROVIDERS.find((p) => !mapWaterColor(p))!)
    expect(u.uMapWaterMode.value).toBe(2)
  })
})
