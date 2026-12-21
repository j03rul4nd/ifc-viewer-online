import { describe, expect, it } from 'vitest'
import {
  icgcTileId, icgcFolderId, icgcTileUrl, kmCellsAround, findLidarOffer, isInSpain, isInCatalonia,
  spanishUtmEpsg, pnoaSheetName, matchesOfferedTile,
} from './lidar-providers'
import { resolveCrs, wgs84ToGrid, gridToWgs84 } from '../../geo/crs'

const GLORIES = { lat: 41.4036, lon: 2.1894 }

describe('ICGC tile index', () => {
  it('matches the real file names', () => {
    expect(icgcTileId(432, 4583)).toBe('432583')
    expect(icgcFolderId(432, 4583)).toBe('4358')
    expect(icgcTileId(260, 4512)).toBe('260512')
    expect(icgcFolderId(260, 4512)).toBe('2651')
    expect(icgcTileUrl(432, 4583)).toBe('https://datacloud.icgc.cat/datacloud/lidar-territorial/vigent/laz_unzip/full10km4358/lidar-territorial-full1km432583.laz')
  })
  it('lists the cells a circle touches', () => {
    expect(kmCellsAround(432500, 4583500, 150)).toEqual([{ eKm: 432, nKm: 4583 }])
    expect(kmCellsAround(432950, 4583500, 150).length).toBe(2)
    expect(kmCellsAround(432990, 4583990, 300).length).toBe(4)
  })
  it('PNOA sheets use the NW corner', () => {
    expect(pnoaSheetName(432, 4583, 'EPSG:25831')).toBe('432-4584-H31')
  })
})

describe('reprojection', () => {
  it('Torre Glòries lands in ICGC tile 432583 (ETRS89 UTM 31N)', () => {
    const crs = resolveCrs('EPSG:25831')
    expect(crs.ok).toBe(true)
    if (!crs.ok) return
    const g = wgs84ToGrid(crs.value, GLORIES.lat, GLORIES.lon)
    expect(g.ok).toBe(true)
    if (!g.ok) return
    expect(Math.floor(g.value.eastings / 1000)).toBe(432)
    expect(Math.floor(g.value.northings / 1000)).toBe(4583)
    const back = gridToWgs84(crs.value, g.value.eastings, g.value.northings)
    expect(back.ok && Math.abs(back.value.lat - GLORIES.lat) < 1e-7).toBe(true)
  })
  it('picks the Spanish UTM zone by longitude', () => {
    expect(spanishUtmEpsg(43.36, -8.41)).toBe('EPSG:25829') // A Coruña
    expect(spanishUtmEpsg(40.42, -3.70)).toBe('EPSG:25830') // Madrid
    expect(spanishUtmEpsg(41.40, 2.19)).toBe('EPSG:25831')  // Barcelona
    expect(spanishUtmEpsg(28.12, -15.43)).toBe('EPSG:4083') // Las Palmas
  })
})

describe('coverage', () => {
  it('knows Spain and Catalonia', () => {
    expect(isInCatalonia(GLORIES.lat, GLORIES.lon)).toBe(true)
    expect(isInCatalonia(40.42, -3.70)).toBe(false)
    expect(isInSpain(40.42, -3.70)).toBe(true)
    expect(isInSpain(39.57, 2.65)).toBe(true)   // Palma
    expect(isInSpain(38.72, -9.14)).toBe(false) // Lisbon
    expect(isInSpain(48.85, 2.35)).toBe(false)  // Paris
  })
  it('prefers ICGC in Catalonia, PNOA elsewhere in Spain, nothing abroad', () => {
    const bcn = findLidarOffer(GLORIES.lat, GLORIES.lon, 150)
    expect(bcn?.provider.id).toBe('icgc-lidar-territorial')
    expect(bcn?.tiles.map((t) => t.id)).toContain('432583')
    expect(bcn?.centre.epsg).toBe('EPSG:25831')
    const mad = findLidarOffer(40.4168, -3.7038, 150)
    expect(mad?.provider.id).toBe('ign-pnoa-lidar')
    expect(mad?.provider.access).toBe('portal')
    expect(mad?.tiles[0].url).toBeNull()
    expect(findLidarOffer(48.85, 2.35, 150)).toBeNull()
    expect(findLidarOffer(NaN, 2, 150)).toBeNull()
  })
  it('recognises the dropped tile', () => {
    const bcn = findLidarOffer(GLORIES.lat, GLORIES.lon, 150)!
    expect(matchesOfferedTile('lidar-territorial-full1km432583.laz', bcn)).toBe(true)
    expect(matchesOfferedTile('lidar-territorial-full1km431583.laz', bcn)).toBe(false)
    expect(matchesOfferedTile('notes.txt', bcn)).toBe(false)
  })
})
