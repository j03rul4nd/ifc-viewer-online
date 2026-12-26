// ─── map-object-export ────────────────────────────────────────────────────────
// The surroundings as GeoJSON, for the programs that come after this one.
//
// It writes the MAPPED geometry (WGS84, as it came), never the drawn one: a
// kerb this viewer worked out is not data. What is an estimate says so by name,
// and the credit and its licence travel inside the file.

import type { LatLonPoint, OsmFeature } from './osm-features'
import type { ProvenanceSource } from './provenance'
import { osmUrl, typeOf } from './map-object-info'

export interface ExportCentre { lat: number; lon: number }
type Position = [number, number]
interface Geometry { type: 'Point' | 'LineString' | 'Polygon'; coordinates: Position | Position[] | Position[][] }
export interface SurroundingsGeoJson {
  type: 'FeatureCollection'
  attribution: string
  licence: string
  properties: { centre: Position; radius_m: number; generator: string; retrieved?: string; note: string; sources: Array<{ name: string; attribution: string; licence: string }> }
  features: Array<{ type: 'Feature'; id: string; geometry: Geometry; properties: Record<string, string | number | boolean> }>
}

export const OSM_CREDIT = '© OpenStreetMap contributors'
const M_PER_DEG = 111_320

const pos = (p: LatLonPoint): Position => [Number(p.lon.toFixed(7)), Number(p.lat.toFixed(7))]
const closed = (r: ReadonlyArray<LatLonPoint>): Position[] => {
  const out = r.map(pos), a = out[0], b = out[out.length - 1]
  if (a[0] !== b[0] || a[1] !== b[1]) out.push([a[0], a[1]])
  return out
}

function geometryOf(f: OsmFeature): Geometry | null {
  if (f.point) return { type: 'Point', coordinates: pos(f.point) }
  // A watercourse was mapped as a line; the outline here is ours.
  if (f.waterCourse) return { type: 'LineString', coordinates: f.waterCourse.line.map(pos) }
  if (!f.ring || f.ring.length < 2) return null
  const line = f.kind === 'barrier' || ((f.kind === 'road' || f.kind === 'rail' || f.kind === 'bridge' || f.kind === 'pier') && f.widthM !== undefined)
  if (line) return { type: 'LineString', coordinates: f.ring.map(pos) }
  return f.ring.length < 3 ? null : { type: 'Polygon', coordinates: [closed(f.ring), ...(f.holes ?? []).map(closed)] }
}

/** Metres from a point to the nearest corner of a feature, or to it when inside its box. */
export function awayM(f: OsmFeature, c: ExportCentre): number {
  const k = Math.cos((c.lat * Math.PI) / 180) * M_PER_DEG
  const pts = f.point ? [f.point] : f.waterCourse?.line ?? f.ring ?? []
  let best = Infinity, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, px = 0, py = 0
  pts.forEach((p, i) => {
    const x = (p.lon - c.lon) * k, y = (p.lat - c.lat) * M_PER_DEG
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y)
    best = Math.min(best, Math.hypot(x, y))
    if (i) {
      const dx = x - px, dy = y - py, l2 = dx * dx + dy * dy
      const t = l2 > 0 ? Math.max(0, Math.min(1, -(px * dx + py * dy) / l2)) : 0
      best = Math.min(best, Math.hypot(px + dx * t, py + dy * t))
    }
    px = x; py = y
  })
  return !f.widthM && f.ring && x0 < 0 && x1 > 0 && y0 < 0 && y1 > 0 && !f.isSea ? 0 : best
}

/** Everything mapped within `radiusM` of a point. Things the viewer invented are left out. */
export function surroundingsGeoJson(
  features: ReadonlyArray<OsmFeature>, sources: readonly ProvenanceSource[], centre: ExportCentre, radiusM: number,
): SurroundingsGeoJson {
  const used = new Set<number>()
  const out: SurroundingsGeoJson['features'] = []
  const seen = new Set<string>()
  for (const f of features) {
    const src = f.prov ? sources[f.prov.s] : undefined
    // Ours, not anybody's: seeded trees, patches of water that join a network, the assembled sea.
    if (src?.id === 'seeded' || src?.attribution === '' || f.waterJoin || f.isSea || seen.has(f.id) || !(awayM(f, centre) <= radiusM)) continue
    const geometry = geometryOf(f)
    if (!geometry) continue
    seen.add(f.id)
    if (f.prov) used.add(f.prov.s)
    const p: Record<string, string | number | boolean> = { kind: f.kind, type: typeOf(f), source: src?.label ?? 'OpenStreetMap' }
    const url = osmUrl(f.id)
    if (url && (!src || /^osm/.test(src.id))) p.osm = url
    if (f.name) p.name = f.name
    if (f.kind === 'building' && Number.isFinite(f.height.heightM)) {
      p[f.height.basis === 'height' ? 'height_m' : 'height_estimated_m'] = Number(f.height.heightM.toFixed(2))
      if (f.height.minHeightM) p.min_height_m = f.height.minHeightM
      if (f.style.levels) p.levels = f.style.levels
    }
    if (geometry.type === 'LineString' && f.widthM && f.kind !== 'barrier') p[f.style.widthFrom ? 'width_m' : 'width_typical_m'] = Number(f.widthM.toFixed(2))
    if (f.style.lanes) p.lanes = f.style.lanes
    if (f.style.highway) p.highway = f.style.highway + (f.style.link ? '_link' : '')
    if (f.style.surface) p.surface = f.style.surface
    if (f.style.maxHeightM) p.maxheight_m = f.style.maxHeightM
    if (f.vertical && f.vertical.structure !== 'ground') p.structure = f.vertical.structure
    if (f.vertical?.layer) p.layer = f.vertical.layer
    if (f.style.barrierHeightM) p.height_m = f.style.barrierHeightM
    out.push({ type: 'Feature', id: f.id, geometry, properties: p })
  }
  const listed = [...used].map((i) => sources[i]).filter(Boolean).map((s) => ({ name: s.label, attribution: s.attribution, licence: s.licence }))
  const credits = [...new Set([OSM_CREDIT, ...listed.map((s) => s.attribution).filter((a) => a && !/openstreetmap/i.test(a))])]
  return {
    type: 'FeatureCollection', attribution: credits.join(' · '), licence: 'ODbL 1.0 — https://opendatacommons.org/licenses/odbl/1-0/',
    properties: {
      centre: pos(centre), radius_m: Math.round(radiusM), generator: 'IFC Viewer Online',
      ...(sources[0]?.retrievedAt ? { retrieved: sources[0].retrievedAt.slice(0, 10) } : {}),
      note: 'Mapped geometry in WGS84. Fields ending in _estimated_m or _typical_m are not data: the viewer worked them out.',
      sources: listed.length ? listed : [{ name: 'OpenStreetMap', attribution: OSM_CREDIT, licence: 'ODbL 1.0' }],
    },
    features: out,
  }
}
