// ─── infra-features ───────────────────────────────────────────────────────────
// The parser's end of infra-tags: one element of the reply as one feature of the
// `furniture` kind (it rides that switch: a kind of its own would be a new switch, token
// and word in ten languages), with what it is in `style.infra`.

import { infraOf, type Infra } from './infra-tags'
import { rideHeightM, RIDE_LINES, type RideForm, type RideTags } from './ride-tags'
import { assembleMultipolygon, closableOuter } from './multipolygon'
import type { LatLonPoint, OsmFeature } from './osm-features'

interface El { type?: string; id?: number; lat?: number; lon?: number; tags?: Record<string, string>; geometry?: Array<{ lat: number; lon: number } | null>; members?: Array<{ role?: string; geometry?: Array<{ lat: number; lon: number } | null> }> }

const LABEL: Partial<Record<string, string>> = {
  support: 'Power line support', line: 'Power line', substation: 'Substation', turbine: 'Wind turbine', solar: 'Solar field', dam: 'Dam', mast: 'Mast',
  water_tower: 'Water tower', chimney: 'Chimney', tank: 'Storage tank', silo: 'Silo', pipeline: 'Pipeline', bund: 'Dyke', pool: 'Swimming pool',
}

const RIDE_LABEL: Record<RideForm, string> = {
  coaster: 'Roller coaster', monorail: 'Park train', flume: 'Log flume', sledge: 'Toboggan run', slide: 'Water slide', station: 'Ride station', slideTower: 'Slide tower',
  wheel: 'Big wheel', carousel: 'Carousel', drop: 'Drop tower', swing: 'Swing ride', ship: 'Swinging ship', bumper: 'Bumper cars', round: 'Fairground ride',
}

/**
 * The feature an element makes, or null. `alone`: nothing else reads the element after this.
 * `houses`: the buildings that are part of a ride (rideHouses), found by what runs through them.
 */
export function infraFeature(el: El, houses?: ReadonlyMap<number, RideTags>): { feature: OsmFeature; alone: boolean } | null {
  const house = el.type === 'way' ? houses?.get(el.id ?? -1) : undefined
  const infra: Infra | null = house ? { kind: 'ride', ride: house, heightM: rideHeightM(el.tags ?? {}) } : infraOf(el.tags, el.type ?? '')
  if (!infra) return null
  const good = (g: El['geometry']): LatLonPoint[] => (g ?? []).filter((p): p is LatLonPoint => !!p && Number.isFinite(p.lat) && Number.isFinite(p.lon)).map((p) => ({ lat: p.lat, lon: p.lon }))
  let point: LatLonPoint | undefined, ring: LatLonPoint[] | undefined, holes: LatLonPoint[][] | undefined
  if (el.type === 'node') { if (!Number.isFinite(el.lat) || !Number.isFinite(el.lon)) return null; point = { lat: el.lat!, lon: el.lon! } }
  else {
    if (el.type === 'way') ring = good(el.geometry)
    else {
      // Joined first: one member of a dam's outline is a piece of its edge, not its crest.
      const parts = assembleMultipolygon(el.members?.map((m) => ({ role: m.role, geometry: good(m.geometry) })))
      ring = parts.outer.sort((a, b) => b.length - a.length)[0] ?? []
      if (ring.length > 3 && closableOuter(ring)) ring[ring.length - 1] = { ...ring[0] }
      holes = parts.inner.filter((r) => r.length > 3)
    }
    if (ring.length < 2) return null
    const closed = ring.length > 3 && ring[0].lat === ring[ring.length - 1].lat && ring[0].lon === ring[ring.length - 1].lon
    // The outline of a station no track runs through is no track either.
    if (closed && !house && infra.ride?.stop) return null
    if (/^(substation|solar|transformer|pool)$/.test(infra.kind) || (infra.ride && !RIDE_LINES.has(infra.ride.form))) { if (!closed) return null; ring.pop() }
  }
  // An ornamental basin is water too: the tide, the flood and the map read it there.
  const basin = infra.pool?.use === 'basin', hall = infra.ride?.hall === true
  const tagged = infra.heightM !== undefined
  return {
    // The wall of a substation and its yard are one way, a lamp and its pole one node: they keep the plain id.
    feature: {
      id: `${el.type === 'node' ? 'n' : el.type === 'way' ? 'w' : 'r'}${el.id}${el.tags?.['barrier'] || el.tags?.['landuse'] || (el.tags?.['highway'] && !infra.ride) || basin || hall ? '#infra' : ''}`,
      kind: 'furniture', ...(point ? { point } : { ring, ...(infra.kind === 'pool' && holes?.length ? { holes } : {}) }), name: el.tags?.['name'], label: basin ? undefined : infra.ride ? RIDE_LABEL[infra.ride.form] : LABEL[infra.kind],
      height: { heightM: infra.heightM ?? 0, minHeightM: 0, estimated: !tagged },
      style: { roofShape: 'flat', roofHeightM: 0, infra },
    },
    alone: !basin && !hall && !(el.tags?.['barrier'] || el.tags?.['landuse'] || el.tags?.['highway']),
  }
}

/**
 * What of it the one query asks for. Lines and their supports first: 40 to 300 of them
 * where there are any, none in most of a city.
 */
export function infraWayParts(b: string): string {
  return `way["power"~"^(line|minor_line|substation|transformer|portal)$"](${b});relation["power"="substation"](${b});`
    + `way["power"~"^(generator|plant)$"]["generator:source"="solar"](${b});way["power"="plant"]["plant:source"="solar"](${b});`
    + `way["man_made"~"^(pipeline|dam)$"](${b});relation["waterway"="dam"](${b});`
}

/** Pools: in the group of the ground cover, which has room for them. */
export function poolParts(b: string): string {
  return `way["leisure"="swimming_pool"](${b});relation["leisure"="swimming_pool"](${b});`
}

export function infraNodeParts(b: string): string {
  return `node["power"~"^(tower|pole|portal|transformer)$"](${b});node["power"="generator"]["generator:source"="wind"](${b});`
    + `node["man_made"~"^(mast|tower|communications_tower|chimney|water_tower|storage_tank|silo)$"](${b});`
}
