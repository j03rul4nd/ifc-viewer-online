// ─── getfeatureinfo ───────────────────────────────────────────────────────────
// WMS 1.3.0 GetMap / GetFeatureInfo URL builders and response parsers.
//
// Axis order: in WMS 1.3.0 EPSG:4326 is lat,lon, so BBOX is
// `minLat,minLon,maxLat,maxLon` (not the x,y order of CRS:84 or WMS 1.1.1).
// Inputs here are always [west, south, east, north] like the rest of the app.
//
// Pure, worker-safe.

export type BboxWSEN = [number, number, number, number]

export interface WmsImageParams {
  layer: string
  bbox4326: BboxWSEN
  width: number
  height: number
  styles?: string
}

function bboxParam(b: BboxWSEN): string {
  const [w, s, e, n] = b
  return `${s},${w},${n},${e}`
}

function withQuery(base: string, params: Record<string, string | number>): string {
  const q = Object.entries(params)
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
    .join('&')
  return base + (base.includes('?') ? '&' : '?') + q
}

export function buildGetMapUrl(base: string, p: WmsImageParams & { format?: string }): string {
  return withQuery(base, {
    SERVICE: 'WMS',
    VERSION: '1.3.0',
    REQUEST: 'GetMap',
    LAYERS: p.layer,
    STYLES: p.styles ?? '',
    CRS: 'EPSG:4326',
    BBOX: bboxParam(p.bbox4326),
    WIDTH: p.width,
    HEIGHT: p.height,
    FORMAT: p.format ?? 'image/png',
    TRANSPARENT: 'TRUE',
  })
}

export function buildGetFeatureInfoUrl(
  base: string,
  p: WmsImageParams & { i: number; j: number; infoFormat?: string },
): string {
  return withQuery(base, {
    SERVICE: 'WMS',
    VERSION: '1.3.0',
    REQUEST: 'GetFeatureInfo',
    LAYERS: p.layer,
    QUERY_LAYERS: p.layer,
    STYLES: p.styles ?? '',
    CRS: 'EPSG:4326',
    BBOX: bboxParam(p.bbox4326),
    WIDTH: p.width,
    HEIGHT: p.height,
    I: Math.round(p.i),
    J: Math.round(p.j),
    INFO_FORMAT: p.infoFormat ?? 'application/json',
  })
}

/** Pixel (i = column from west, j = row from north) holding lon/lat in an image over bbox. */
export function pixelOf(lon: number, lat: number, b: BboxWSEN, width: number, height: number): { i: number; j: number } {
  const [w, s, e, n] = b
  const i = Math.min(width - 1, Math.max(0, Math.floor(((lon - w) / (e - w)) * width)))
  const j = Math.min(height - 1, Math.max(0, Math.floor(((n - lat) / (n - s)) * height)))
  return { i, j }
}

/** Raster nodata sentinels: ≤ 0, 999 and above (IDEE uses 999), ≥ 1e30. */
export function isDepth(n: number): boolean {
  return Number.isFinite(n) && n > 0 && n < 999
}

export interface GfiValue {
  /** Numeric value (e.g. water depth, m); null when the service says there is none. */
  value: number | null
}

/**
 * GeoServer-style JSON (`properties.GRAY_INDEX`). Raster layers answer 0 both
 * where the zone is dry and outside their coverage, so a value ≤ 0 is "none",
 * never a measured 0. Returns undefined when the body is not that JSON.
 */
export function parseGfiJson(text: string, field = 'GRAY_INDEX'): GfiValue | undefined {
  let doc: unknown
  try { doc = JSON.parse(text) } catch { return undefined }
  const features = (doc as { features?: Array<{ properties?: Record<string, unknown> }> })?.features
  if (!Array.isArray(features)) return undefined
  let best: number | null = null
  for (const f of features) {
    const v = f?.properties?.[field]
    const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v.replace(',', '.')) : NaN
    if (Number.isFinite(n) && isDepth(n)) best = best === null ? n : Math.max(best, n)
  }
  return { value: best }
}

/**
 * text/html table (IDEE flood service): first numeric `<td>` after a label
 * `<td>`; "NO DATA" → null. Decimal comma accepted.
 */
export function parseGfiHtml(html: string, label = /Profundidad/i): GfiValue {
  const cells = Array.from(html.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)).map((m) => m[1].replace(/<[^>]+>/g, '').trim())
  for (let k = 0; k < cells.length - 1; k++) {
    if (!label.test(cells[k])) continue
    const raw = cells[k + 1]
    if (/no\s*data/i.test(raw)) return { value: null }
    const n = Number(raw.replace(',', '.'))
    return { value: isDepth(n) ? n : null }
  }
  return { value: null }
}
