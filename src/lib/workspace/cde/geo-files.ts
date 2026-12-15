// ─── Geospatial files in the CDE: recognise, describe, convert ───────────────
// Point clouds, vector layers, rasters / DEMs, 3D Tiles and web-service links
// kept in Files. Everything here reads HEADERS: a multi-GB scan is described
// from its first few hundred bytes, never loaded whole for a cover.
// Pure (DOMParser is the only browser API used, and jsdom has it for tests).

import type { ServiceKind } from './model'

export type GeoFacts = {
  kind: 'geo'
  /** Short format name: "LAS 1.4", "PLY binary", "GeoJSON", "WFS 2.0.0"… */
  format: string
  points?: number
  features?: number
  /** Width × height in pixels (rasters). */
  pixels?: [number, number]
  /** Coordinate reference, when the file says ("EPSG:25831"). */
  crs?: string
  /** Min/max in the file's own coordinates: [minX, minY, minZ, maxX, maxY, maxZ] (z may be 0). */
  extent?: [number, number, number, number, number, number]
  /** Layers / feature types a service offers (first few). */
  layers?: string[]
  title?: string
  /** Read from a sample, so counts are estimates. */
  estimate?: boolean
}

/** Bytes read from the start of a file to describe it. */
export const GEO_HEADER_BYTES = 64 * 1024
/** Text formats are parsed whole up to this size; above it they are counted from a prefix. */
export const GEO_TEXT_FULL = 24 * 1024 * 1024

// ── Service links ────────────────────────────────────────────────────────────

/** What a pasted URL is: WFS, WMS, WMTS, an XYZ template, a 3D Tiles tileset or a GeoJSON URL. */
export function detectService(raw: string): { kind: ServiceKind; url: string } | null {
  const url = raw.trim()
  if (!/^https?:\/\//i.test(url)) return null
  if (/\{z\}/i.test(url) && /\{x\}/i.test(url) && /\{y\}/i.test(url)) return { kind: 'xyz', url }
  let u: URL
  try { u = new URL(url) } catch { return null }
  const q = new Map([...u.searchParams.entries()].map(([k, v]) => [k.toLowerCase(), v.toLowerCase()]))
  const svc = q.get('service')
  if (svc === 'wfs' || q.get('typename') || q.get('typenames')) return { kind: 'wfs', url }
  if (svc === 'wms') return { kind: 'wms', url }
  if (svc === 'wmts' || /\/wmts(\/|$)/i.test(u.pathname) || /\{TileMatrix\}/i.test(url)) return { kind: 'wmts', url }
  const path = u.pathname.toLowerCase()
  if (path.endsWith('tileset.json')) return { kind: 'tiles3d', url }
  if (/\.(geo)?json$/.test(path) || q.get('f') === 'geojson' || q.get('outputformat')?.includes('json')) return { kind: 'geojson', url }
  if (/\/wfs(\/|$)/.test(path)) return { kind: 'wfs', url }
  if (/\/wms(\/|$)/.test(path)) return { kind: 'wms', url }
  return null
}

/** A readable default name for a service link: host and last path segment. */
export function serviceName(kind: ServiceKind, url: string): string {
  try {
    const u = new URL(url.replace(/\{[^}]+\}/g, '0'))
    const seg = u.pathname.split('/').filter(Boolean).filter((s) => !/^\d+$/.test(s)).pop()
    return `${kind.toUpperCase()} · ${u.hostname}${seg ? ` · ${decodeURIComponent(seg)}` : ''}`
  } catch { return kind.toUpperCase() }
}

/** The GetCapabilities URL of a WMS/WMTS/WFS endpoint (keeps the endpoint's own query, e.g. a map= parameter). */
export function capabilitiesUrl(kind: 'wms' | 'wmts' | 'wfs', endpoint: string): string {
  const u = new URL(endpoint)
  for (const k of [...u.searchParams.keys()]) if (/^(service|request|version|acceptversions)$/i.test(k)) u.searchParams.delete(k)
  u.searchParams.set('SERVICE', kind.toUpperCase())
  u.searchParams.set('REQUEST', 'GetCapabilities')
  return u.toString()
}

const localName = (e: Element) => e.localName
const childText = (el: Element, name: string) => [...el.children].find((c) => localName(c) === name)?.textContent?.trim() ?? ''

