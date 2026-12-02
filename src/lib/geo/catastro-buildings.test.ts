import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  attachParts, catastroCovers, catastroGetFeatureUrl, catastroHeightM, catastroSource, catastroTiles,
  dedupeById, parseCatastroBuildings, parseCatastroParts, CATASTRO_MAX_TILES, type Bbox,
} from './catastro-buildings'

const gml = readFileSync(join(__dirname, '__fixtures__', 'catastro-bu-small.gml'), 'utf8')

describe('catastro coverage', () => {
  it('covers Barcelona, Madrid, Mallorca, Tenerife', () => {
    expect(catastroCovers([2.19, 41.38, 2.21, 41.40])).toBe(true)
    expect(catastroCovers([-3.71, 40.41, -3.69, 40.42])).toBe(true)
    expect(catastroCovers([2.64, 39.56, 2.66, 39.58])).toBe(true)
    expect(catastroCovers([-16.26, 28.46, -16.24, 28.47])).toBe(true)
  })
  it('excludes Bilbao, Pamplona, Lisbon, Paris', () => {
    expect(catastroCovers([-2.94, 43.25, -2.92, 43.27])).toBe(false)
    expect(catastroCovers([-1.65, 42.81, -1.63, 42.82])).toBe(false)
    expect(catastroCovers([-9.15, 38.71, -9.13, 38.73])).toBe(false)
    expect(catastroCovers([2.34, 48.85, 2.36, 48.86])).toBe(false)
  })
})

describe('catastro tiling', () => {
  const m = 1 / 111_132
  it('keeps every tile at most 300 m', () => {
    const lat = 41.39
    const kx = 111_320 * Math.cos((lat * Math.PI) / 180)
    const bbox: Bbox = [2.2, lat, 2.2 + 800 / kx, lat + 700 * m]
    const tiles = catastroTiles(bbox)
    expect(tiles.length).toBe(9)
    for (const t of tiles) {
      expect((t[2] - t[0]) * kx).toBeLessThanOrEqual(300.01)
      expect((t[3] - t[1]) / m).toBeLessThanOrEqual(300.01)
    }
  })
  it('caps at the tiles nearest the centre', () => {
    expect(catastroTiles([2.2, 41.39, 2.23, 41.42]).length).toBe(CATASTRO_MAX_TILES)
  })
  it('builds a lat,lon EPSG::4326 GetFeature URL', () => {
    const u = catastroGetFeatureUrl([2.199, 41.389, 2.201, 41.391], 'BU:BuildingPart')
    expect(u).toContain('typeNames=BU:BuildingPart')
    expect(u).toContain('srsName=EPSG::4326')
    expect(u).toContain('bbox=41.389000,2.199000,41.391000,2.201000')
  })
})

describe('catastro GML parser', () => {
  const b = parseCatastroBuildings(gml)
  const p = parseCatastroParts(gml)
  it('reads buildings with use, date and an open ring', () => {
    expect(b.map((x) => x.id)).toEqual(['9872023VH5797S', '0000001XX0000X'])
    expect(b[0].currentUse).toBe('1_residential')
    expect(b[0].dateOfConstruction).toBe('1992-01-01')
    expect(b[0].numberOfBuildingUnits).toBe(24)
    expect(b[0].ring).toHaveLength(4)
    expect(b[0].ring[0]).toEqual({ lat: 41.39, lon: 2.2 })
    expect(b[1].dateOfConstruction).toBeUndefined()
  })
  it('does not read parts as buildings', () => {
    expect(b).toHaveLength(2)
    expect(p).toHaveLength(3)
    expect(p[0].buildingId).toBe('9872023VH5797S')
  })
  it('treats 0 floors as unknown and takes the max over parts', () => {
    const merged = attachParts(b, p)
    expect(merged[0].floorsAboveGround).toBe(8)
    expect(merged[0].floorsBelowGround).toBe(1)
    expect(merged[1].floorsAboveGround).toBeUndefined()
    expect(catastroHeightM(merged[1].floorsAboveGround)).toBeUndefined()
    expect(catastroHeightM(8)).toBe(24)
  })
  it('dedupes edge buildings across tiles', () => {
    expect(dedupeById([b, b]).length).toBe(2)
  })
  it('names its source', () => {
    expect(catastroSource('2026-11-27T00:00:00Z').attribution).toContain('Catastro')
  })
})

describe('catastro floor sanity (real port parts, 2204301DF3820C)', () => {
  const port = readFileSync(join(__dirname, '__fixtures__', 'catastro-port-parts.gml'), 'utf8')
  it('treats the 101-106 floor codes as unknown, never as 318 m', () => {
    const parts = parseCatastroParts(port)
    expect(parts).toHaveLength(4)
    expect(parts.every((p) => p.buildingId === '2204301DF3820C')).toBe(true)
    const above = parts.map((p) => p.floorsAboveGround).sort()
    expect(above).toEqual([1, 11, undefined, undefined])
    const [b] = attachParts([{ id: '2204301DF3820C', ring: parts[0].ring }], parts)
    expect(b.floorsAboveGround).toBe(11)
    expect(catastroHeightM(b.floorsAboveGround)).toBe(33)
    expect(catastroHeightM(106)).toBeUndefined()
  })
})
