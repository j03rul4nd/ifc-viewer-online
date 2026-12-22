// ─── Official LiDAR providers (Spain) ─────────────────────────────────────────
// A static registry of open, official airborne LiDAR sources and the pure maths
// to go from "where is this IFC" to "which tile, from whom, under what licence".
//
// Access reality, checked 2026-12-22 with real requests from localhost:
//   • ICGC (Catalonia) serves each 1 km LAZ from an open HTTP folder, with HTTP
//     range support but NO `Access-Control-Allow-Origin` header. A browser
//     `fetch` is therefore blocked; a plain download link is not. The free tier
//     never proxies (zero server cost), so the flow is: one click downloads the
//     official file, the user drops it, we crop it around the model.
//   • PNOA-LiDAR (IGN/CNIG) is only downloadable from the CNIG download centre,
//     behind a reCAPTCHA and a licence screen. No COPC/EPT/OGC point service is
//     published (only raster products: MDT WMS/WCS and the "Mapa LiDAR" WMTS).
//     We open the centre in a popup and let the person solve the captcha
//     themselves. Nothing here automates or bypasses it.
//
// Pure module: proj4 through crs.ts, no DOM, no three.js.

import { resolveCrs, wgs84ToGrid } from '../../geo/crs'

export type ProviderAccess = 'browser' | 'download-link' | 'portal'

export interface ProviderLicence {
  id: string
  url: string
  /** Credit line shown in the viewer while the cloud is on screen. */
  attribution: string
  commercialOk: boolean
}

export interface ProviderTile {
  /** Provider-specific tile id, e.g. ICGC "432583". */
  id: string
  /** Native CRS of the tile (EPSG code). */
  epsg: string
  /** Native bbox [minE, minN, maxE, maxN] in metres. */
  bbox: [number, number, number, number]
  /** Direct file URL when the provider publishes one; null for portal-only. */
  url: string | null
  /** File name as the provider ships it (used to recognise the drop). */
  fileName: string
  approxBytes: number | null
}

export interface LidarProvider {
  id: 'icgc-lidar-territorial' | 'ign-pnoa-lidar'
  name: string
  /** Short dataset label for the suggestion, e.g. "ICGC 2021-23". */
  dataset: string
  densityPtsM2: number
  hasRgb: boolean
  licence: ProviderLicence
  /** Vertical reference of the heights in the files. */
  verticalDatum: 'EGM08-REDNAP'
  access: ProviderAccess
  /** Higher wins when several cover the same place. */
  priority: number
  covers(lat: number, lon: number): boolean
  /** Tiles intersecting a circle around (lat, lon). */
  tilesAround(lat: number, lon: number, radiusM: number): ProviderTile[]
  /** Where a person gets the file by hand. */
  portalUrl(tile: ProviderTile, lat: number, lon: number): string
}

// ── Geometry helpers ───────────────────────────────────────────────────────────

type Ring = ReadonlyArray<readonly [number, number]> // [lon, lat]

export function pointInRing(lon: number, lat: number, ring: Ring): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

/**
 * Coarse outlines (≈5–15 km slack). They only decide whether to OFFER a
 * dataset — a tile that turns out empty at a border is a harmless 404 on a link.
 */
export const CATALONIA_RING: Ring = [
  [0.16, 40.52], [0.52, 40.52], [0.87, 40.70], [1.00, 41.03], [1.65, 41.20],
  [2.30, 41.33], [3.20, 41.85], [3.35, 42.32], [3.18, 42.45], [2.68, 42.36],
  [2.02, 42.37], [1.72, 42.52], [1.44, 42.62], [0.66, 42.86], [0.70, 42.48],
  [0.40, 42.10], [0.33, 41.62], [0.29, 41.22], [0.15, 40.75],
]

export const SPAIN_MAINLAND_RING: Ring = [
  [-9.35, 43.20], [-8.20, 43.80], [-7.00, 43.60], [-4.50, 43.45], [-1.80, 43.40],
  [-1.40, 43.05], [0.70, 42.86], [1.73, 42.52], [3.20, 42.45], [3.35, 42.30],
  [3.20, 41.85], [2.30, 41.30], [0.95, 40.95], [0.55, 40.50], [-0.30, 39.40],
  [0.25, 38.75], [-0.75, 37.60], [-1.80, 36.70], [-2.20, 36.65], [-4.40, 36.65],
  [-5.40, 35.98], [-6.40, 36.75], [-7.40, 37.17], [-7.52, 37.55], [-7.05, 38.00],
  [-7.32, 38.45], [-7.00, 39.10], [-7.55, 39.65], [-6.90, 40.25], [-6.85, 41.00],
  [-6.20, 41.60], [-6.60, 41.96], [-8.20, 41.85], [-8.90, 41.88],
]
const BALEARIC_BBOX = [1.10, 38.60, 4.40, 40.15] as const
const CANARY_BBOX = [-18.25, 27.55, -13.30, 29.50] as const

