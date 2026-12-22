// ─── to-geojson ───────────────────────────────────────────────────────────────
// A layer read from a file → the GeoJSON document parseGeoJson takes. Pure, so
// the MCP server can bundle it.

import proj4 from 'proj4'
import { resolveCrs } from '../../geo/crs'
import type { FileLayer, GeoJsonGeometry, Position } from './types'

/** Datums within a metre or so of WGS84, or a shift written in the file itself. */
const MODERN_DATUM = /ETRS|WGS_?(19)?84|NAD_?(19)?83|RGF_?(19)?93|GDA|SIRGAS|NZGD_?2000|JGD_?20|IGS|TOWGS84/i

/**
 * A file layer as a GeoJSON document with its CRS, for parseGeoJson.
 *
 * A code this build cannot resolve falls back to the file's own WKT, but only
 * over a modern datum: an old one without its shift lands up to hundreds of
 * metres off, and a wrong place is worse than asking.
 */
export function toGeoJsonDoc(l: FileLayer): Record<string, unknown> {
  const doc = { type: 'FeatureCollection', features: l.features }
  if (l.crs && resolvable(l.crs)) return { ...doc, crs: { type: 'name', properties: { name: l.crs } } }
  if (l.wkt && MODERN_DATUM.test(l.wkt)) {
    try {
      const c = proj4(l.wkt, 'EPSG:4326')
      const to = (p: Position): Position => {
        const [x, y] = c.forward([p[0], p[1]])
        return p.length > 2 ? [x, y, p[2]] : [x, y]
      }
      return { ...doc, features: l.features.map((f) => ({ ...f, geometry: f.geometry && mapGeometry(f.geometry, to) })) }
    } catch { /* a WKT proj4 cannot read: report the code */ }
  }
  return l.crs || l.wkt ? { ...doc, crs: { type: 'name', properties: { name: l.crs ?? 'unknown' } } } : doc
}

const resolvable = (crs: string): boolean => /^EPSG:(4326|4258|4979|4937)$/.test(crs) || resolveCrs(crs).ok

function mapGeometry(g: GeoJsonGeometry, to: (p: Position) => Position): GeoJsonGeometry {
  if (g.type === 'GeometryCollection') return { ...g, geometries: g.geometries.map((x) => mapGeometry(x, to)) }
  const walk = (c: unknown): unknown => (Array.isArray(c) && typeof c[0] === 'number' ? to(c as Position) : (c as unknown[]).map(walk))
  return { ...g, coordinates: walk(g.coordinates) } as GeoJsonGeometry
}
