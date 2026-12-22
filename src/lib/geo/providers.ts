// ─── Map provider registry ────────────────────────────────────────────────────
// Built-in basemap providers (plan §3.10 + Appendix A), the national mapping
// agencies (national-providers.ts) and the user's own sources — the
// vendor-lock-in escape hatch: any keyed/paid provider works by embedding the
// key in the user's own template, stored only locally.
//
// Licensing is encoded as data, not buried in comments:
//   • requiresTermsNotice — user must acknowledge the provider's terms once
//     before first use (geoStore.termsAccepted). Esri imagery is free only for
//     non-revenue use; EOX Sentinel-2 is CC-BY-NC. Neither may be a silent
//     default — satellite ALWAYS goes through the terms sheet (§9.3).
//   • attribution — shown verbatim in the attribution pill (T17). Removing it
//     violates the provider's license; it is not a style choice.
//   • lastReviewed — month the terms were last manually checked. Re-verify at GA.

import { ok, err, type Result } from '../result'
import { createLogger } from '../logger'
import type { MapProvider } from './geo-types'
import { getMapStyle, MAP_STYLE_IDS, type MapStyleId } from './basemap/map-styles'
import { RASTER_SOURCES } from './basemap/raster-sources'
import { NATIONAL_PROVIDERS } from './national-providers'
import { expandTileTemplate, isBboxTemplate } from './tile-template'

const log = createLogger('GeoProviders')

/** Vector Standard: sharp at any zoom and DPR, and our own cartography. */
export const DEFAULT_PROVIDER_ID = 'vt-standard'

const LS_CUSTOM = 'ifc-geo-custom-provider:v1'
const LS_CUSTOMS = 'ifc-geo-custom-providers:v2'

// ── Built-ins (Appendix A, licensing verified 2026-06) ─────────────────────────

/**
 * OpenFreeMap: OpenMapTiles-schema vector tiles of the whole planet built from
 * OSM, free with no key and no usage cap, commercial use allowed (attribution
 * only). TileJSON, because the tile URL is versioned and changes weekly.
 */
export const OPENFREEMAP_TILEJSON = 'https://tiles.openfreemap.org/planet'
const VECTOR_ATTRIBUTION = '© OpenStreetMap contributors · OpenFreeMap © OpenMapTiles'

/** Vector map styles offered, in UI order. Ids are `vt-<style>`. */
export const VECTOR_STYLE_IDS: readonly MapStyleId[] = MAP_STYLE_IDS
export const DEFAULT_VECTOR_PROVIDER_ID = 'vt-standard'

export function vectorProviderId(style: MapStyleId): string { return `vt-${style}` }

const LS_VECTOR = 'ifc-geo-vector-style:v1'

/** The vector style last used, so "Vector" brings back the one you picked. */
export function lastVectorProviderId(): string {
  try {
    const v = localStorage.getItem(LS_VECTOR)
    if (v && isVectorProviderId(v) && MAP_STYLE_IDS.includes(v.slice(3) as MapStyleId)) return v
  } catch { /* storage blocked — default */ }
  return DEFAULT_VECTOR_PROVIDER_ID
}

export function rememberVectorProvider(id: string): void {
  if (!isVectorProviderId(id)) return
  try { localStorage.setItem(LS_VECTOR, id) } catch { /* ignore */ }
}
export function isVectorProviderId(id: string): boolean { return id.startsWith('vt-') }

function vectorProvider(style: MapStyleId): MapProvider {
  return {
    id: vectorProviderId(style),
    kind: 'streets',
    // Raster fallback for the terrain drape only — see MapProvider.vector.
    urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    // Every source the style mixes in is credited — a licence condition.
    attribution: [VECTOR_ATTRIBUTION, ...getMapStyle(style).rasters.map((r) => RASTER_SOURCES[r.source].attribution)].join(' · '),
    maxZoom: 20,
    tileDimension: 512,
    requiresTermsNotice: false,
    homepage: 'https://openfreemap.org',
    lastReviewed: '2026-10',
    vector: { tileJsonUrl: OPENFREEMAP_TILEJSON, styleId: style },
  }
}