/** Title and layer names of a WMS or WMTS capabilities document. */
export function mapCapabilities(xml: string): GeoFacts | null {
  let doc: Document
  try { doc = new DOMParser().parseFromString(xml, 'application/xml') } catch { return null }
  const root = doc.documentElement
  if (!root || doc.getElementsByTagName('parsererror').length) return null
  const isWms = /WMS_Capabilities|WMT_MS_Capabilities/.test(root.localName)
  const isWmts = root.localName === 'Capabilities' && /wmts/i.test(root.namespaceURI ?? '')
  if (!isWms && !isWmts) return null
  const all = [...doc.getElementsByTagName('*')]
  const service = all.find((e) => localName(e) === 'Service' || localName(e) === 'ServiceIdentification')
  const title = service ? childText(service, 'Title') : ''
  const layers = all.filter((e) => localName(e) === 'Layer')
    .map((l) => (isWmts ? childText(l, 'Identifier') : childText(l, 'Name')))
    .filter(Boolean)
  return { kind: 'geo', format: `${isWms ? 'WMS' : 'WMTS'} ${root.getAttribute('version') ?? ''}`.trim(), title: title || undefined, layers: layers.slice(0, 12), features: undefined }
}

// ── Point clouds ─────────────────────────────────────────────────────────────

/** LAS / LAZ public header (both share it): version, point count and extent. */
export function lasHeader(buf: ArrayBuffer): GeoFacts | null {
  if (buf.byteLength < 227) return null
  const v = new DataView(buf)
  if (String.fromCharCode(v.getUint8(0), v.getUint8(1), v.getUint8(2), v.getUint8(3)) !== 'LASF') return null
  const major = v.getUint8(24), minor = v.getUint8(25)
  let points = v.getUint32(107, true)
  if (major === 1 && minor >= 4 && buf.byteLength >= 255) {
    const big = Number(v.getBigUint64(247, true))
    if (big > 0) points = big
  }
  const d = (o: number) => v.getFloat64(o, true)
  const extent: GeoFacts['extent'] = [d(187), d(203), d(219), d(179), d(195), d(211)]
  const compressed = (v.getUint8(104) & 0x80) !== 0
  return { kind: 'geo', format: `${compressed ? 'LAZ' : 'LAS'} ${major}.${minor}`, points, extent: extent.every(Number.isFinite) ? extent : undefined }
}

/** PLY header: ascii/binary and the vertex count. */
export function plyHeader(text: string): GeoFacts | null {
  if (!text.startsWith('ply')) return null
  const end = text.indexOf('end_header')
  const head = end > 0 ? text.slice(0, end) : text
  const format = head.match(/^format\s+(\w+)/m)?.[1] ?? 'ascii'
  const points = Number(head.match(/^element\s+vertex\s+(\d+)/m)?.[1])
  return { kind: 'geo', format: `PLY ${format.startsWith('binary') ? 'binary' : 'ascii'}`, points: Number.isFinite(points) ? points : undefined }
}

/** E57: only the signature and version are cheap; the point count lives in an XML section further in. */
export function e57Header(buf: ArrayBuffer): GeoFacts | null {
  if (buf.byteLength < 16) return null
  const sig = String.fromCharCode(...new Uint8Array(buf, 0, 8))
  if (sig !== 'ASTM-E57') return null
  const v = new DataView(buf)
  return { kind: 'geo', format: `E57 ${v.getUint32(8, true)}.${v.getUint32(12, true)}` }
}

/**
 * XYZ / PTS / ASC text: the extent of the rows in `sample` and a point count
 * estimated from the file size (exact when the sample is the whole file).
 */
export function xyzSample(sample: string, fileSize: number): GeoFacts | null {
  const complete = sample.length >= fileSize
  const lines = sample.split(/\r?\n/)
  if (!complete) lines.pop() // last line may be cut
  const ext = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]
  let rows = 0, bytes = 0
  for (const line of lines) {
    bytes += line.length + 1
    const n = line.trim().split(/[\s,;]+/).map(Number)
    if (n.length < 3 || !n.slice(0, 3).every(Number.isFinite)) continue
    rows++
    for (let i = 0; i < 3; i++) { ext[i] = Math.min(ext[i], n[i]); ext[i + 3] = Math.max(ext[i + 3], n[i]) }
  }
  if (!rows) return null
  const points = complete ? rows : Math.round((fileSize / bytes) * rows)
  return { kind: 'geo', format: 'XYZ', points, extent: ext as GeoFacts['extent'], estimate: !complete }
}

// ── Vector layers ────────────────────────────────────────────────────────────

