// ─── ortho-metadata ───────────────────────────────────────────────────────────
// Which orthophoto drapes the relief near the model, and when it was flown
// (T-357, FUSION F4). The imagery itself is painted by terrain-detail-layer
// from raster-sources; this module only answers "whose photo, which flight,
// how sharp" so the credits and the provenance table can say so:
//   PNOA — one WMS GetFeatureInfo on OI.MosaicElement at the site centre
//          (text/plain: "FECHA = '2024-07' … RESOLUCION = '0.25'"). NOT
//          text/html: IGN's CloudFront answers text/html + Accept-Encoding:
//          gzip (which every browser sends) with a 502 that has no
//          Access-Control-Allow-Origin, so the browser reports it as CORS.
//          text/plain + gzip is 200 with ACAO * (measured 2026-11-30).
//   ICGC — the newest per-year layer named in the orto-territorial WMS
//          capabilities (ortofoto-color-AAAA); the multibase WMTS has no
//          per-tile date.
// Asked once per scene (cached by site key). The ortho is render texture only:
// it never touches heights or analysis data.
//
// The parsers are pure; the fetches take an injectable fetch for tests.

import type { ProvenanceSource } from './provenance'
import { orthoSourceAt, PNOA, ICGC } from './basemap/raster-sources'

export interface OrthoInfo {
  provider: 'pnoa' | 'icgc'
  /** 'YYYY-MM' (PNOA) or 'YYYY' (ICGC); undefined when the service said nothing. */
  date?: string
  resolutionM?: number
}

function stripTags(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ')
}

/** Flight date and resolution from PNOA's OI.MosaicElement GetFeatureInfo (text/plain or text/html). */
export function parsePnoaFeatureInfo(html: string): { date?: string; resolutionM?: number } {
  const text = stripTags(html)
  const date = /Fecha[^0-9]{0,40}(\d{4}-\d{2})/i.exec(text)?.[1]
  const res = /Resoluci(?:ó|o|&oacute;)n[^0-9]{0,40}(\d+(?:[.,]\d+)?)/i.exec(text)?.[1]
  const resolutionM = res ? Number(res.replace(',', '.')) : undefined
  return { date, resolutionM: resolutionM && Number.isFinite(resolutionM) && resolutionM > 0 ? resolutionM : undefined }
}

/** Newest year among the ICGC orto-territorial WMS layer names (ortofoto-color-AAAA…). */
export function parseIcgcLatestYear(capabilitiesXml: string): string | undefined {
  let best: number | undefined
  const re = /<Name>\s*ortofoto[a-z_-]*?(\d{4})[^<]*<\/Name>/gi
  for (let m = re.exec(capabilitiesXml); m; m = re.exec(capabilitiesXml)) {
    const y = Number(m[1])
    if (y >= 1980 && y <= 2100 && (best === undefined || y > best)) best = y
  }
  return best === undefined ? undefined : String(best)
}

export function pnoaFeatureInfoUrl(lat: number, lon: number): string {
  const d = 0.005
  // WMS 1.3.0 + EPSG:4326 → axis order lat,lon.
  return 'https://www.ign.es/wms-inspire/pnoa-ma?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetFeatureInfo'
    + '&LAYERS=OI.MosaicElement&QUERY_LAYERS=OI.MosaicElement&CRS=EPSG:4326'
    + `&BBOX=${(lat - d).toFixed(6)},${(lon - d).toFixed(6)},${(lat + d).toFixed(6)},${(lon + d).toFixed(6)}`
    + '&WIDTH=101&HEIGHT=101&I=50&J=50&INFO_FORMAT=text/plain&STYLES='
}

export const ICGC_CAPABILITIES_URL = 'https://geoserveis.icgc.cat/servei/catalunya/orto-territorial/wms?SERVICE=WMS&REQUEST=GetCapabilities'
/** ICGC's current ortho is 25 cm; the capabilities give no per-site figure. */
const ICGC_RESOLUTION_M = 0.25

type FetchLike = (url: string, init?: RequestInit) => Promise<Pick<Response, 'ok' | 'text'>>

/** Flight info for the ortho that drapes (lat, lon), or null outside Spain. Never throws. */
export async function fetchOrthoInfo(lat: number, lon: number, fetchFn: FetchLike = fetch, signal?: AbortSignal): Promise<OrthoInfo | null> {
  const src = orthoSourceAt(lon, lat)
  if (!src) return null
  try {
    if (src.id === 'icgc') {
      const res = await fetchFn(ICGC_CAPABILITIES_URL, { mode: 'cors', signal })
      const date = res.ok ? parseIcgcLatestYear(await res.text()) : undefined
      return { provider: 'icgc', date, resolutionM: ICGC_RESOLUTION_M }
    }
    const res = await fetchFn(pnoaFeatureInfoUrl(lat, lon), { mode: 'cors', signal })
    return { provider: 'pnoa', ...(res.ok ? parsePnoaFeatureInfo(await res.text()) : {}) }
  } catch {
    // Offline / blocked: the photo still drapes; the credit just has no date.
    return { provider: src.id === 'icgc' ? 'icgc' : 'pnoa' }
  }
}