function inBox(lon: number, lat: number, b: readonly [number, number, number, number]): boolean {
  return lon >= b[0] && lon <= b[2] && lat >= b[1] && lat <= b[3]
}

export function isInSpain(lat: number, lon: number): boolean {
  return pointInRing(lon, lat, SPAIN_MAINLAND_RING) || inBox(lon, lat, BALEARIC_BBOX) || inBox(lon, lat, CANARY_BBOX)
}

export function isInCatalonia(lat: number, lon: number): boolean {
  return pointInRing(lon, lat, CATALONIA_RING)
}

/**
 * The official ETRS89 UTM zone a Spanish LiDAR file is delivered in.
 * PNOA uses the natural zone (H29/H30/H31); the Canaries use REGCAN95 UTM 28
 * (EPSG:4083, numerically identical to ETRS89 for our purposes).
 */
export function spanishUtmEpsg(lat: number, lon: number): string {
  if (inBox(lon, lat, CANARY_BBOX)) return 'EPSG:4083'
  if (lon < -6) return 'EPSG:25829'
  if (lon < 0) return 'EPSG:25830'
  return 'EPSG:25831'
}

function toGrid(epsg: string, lat: number, lon: number): { e: number; n: number } | null {
  const crs = resolveCrs(epsg === 'EPSG:4083' ? 'EPSG:25828' : epsg)
  if (!crs.ok) return null
  const g = wgs84ToGrid(crs.value, lat, lon)
  return g.ok ? { e: g.value.eastings, n: g.value.northings } : null
}

/** 1 km tile cells (lower-left km corners) intersecting a circle. */
export function kmCellsAround(e: number, n: number, radiusM: number): Array<{ eKm: number; nKm: number }> {
  const out: Array<{ eKm: number; nKm: number }> = []
  const r = Math.max(0, radiusM)
  for (let ek = Math.floor((e - r) / 1000); ek <= Math.floor((e + r) / 1000); ek++) {
    for (let nk = Math.floor((n - r) / 1000); nk <= Math.floor((n + r) / 1000); nk++) {
      // Closest point of the cell to the centre.
      const cx = Math.min(Math.max(e, ek * 1000), ek * 1000 + 1000)
      const cy = Math.min(Math.max(n, nk * 1000), nk * 1000 + 1000)
      if (Math.hypot(cx - e, cy - n) <= r) out.push({ eKm: ek, nKm: nk })
    }
  }
  return out
}

// ── ICGC LiDAR Territorial v3r1 (Catalonia) ────────────────────────────────────

export const ICGC_BASE = 'https://datacloud.icgc.cat/datacloud/lidar-territorial/vigent/laz_unzip'

/** ICGC 1 km id: E km (3 digits) + last 3 digits of N km. 432 km, 4583 km → "432583". */
export function icgcTileId(eKm: number, nKm: number): string {
  return `${eKm}${String(nKm).slice(-3).padStart(3, '0')}`
}

/** ICGC 10 km folder: E km / 10 + digits 2–3 of N km / 10. 432, 4583 → "4358". */
export function icgcFolderId(eKm: number, nKm: number): string {
  return `${Math.floor(eKm / 10)}${String(Math.floor(nKm / 10)).slice(-2).padStart(2, '0')}`
}

export function icgcTileUrl(eKm: number, nKm: number): string {
  return `${ICGC_BASE}/full10km${icgcFolderId(eKm, nKm)}/lidar-territorial-full1km${icgcTileId(eKm, nKm)}.laz`
}