type Pos = number[]
function grow(b: number[], p: Pos) {
  if (p.length < 2 || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) return
  b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[3] = Math.max(b[3], p[0]); b[4] = Math.max(b[4], p[1])
}
function walkCoords(c: unknown, b: number[]) {
  if (!Array.isArray(c)) return
  if (typeof c[0] === 'number') grow(b, c as Pos)
  else for (const x of c) walkCoords(x, b)
}
const finish = (b: number[]): GeoFacts['extent'] | undefined => (Number.isFinite(b[0]) ? [b[0], b[1], 0, b[3], b[4], 0] : undefined)

/** Feature count and lon/lat extent of GeoJSON text; a prefix of a huge file gives an estimate. */
export function geojsonFacts(text: string, fileSize = text.length): GeoFacts | null {
  if (text.length < fileSize) {
    const n = (text.match(/"type"\s*:\s*"Feature"/g) ?? []).length
    return n ? { kind: 'geo', format: 'GeoJSON', features: Math.round((fileSize / text.length) * n), estimate: true } : null
  }
  let j: unknown
  try { j = JSON.parse(text) } catch { return null }
  if (!j || typeof j !== 'object') return null
  const o = j as { type?: string; features?: unknown[]; geometry?: { coordinates?: unknown }; coordinates?: unknown; crs?: { properties?: { name?: string } } }
  const feats = o.type === 'FeatureCollection' && Array.isArray(o.features) ? o.features : o.type === 'Feature' ? [o] : o.coordinates ? [{ geometry: o }] : null
  if (!feats) return null
  const b = [Infinity, Infinity, 0, -Infinity, -Infinity, 0]
  for (const f of feats) walkCoords((f as { geometry?: { coordinates?: unknown } })?.geometry?.coordinates, b)
  const crsName = o.crs?.properties?.name
  const epsg = crsName?.match(/EPSG:{1,2}(\d+)/)?.[1]
  return { kind: 'geo', format: 'GeoJSON', features: feats.length, extent: finish(b), crs: epsg ? `EPSG:${epsg}` : 'EPSG:4326' }
}

const coordsOf = (s: string): Pos[] => s.trim().split(/\s+/).map((t) => t.split(',').map(Number)).filter((p) => p.length >= 2 && p.every(Number.isFinite))

/** KML (Placemarks with Point / LineString / Polygon, MultiGeometry flattened) → GeoJSON. */
export function kmlToGeoJson(xml: string): { type: 'FeatureCollection'; features: unknown[] } | null {
  let doc: Document
  try { doc = new DOMParser().parseFromString(xml, 'application/xml') } catch { return null }
  if (doc.documentElement?.localName !== 'kml' || doc.getElementsByTagName('parsererror').length) return null
  const features: unknown[] = []
  for (const pm of [...doc.getElementsByTagName('*')].filter((e) => localName(e) === 'Placemark')) {
    const name = childText(pm, 'name'), description = childText(pm, 'description')
    const props: Record<string, string> = {}
    if (name) props.name = name
    if (description) props.description = description
    for (const d of [...pm.getElementsByTagName('*')].filter((e) => localName(e) === 'Data' || localName(e) === 'SimpleData')) {
      const k = d.getAttribute('name'); if (!k) continue
      props[k] = localName(d) === 'Data' ? childText(d, 'value') : d.textContent?.trim() ?? ''
    }
    const geoms: unknown[] = []
    for (const g of [...pm.getElementsByTagName('*')]) {
      const ln = localName(g)
      const coords = () => coordsOf([...g.getElementsByTagName('*')].find((e) => localName(e) === 'coordinates')?.textContent ?? '')
      if (ln === 'Point') { const c = coords()[0]; if (c) geoms.push({ type: 'Point', coordinates: c }) }
      else if (ln === 'LineString') { const c = coords(); if (c.length > 1) geoms.push({ type: 'LineString', coordinates: c }) }
      else if (ln === 'Polygon') {
        const rings = [...g.getElementsByTagName('*')].filter((e) => localName(e) === 'LinearRing')
          .map((r) => coordsOf([...r.getElementsByTagName('*')].find((e) => localName(e) === 'coordinates')?.textContent ?? '')).filter((r) => r.length > 2)
        if (rings.length) geoms.push({ type: 'Polygon', coordinates: rings })
      }
    }
    if (geoms.length === 1) features.push({ type: 'Feature', properties: props, geometry: geoms[0] })
    else if (geoms.length > 1) features.push({ type: 'Feature', properties: props, geometry: { type: 'GeometryCollection', geometries: geoms } })
  }
  return { type: 'FeatureCollection', features }
}