export const BUILTIN_PROVIDERS: readonly MapProvider[] = [
  ...MAP_STYLE_IDS.map(vectorProvider),
  {
    id: 'osm',
    kind: 'streets',
    urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '© OpenStreetMap contributors',
    maxZoom: 19,
    tileDimension: 256,
    requiresTermsNotice: false,
    homepage: 'https://www.openstreetmap.org/copyright',
    lastReviewed: '2026-06',
  },
  {
    id: 'opentopomap',
    kind: 'topo',
    urlTemplate: 'https://tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: 'Map data © OpenStreetMap contributors, SRTM — style © OpenTopoMap (CC-BY-SA)',
    maxZoom: 17,
    tileDimension: 256,
    requiresTermsNotice: false,
    homepage: 'https://opentopomap.org',
    lastReviewed: '2026-06',
  },
  {
    // Free ONLY for non-revenue apps under the ArcGIS terms — never a silent
    // default; gated behind explicit user acceptance (requiresTermsNotice).
    id: 'esri-imagery',
    kind: 'satellite',
    urlTemplate: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community',
    maxZoom: 19,
    tileDimension: 256,
    requiresTermsNotice: true,
    homepage: 'https://www.esri.com/en-us/legal/terms/full-master-agreement',
    lastReviewed: '2026-06',
  },
  {
    // CC-BY-NC — non-commercial use only. Opt-in with terms notice (NC flag).
    id: 'eox-s2',
    kind: 'satellite',
    urlTemplate: 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2023_3857/default/g/{z}/{y}/{x}.jpg',
    attribution: 'Sentinel-2 cloudless by EOX IT Services GmbH (CC-BY-NC-SA 4.0, modified Copernicus Sentinel data)',
    maxZoom: 16,
    tileDimension: 256,
    requiresTermsNotice: true,
    homepage: 'https://s2maps.eu',
    lastReviewed: '2026-06',
  },
  {
    // Low-res global fallback (≈250 m) — open NASA imagery, attribution requested.
    id: 'gibs',
    kind: 'satellite',
    urlTemplate: 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_ShadedRelief_Bathymetry/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg',
    attribution: 'Imagery courtesy NASA EOSDIS GIBS',
    maxZoom: 8,
    tileDimension: 256,
    requiresTermsNotice: false,
    homepage: 'https://nasa-gibs.github.io/gibs-api-docs/',
    lastReviewed: '2026-06',
  },
]

// ── The user's own sources ──────────────────────────────────────────────────────

const MAX_TEMPLATE_LENGTH = 2048
const MAX_CUSTOM = 20

export interface CustomSource { id: string; name: string; urlTemplate: string; attribution: string }

/**
 * Validate a user-supplied tile template: https, with {z} {x} {y} in any order
 * (XYZ, WMTS REST) or {bbox-epsg-3857} (WMS). Returns the trimmed template.
 */
export function validateCustomTemplate(url: string): Result<string> {
  const trimmed = url.trim()
  if (!trimmed) return err(new Error('emptyTemplate'))
  if (trimmed.length > MAX_TEMPLATE_LENGTH) return err(new Error('templateTooLong'))
  if (/\s/.test(trimmed)) return err(new Error('templateWhitespace'))
  if (!/^https:\/\//i.test(trimmed)) return err(new Error('httpsRequired'))
  if (!isBboxTemplate(trimmed)) {
    for (const ph of ['{z}', '{x}', '{y}'] as const) {
      if (!trimmed.includes(ph)) return err(new Error('missingPlaceholders'))
    }
  }
  try { new URL(expandTileTemplate(trimmed, 0, 0, 0)) } catch { return err(new Error('invalidUrl')) }
  return ok(trimmed)
}

export function customSources(): CustomSource[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(LS_CUSTOMS) ?? 'null')
    const list = Array.isArray(raw) ? raw : [legacySource()]
    return list.filter(isCustomSource)
  } catch { return [] } // corrupt entry — treat as unset
}