export const ICGC_PROVIDER: LidarProvider = {
  id: 'icgc-lidar-territorial',
  name: 'Institut Cartogràfic i Geològic de Catalunya',
  dataset: 'ICGC LiDAR 2021-23',
  densityPtsM2: 22,
  hasRgb: true,
  licence: {
    id: 'CC-BY-4.0',
    url: 'https://creativecommons.org/licenses/by/4.0/',
    attribution: 'LiDAR Territorial v3r1 2021-2023 © Institut Cartogràfic i Geològic de Catalunya (ICGC), CC BY 4.0',
    commercialOk: true,
  },
  verticalDatum: 'EGM08-REDNAP',
  access: 'download-link',
  priority: 20,
  covers: (lat, lon) => isInCatalonia(lat, lon),
  tilesAround(lat, lon, radiusM) {
    const g = toGrid('EPSG:25831', lat, lon)
    if (!g) return []
    return kmCellsAround(g.e, g.n, radiusM).map(({ eKm, nKm }) => ({
      id: icgcTileId(eKm, nKm),
      epsg: 'EPSG:25831',
      bbox: [eKm * 1000, nKm * 1000, eKm * 1000 + 1000, nKm * 1000 + 1000] as [number, number, number, number],
      url: icgcTileUrl(eKm, nKm),
      fileName: `lidar-territorial-full1km${icgcTileId(eKm, nKm)}.laz`,
      approxBytes: 300 * 1024 * 1024,
    }))
  },
  portalUrl: (tile) => tile.url ?? 'https://www.icgc.cat/es/Descargas/Elevaciones/Lidar',
}

// ── IGN PNOA-LiDAR, 3rd coverage (all Spain) ───────────────────────────────────

export const CNIG_LIDAR_COB3_URL = 'https://centrodedescargas.cnig.es/CentroDescargas/lidar-tercera-cobertura'

/**
 * PNOA 1 km sheets are named by the km of their NORTH-WEST corner:
 * PNOA-2021-CAT-432-4584-H31-NPC02.LAZ covers E 432–433 km, N 4583–4584 km.
 */
export function pnoaSheetName(eKm: number, nKm: number, epsg: string): string {
  const zone = epsg === 'EPSG:4083' ? 'H28' : `H${epsg.slice(-2)}`
  return `${eKm}-${nKm + 1}-${zone}`
}

export const PNOA_PROVIDER: LidarProvider = {
  id: 'ign-pnoa-lidar',
  name: 'Instituto Geográfico Nacional (CNIG)',
  dataset: 'PNOA-LiDAR 3ª cobertura',
  densityPtsM2: 5,
  hasRgb: true,
  licence: {
    id: 'CC-BY-4.0-compatible',
    url: 'https://www.ign.es/resources/licencia/Condiciones_licenciaUso_IGN.pdf',
    attribution: 'LiDAR-PNOA cob3 2022-2025 CC-BY 4.0 scne.es · © Instituto Geográfico Nacional',
    commercialOk: true,
  },
  verticalDatum: 'EGM08-REDNAP',
  access: 'portal',
  priority: 10,
  covers: (lat, lon) => isInSpain(lat, lon),
  tilesAround(lat, lon, radiusM) {
    const epsg = spanishUtmEpsg(lat, lon)
    const g = toGrid(epsg, lat, lon)
    if (!g) return []
    return kmCellsAround(g.e, g.n, radiusM).map(({ eKm, nKm }) => {
      const sheet = pnoaSheetName(eKm, nKm, epsg)
      return {
        id: sheet,
        epsg,
        bbox: [eKm * 1000, nKm * 1000, eKm * 1000 + 1000, nKm * 1000 + 1000] as [number, number, number, number],
        url: null,
        fileName: `PNOA-*-${sheet}-*.LAZ`,
        approxBytes: null,
      }
    })
  },
  portalUrl: () => CNIG_LIDAR_COB3_URL,
}

export const LIDAR_PROVIDERS: readonly LidarProvider[] = [ICGC_PROVIDER, PNOA_PROVIDER]

export interface LidarOffer {
  provider: LidarProvider
  tiles: ProviderTile[]
  /** Native CRS centre of the model (crop centre). */
  centre: { epsg: string; e: number; n: number }
}

/** Best official dataset for a location, or null outside coverage. */
export function findLidarOffer(lat: number, lon: number, radiusM: number, providers = LIDAR_PROVIDERS): LidarOffer | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null
  const sorted = [...providers].sort((a, b) => b.priority - a.priority)
  for (const p of sorted) {
    if (!p.covers(lat, lon)) continue
    const tiles = p.tilesAround(lat, lon, radiusM)
    if (tiles.length === 0) continue
    const epsg = tiles[0].epsg
    const g = toGrid(epsg, lat, lon)
    if (!g) continue
    return { provider: p, tiles, centre: { epsg, e: g.e, n: g.n } }
  }
  return null
}

/** Does a dropped file look like one of the offered tiles? */
export function matchesOfferedTile(fileName: string, offer: LidarOffer): boolean {
  const lower = fileName.toLowerCase()
  if (!/\.(laz|las)$/.test(lower)) return false
  return offer.tiles.some((t) => {
    if (offer.provider.id === 'icgc-lidar-territorial') return lower.includes(t.id)
    // PNOA: "...-432-4584-H31-..." (case-insensitive)
    return lower.includes(t.id.toLowerCase())
  })
}