/** GPX (waypoints, tracks, routes) → GeoJSON. Elevation is kept as the third coordinate. */
export function gpxToGeoJson(xml: string): { type: 'FeatureCollection'; features: unknown[] } | null {
  let doc: Document
  try { doc = new DOMParser().parseFromString(xml, 'application/xml') } catch { return null }
  if (doc.documentElement?.localName !== 'gpx' || doc.getElementsByTagName('parsererror').length) return null
  const pt = (e: Element): Pos | null => {
    const lat = Number(e.getAttribute('lat')), lon = Number(e.getAttribute('lon'))
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null
    const ele = Number(childText(e, 'ele'))
    return childText(e, 'ele') && Number.isFinite(ele) ? [lon, lat, ele] : [lon, lat]
  }
  const els = (root: Element | Document, name: string) => [...root.getElementsByTagName('*')].filter((e) => localName(e) === name)
  const features: unknown[] = []
  for (const w of els(doc, 'wpt')) { const p = pt(w); if (p) features.push({ type: 'Feature', properties: { name: childText(w, 'name') || undefined }, geometry: { type: 'Point', coordinates: p } }) }
  for (const t of els(doc, 'trk')) {
    const segs = els(t, 'trkseg').map((s) => els(s, 'trkpt').map(pt).filter((p): p is Pos => !!p)).filter((s) => s.length > 1)
    if (segs.length) features.push({ type: 'Feature', properties: { name: childText(t, 'name') || undefined }, geometry: segs.length === 1 ? { type: 'LineString', coordinates: segs[0] } : { type: 'MultiLineString', coordinates: segs } })
  }
  for (const r of els(doc, 'rte')) {
    const c = els(r, 'rtept').map(pt).filter((p): p is Pos => !!p)
    if (c.length > 1) features.push({ type: 'Feature', properties: { name: childText(r, 'name') || undefined }, geometry: { type: 'LineString', coordinates: c } })
  }
  return { type: 'FeatureCollection', features }
}

/** Any vector file in Files as GeoJSON text the viewer's layer loader reads. */
export function vectorToGeoJsonText(name: string, text: string): string | null {
  if (/\.kml$/i.test(name)) { const g = kmlToGeoJson(text); return g ? JSON.stringify(g) : null }
  if (/\.gpx$/i.test(name)) { const g = gpxToGeoJson(text); return g ? JSON.stringify(g) : null }
  return text.trimStart().startsWith('{') ? text : null
}

export function vectorFacts(name: string, text: string, fileSize: number): GeoFacts | null {
  if (/\.(kml|gpx)$/i.test(name)) {
    if (text.length < fileSize) {
      const n = (text.match(/<(Placemark|wpt|trk|rte)\b/g) ?? []).length
      return n ? { kind: 'geo', format: /\.kml$/i.test(name) ? 'KML' : 'GPX', features: Math.round((fileSize / text.length) * n), estimate: true } : null
    }
    const g = /\.kml$/i.test(name) ? kmlToGeoJson(text) : gpxToGeoJson(text)
    if (!g) return null
    const f = geojsonFacts(JSON.stringify(g))
    return f ? { ...f, format: /\.kml$/i.test(name) ? 'KML' : 'GPX' } : null
  }
  return geojsonFacts(text, fileSize)
}

// ── Rasters (GeoTIFF / DEM) ──────────────────────────────────────────────────

/**
 * Size, CRS and extent of a (Geo)TIFF from its first bytes: IFD0's width and
 * height, ModelPixelScale + ModelTiepoint for the extent and the GeoKey
 * directory for the EPSG code. Values stored past `buf` are skipped.
 */