/** The single slot of earlier versions, kept under its old id so a saved choice still resolves. */
function legacySource(): unknown {
  const v: unknown = JSON.parse(localStorage.getItem(LS_CUSTOM) ?? 'null')
  return v && typeof v === 'object' ? { attribution: '', ...v, id: 'custom', name: hostOf((v as { urlTemplate?: string }).urlTemplate) } : null
}

function isCustomSource(v: unknown): v is CustomSource {
  if (!v || typeof v !== 'object') return false
  const o = v as Record<string, unknown>
  return typeof o.id === 'string' && typeof o.name === 'string' && typeof o.attribution === 'string'
    && typeof o.urlTemplate === 'string' && validateCustomTemplate(o.urlTemplate).ok
}

const hostOf = (url: string | undefined): string => { try { return new URL(url ?? '').hostname } catch { return 'Custom' } }

function writeCustomSources(list: CustomSource[]): void {
  try {
    localStorage.setItem(LS_CUSTOMS, JSON.stringify(list))
    localStorage.removeItem(LS_CUSTOM)
  } catch (e) { log.warn('custom provider persistence failed:', e) }
}

/** Validate + add a source (the same template again updates it). Returns the resolved provider. */
export function saveCustomProvider(urlTemplate: string, attribution: string, name = ''): Result<MapProvider> {
  const v = validateCustomTemplate(urlTemplate)
  if (!v.ok) return v
  const list = customSources()
  const same = list.find((s) => s.urlTemplate === v.value)
  const source: CustomSource = {
    id: same?.id ?? (list.length ? `custom-${Date.now().toString(36)}` : 'custom'),
    name: name.trim() || same?.name || hostOf(v.value), urlTemplate: v.value, attribution: attribution.trim(),
  }
  writeCustomSources([...list.filter((s) => s.id !== source.id), source].slice(-MAX_CUSTOM))
  return ok(customProvider(source))
}

export function removeCustomSource(id: string): void {
  writeCustomSources(customSources().filter((s) => s.id !== id))
}

export function loadCustomProvider(id = 'custom'): MapProvider | null {
  const s = customSources().find((x) => x.id === id)
  return s ? customProvider(s) : null
}

export function clearCustomProvider(): void {
  try { localStorage.removeItem(LS_CUSTOM); localStorage.removeItem(LS_CUSTOMS) } catch { /* ignore */ }
}

export const isCustomProviderId = (id: string): boolean => id === 'custom' || id.startsWith('custom-')

function customProvider(s: CustomSource): MapProvider {
  return {
    id: s.id,
    kind: 'custom',
    urlTemplate: s.urlTemplate,
    attribution: s.attribution || 'Custom tile source (user-configured)',
    maxZoom: 19,
    tileDimension: isBboxTemplate(s.urlTemplate) ? 512 : 256,
    requiresTermsNotice: false, // user supplied it — their terms, their call
    homepage: '',
    lastReviewed: '',
  }
}

// ── Resolution ──────────────────────────────────────────────────────────────────

/** Resolve a provider id (custom ids read the saved list). Null when unknown/unset. */
export function resolveProvider(id: string): MapProvider | null {
  if (isCustomProviderId(id)) return loadCustomProvider(id)
  return BUILTIN_PROVIDERS.find((p) => p.id === id) ?? NATIONAL_PROVIDERS.find((p) => p.id === id) ?? null
}

/**
 * Expand a tile template. Only z/x/y (and a fixed subdomain) go into the URL —
 * never user/model data (INV-5).
 */
export function buildTileUrl(provider: MapProvider, z: number, x: number, y: number): string {
  return expandTileTemplate(provider.urlTemplate, z, x, y)
}
