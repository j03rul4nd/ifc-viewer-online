// ─── infra-features ───────────────────────────────────────────────────────────
// The parser's end of infra-tags: one element of the reply as one feature of the
// `furniture` kind (it rides that switch: a kind of its own would be a new switch, token
// and word in ten languages), with what it is in `style.infra`.

import { infraOf } from './infra-tags'
import type { LatLonPoint, OsmFeature } from './osm-features'

interface El { type?: string; id?: number; lat?: number; lon?: number; tags?: Record<string, string>; geometry?: Array<{ lat: number; lon: number } | null>; members?: Array<{ role?: string; geometry?: Array<{ lat: number; lon: number } | null> }> }

const LABEL: Partial<Record<string, string>> = {
  support: 'Power line support', line: 'Power line', substation: 'Substation', turbine: 'Wind turbine', solar: 'Solar field', dam: 'Dam', mast: 'Mast',
  water_tower: 'Water tower', chimney: 'Chimney', tank: 'Storage tank', silo: 'Silo', pipeline: 'Pipeline', bund: 'Dyke',
}

/** The feature an element makes, or null. `alone`: nothing else reads the element after this. */
export function infraFeature(el: El): { feature: OsmFeature; alone: boolean } | null {
  const infra = infraOf(el.tags, el.type ?? '')
  if (!infra) return null
  const good = (g: El['geometry']): LatLonPoint[] => (g ?? []).filter((p): p is LatLonPoint => !!p && Number.isFinite(p.lat) && Number.isFinite(p.lon)).map((p) => ({ lat: p.lat, lon: p.lon }))
  let point: LatLonPoint | undefined, ring: LatLonPoint[] | undefined
  if (el.type === 'node') { if (!Number.isFinite(el.lat) || !Number.isFinite(el.lon)) return null; point = { lat: el.lat!, lon: el.lon! } }
  else {
    ring = el.type === 'way' ? good(el.geometry) : good(el.members?.find((m) => m.role === 'outer')?.geometry)
    if (ring.length < 2) return null
    const closed = ring.length > 3 && ring[0].lat === ring[ring.length - 1].lat && ring[0].lon === ring[ring.length - 1].lon
    if (/^(substation|solar|transformer)$/.test(infra.kind)) { if (!closed) return null; ring.pop() }
  }
  const tagged = infra.heightM !== undefined
  return {
    // The wall of a substation and its yard are one way, a lamp and its pole one node: they keep the plain id.
    feature: {
      id: `${el.type === 'node' ? 'n' : el.type === 'way' ? 'w' : 'r'}${el.id}${el.tags?.['barrier'] || el.tags?.['landuse'] || el.tags?.['highway'] ? '#infra' : ''}`,
      kind: 'furniture', ...(point ? { point } : { ring }), name: el.tags?.['name'], label: LABEL[infra.kind],
      height: { heightM: infra.heightM ?? 0, minHeightM: 0, estimated: !tagged },
      style: { roofShape: 'flat', roofHeightM: 0, infra },
    },
    alone: !(el.tags?.['barrier'] || el.tags?.['landuse'] || el.tags?.['highway']),
  }
}

/**
 * What of it the one query asks for. Lines and their supports first: 40 to 300 of them
 * where there are any, none in most of a city.
 */
export function infraWayParts(b: string): string {
  return `way["power"~"^(line|minor_line|substation|transformer|portal)$"](${b});relation["power"="substation"](${b});`
    + `way["power"~"^(generator|plant)$"]["generator:source"="solar"](${b});way["power"="plant"]["plant:source"="solar"](${b});`
    + `way["man_made"~"^(pipeline|dam)$"](${b});`
}

export function infraNodeParts(b: string): string {
  return `node["power"~"^(tower|pole|portal|transformer)$"](${b});node["power"="generator"]["generator:source"="wind"](${b});`
    + `node["man_made"~"^(mast|tower|communications_tower|chimney|water_tower|storage_tank|silo)$"](${b});`
}