/** "PNOA 2024-07, 0,25 m" — what the credits and the legend show. */
export function orthoLabel(info: OrthoInfo): string {
  const name = info.provider === 'icgc' ? 'ICGC' : 'PNOA'
  const parts = [info.date ? `${name} ${info.date}` : `${name} (date unavailable)`]
  if (info.resolutionM) parts.push(`${String(info.resolutionM).replace('.', ',')} m`)
  return parts.join(', ')
}

/** The ortho as a provenance source (class visual-only, method orthophoto). */
export function orthoProvenanceSource(info: OrthoInfo, retrievedAt: string): ProvenanceSource {
  const src = info.provider === 'icgc' ? ICGC : PNOA
  return {
    id: info.provider === 'icgc' ? 'icgc-ortho' : 'pnoa-ortho',
    label: orthoLabel(info),
    licence: 'CC BY 4.0',
    attribution: `${orthoLabel(info)} · ${src.attribution}`,
    sourceDate: info.date,
    retrievedAt,
    resolutionM: info.resolutionM,
    method: 'orthophoto',
    limitations: ['Render texture only: never used for heights or analysis.'],
  }
}

/** Class of every ortho source (D-353): render texture, never data. */
export const ORTHO_CLASS = 'visual-only' as const

/** Backoff before re-asking for a dateless answer; one retry per entry (max 2). */
export const ORTHO_RETRY_DELAYS_MS = [5_000, 20_000] as const

interface CacheEntry { p: Promise<OrthoInfo | null>; attempts: number; settledAt?: number; dateless?: boolean }
const cache = new Map<string, CacheEntry>()
const siteKey = (lat: number, lon: number) => `${lat.toFixed(3)},${lon.toFixed(3)}`

/**
 * fetchOrthoInfo once per site (≈100 m key). An answer without a date (blocked,
 * offline, service hiccup) is not kept for the session: after the backoff in
 * ORTHO_RETRY_DELAYS_MS the next call asks again, at most twice more.
 */
export function orthoInfoForSite(
  lat: number, lon: number, fetchFn: FetchLike = fetch, now: number = Date.now(),
): Promise<OrthoInfo | null> {
  const key = siteKey(lat, lon)
  const hit = cache.get(key)
  if (hit) {
    const delay = hit.dateless ? ORTHO_RETRY_DELAYS_MS[hit.attempts - 1] : undefined
    if (delay === undefined || hit.settledAt === undefined || now - hit.settledAt < delay) return hit.p
  }
  const entry: CacheEntry = { attempts: (hit?.attempts ?? 0) + 1, p: Promise.resolve(null) }
  entry.p = fetchOrthoInfo(lat, lon, fetchFn).then((info) => {
    entry.settledAt = Date.now()
    entry.dateless = !!info && !info.date
    return info
  })
  cache.delete(key)
  cache.set(key, entry)
  while (cache.size > 16) cache.delete(cache.keys().next().value as string)
  return entry.p
}

/** ms until orthoInfoForSite will re-ask for this site, or null when it will not. */
export function orthoRetryInMs(lat: number, lon: number, now: number = Date.now()): number | null {
  const hit = cache.get(siteKey(lat, lon))
  if (!hit?.dateless || hit.settledAt === undefined) return null
  const delay = ORTHO_RETRY_DELAYS_MS[hit.attempts - 1]
  return delay === undefined ? null : Math.max(0, hit.settledAt + delay - now)
}

/** Tests only. */
export function _resetOrthoCache(): void { cache.clear() }

// ── Alignment offset (QA metric) ──────────────────────────────────────────────
// How far the photo sits from the mapped footprints, in pixels: the integer
// shift (dx, dy) of the footprint mask that best matches the ortho's edge
// strength. Both grids are w×h, same georeference. In QA: paint the footprints
// (OSM/Catastro) and a Sobel of the ortho square into the same frame and read
// `px` × metres-per-pixel.

export interface OrthoOffset { dx: number; dy: number; px: number; score: number }

export function orthoOffsetPx(
  edges: ArrayLike<number>, footprints: ArrayLike<number>, w: number, h: number, maxShift = 8,
): OrthoOffset {
  let best: OrthoOffset = { dx: 0, dy: 0, px: 0, score: -Infinity }
  for (let dy = -maxShift; dy <= maxShift; dy++) {
    for (let dx = -maxShift; dx <= maxShift; dx++) {
      let s = 0
      let n = 0
      for (let y = Math.max(0, -dy); y < Math.min(h, h - dy); y++) {
        for (let x = Math.max(0, -dx); x < Math.min(w, w - dx); x++) {
          const f = footprints[y * w + x]
          if (!f) continue
          s += f * edges[(y + dy) * w + (x + dx)]
          n++
        }
      }
      const score = n > 0 ? s / n : 0
      const px = Math.hypot(dx, dy)
      if (score > best.score || (score === best.score && px < best.px)) best = { dx, dy, px, score }
    }
  }
  return best
}