export function tiffHeader(buf: ArrayBuffer): GeoFacts | null {
  if (buf.byteLength < 8) return null
  const v = new DataView(buf)
  const order = v.getUint16(0)
  const le = order === 0x4949
  if (!le && order !== 0x4d4d) return null
  const magic = v.getUint16(2, le)
  if (magic !== 42) return { kind: 'geo', format: magic === 43 ? 'BigTIFF' : 'TIFF' }
  const ifd = v.getUint32(4, le)
  if (ifd + 2 > buf.byteLength) return { kind: 'geo', format: 'TIFF' }
  const n = v.getUint16(ifd, le)
  const SIZE: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8 }
  const tags = new Map<number, number[]>()
  for (let i = 0; i < n; i++) {
    const e = ifd + 2 + i * 12
    if (e + 12 > buf.byteLength) break
    const tag = v.getUint16(e, le), type = v.getUint16(e + 2, le), count = v.getUint32(e + 4, le)
    const sz = (SIZE[type] ?? 1) * count
    const at = sz <= 4 ? e + 8 : v.getUint32(e + 8, le)
    if (at + sz > buf.byteLength || count > 4096) continue
    const vals: number[] = []
    for (let k = 0; k < count; k++) {
      const o = at + k * (SIZE[type] ?? 1)
      vals.push(type === 3 ? v.getUint16(o, le) : type === 4 ? v.getUint32(o, le) : type === 12 ? v.getFloat64(o, le) : type === 11 ? v.getFloat32(o, le) : v.getUint8(o))
    }
    tags.set(tag, vals)
  }
  const w = tags.get(256)?.[0], h = tags.get(257)?.[0]
  const scale = tags.get(33550), tie = tags.get(33922), keys = tags.get(34735)
  const geo = !!(scale || tie || keys)
  let crs: string | undefined
  if (keys && keys.length >= 4) {
    for (let k = 4; k + 3 < keys.length; k += 4) {
      if ((keys[k] === 3072 || keys[k] === 2048) && keys[k + 1] === 0 && keys[k + 3] > 0 && keys[k + 3] !== 32767) { crs = `EPSG:${keys[k + 3]}`; if (keys[k] === 3072) break }
    }
  }
  let extent: GeoFacts['extent']
  if (scale && tie && tie.length >= 6 && w && h) {
    const x0 = tie[3] - tie[0] * scale[0], y0 = tie[4] + tie[1] * scale[1]
    extent = [x0, y0 - h * scale[1], 0, x0 + w * scale[0], y0, 0]
  }
  return { kind: 'geo', format: geo ? 'GeoTIFF' : 'TIFF', pixels: w && h ? [w, h] : undefined, crs, extent }
}

// ── 3D Tiles ─────────────────────────────────────────────────────────────────

export function tilesetFacts(text: string): GeoFacts | null {
  let j: { asset?: { version?: string }; root?: { boundingVolume?: { region?: number[] }; children?: unknown[] } }
  try { j = JSON.parse(text) } catch { return null }
  if (!j?.asset || !j.root) return null
  const r = j.root.boundingVolume?.region
  const deg = (x: number) => (x * 180) / Math.PI
  return {
    kind: 'geo', format: `3D Tiles ${j.asset.version ?? ''}`.trim(),
    extent: r && r.length >= 6 ? [deg(r[0]), deg(r[1]), r[4], deg(r[2]), deg(r[3]), r[5]] : undefined,
    crs: r ? 'EPSG:4326' : undefined,
  }
}

// ── One entry point for covers ───────────────────────────────────────────────

/** How many bytes `geoFacts` wants from the start of a file of `size` bytes. */
export function geoReadLength(name: string, size: number): number {
  if (/\.(geojson|json|kml|gpx)$/i.test(name)) return Math.min(size, GEO_TEXT_FULL)
  return Math.min(size, GEO_HEADER_BYTES)
}

/** Describes a geospatial file from its first `geoReadLength` bytes. */
export function geoFacts(name: string, head: ArrayBuffer, size: number): GeoFacts | null {
  const lower = name.toLowerCase()
  const text = () => new TextDecoder().decode(head)
  // Text parsers compare characters with the size; UTF-8 makes a whole file
  // fewer characters than bytes, so a complete read reports its own length.
  const complete = head.byteLength >= size
  const sized = (t: string) => (complete ? t.length : size)
  if (/\.(las|laz)$/.test(lower)) return lasHeader(head)
  if (lower.endsWith('.e57')) return e57Header(head)
  if (lower.endsWith('.ply')) return plyHeader(new TextDecoder('latin1').decode(head.slice(0, 4096)))
  if (/\.(xyz|pts|pcd)$/.test(lower)) return lower.endsWith('.pcd') ? { kind: 'geo', format: 'PCD', points: Number(text().match(/^POINTS\s+(\d+)/m)?.[1]) || undefined } : (() => { const t = text(); return xyzSample(t, sized(t)) })()
  if (/\.(tif|tiff)$/.test(lower)) return tiffHeader(head)
  if (lower.endsWith('tileset.json')) return tilesetFacts(text())
  if (/\.(geojson|kml|gpx)$/.test(lower) || lower.endsWith('.geo.json')) { const t = text(); return vectorFacts(name, t, sized(t)) }
  return null
}
