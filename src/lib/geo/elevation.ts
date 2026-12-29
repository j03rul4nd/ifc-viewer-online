// ─── elevation ────────────────────────────────────────────────────────────────
// Single-point elevation sampling from the AWS Open Data terrarium tiles
// (plan T11). Keyless, license-clean (Mapzen/Amazon open data). One 256-px PNG
// is fetched and decoded on the main thread — a single tile, not a stream;
// the 3×3 terrain patch (T14/T15) has its own worker.
//
// Terrarium encoding: elevation_m = (R × 256 + G + B / 256) − 32768.
//
// Vertical datum note (plan §4.5): terrarium heights are approximately
// orthometric (EGM96-ish); IFC heights may be ellipsoidal or local. The ±metres
// mismatch is accepted and absorbed by the user-facing height-offset slider.

import { latLonToTilePixel } from './geo-math'
import { demSourceFor, demTileUrl, markDemSourceFailed } from './dem-sources'
import { inShanghaiGround, loadShanghaiGround, shanghaiGroundM } from './shanghai-ground'
import { createLogger } from '../logger'
import { gatedFetch } from './net-gate'

const log = createLogger('GeoElevation')

export const TERRARIUM_URL = 'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png'
export const TERRARIUM_ATTRIBUTION =
  'Terrain: Mapzen terrarium tiles via AWS Open Data (SRTM, USGS, ETOPO1 and others)'

/** Zoom used for point samples — z15 is the terrarium maximum (~4.8 m/px at
 *  the equator), consistent with the terrain patch zoom. */
const SAMPLE_ZOOM = 15
const TILE_DIM = 256

/** Pure terrarium decode (exported for tests). */
export function decodeTerrarium(r: number, g: number, b: number): number {
  return r * 256 + g + b / 256 - 32768
}

/** Pixel index into RGBA image data (exported for tests). */
export function pixelOffset(px: number, py: number, width = TILE_DIM): number {
  return (py * width + px) * 4
}

export function terrariumTileUrl(z: number, x: number, y: number): string {
  return TERRARIUM_URL
    .replace('{z}', String(z))
    .replace('{x}', String(x))
    .replace('{y}', String(y))
}

/**
 * Fetch + decode the ground elevation at a WGS84 position, in metres, from
 * the best source for that site (dem-sources.ts: the ICGC model in Catalonia,
 * the global mosaic elsewhere). Throws on network/decode failure — callers
 * treat elevation as best-effort.
 */
export async function sampleElevation(lat: number, lon: number, zoom = SAMPLE_ZOOM): Promise<number> {
  // Shanghai's ground ships with the app: the mosaic reads roofs there, 7 to
  // 30 m over a city that stands at two (shanghai-ground).
  if (inShanghaiGround(lat, lon)) {
    const ground = await loadShanghaiGround().catch(() => null)
    if (ground) return shanghaiGroundM(ground, lat, lon)
  }
  const dem = demSourceFor(lat, lon)
  try {
    return await sampleFrom(dem, lat, lon, zoom)
  } catch (err) {
    if (dem.id === 'terrarium') throw err
    // A regional server that fails falls back to the global mosaic (dem-sources).
    log.warn(`${dem.id} unavailable, using the global DEM:`, err instanceof Error ? err.message : err)
    markDemSourceFailed(dem.id)
    return sampleFrom(demSourceFor(lat, lon), lat, lon, zoom)
  }
}

async function sampleFrom(
  dem: ReturnType<typeof demSourceFor>, lat: number, lon: number, zoom: number,
): Promise<number> {
  const z = Math.min(zoom, dem.maxZoom)
  const { x, y, px, py } = latLonToTilePixel(lat, lon, z, TILE_DIM)
  const url = demTileUrl(dem, z, x, y)

  const res = await gatedFetch(url, { method: 'GET' })
  // The deepest zoom is not everywhere: the one above has the same samples.
  if (res.status === 404 && dem.halvesToParent && z === dem.maxZoom) return sampleFrom(dem, lat, lon, z - 1)
  if (!res.ok) throw new Error(`terrain tile HTTP ${res.status}`)
  const blob = await res.blob()

  // Heights, not colours: no colour management, no premultiplied alpha.
  const bitmap = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
  try {
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
    const ctx2d = canvas.getContext('2d')
    if (!ctx2d) throw new Error('2d context unavailable')
    ctx2d.drawImage(bitmap, 0, 0)
    const data = ctx2d.getImageData(0, 0, bitmap.width, bitmap.height).data
    // Tiles may be larger than 256 px (ICGC serves 512) on the same XYZ grid.
    const k = bitmap.width / TILE_DIM
    const o = pixelOffset(Math.floor(px * k), Math.floor(py * k), bitmap.width)
    const elevation = dem.decode(data[o], data[o + 1], data[o + 2], data[o + 3])
    log.debug(`elevation @ ${lat.toFixed(5)},${lon.toFixed(5)} = ${elevation.toFixed(1)} m (${dem.id})`)
    return elevation
  } finally {
    bitmap.close()
  }
}
