// ─── retail-park ──────────────────────────────────────────────────────────────
// THE SMALL BUILDINGS OF A SHOPPING CENTRE, AND THE SHEDS BESIDE IT.
//
// A mapper draws every piece of an open-air centre as `building=yes`. The large
// ones are halls by their size (building-kinds). A kiosk of 60 m² or a café of 300
// got the guess of the quarter: six floors of flats with balconies between two
// halls of shops. What stands on the plot of a centre is a pavilion of it, one tall
// floor or two, and as high as its size asks. The same for a shop building nobody
// gave a height: a shed with a shop window, not a street's front.
//
// PURE. Only what the map leaves open is filled in: a height, a floor count, a name
// or a use that is mapped stays, and what is set here says it is a guess.

import { areas, insideRing, isMallTag, type RawElement } from './building-kinds'
import { variate } from './feature-variation'
import type { LatLonPoint, OsmFeature } from './osm-features'

export type Pavilion = 'kiosk' | 'pavilion' | 'shed'
/** Below this a stall, above it a building one walks into; above the second, a hall with an entrance of its own. */
const KIOSK_M2 = 45, SHED_M2 = 600
/** Shops under one roof on this much ground, and no higher than this, are a centre or a market. */
const CENTRE_M2 = 2500, LOW_M = 21

const areaOf = (ring: ReadonlyArray<LatLonPoint>): number => {
  const o = ring[0], kx = 111_320 * Math.cos((o.lat * Math.PI) / 180), ky = 111_132
  return Math.abs(ring.reduce((s, a, i) => { const b = ring[(i + 1) % ring.length]; return s + ((a.lon - o.lon) * (b.lat - o.lat) - (b.lon - o.lon) * (a.lat - o.lat)) * kx * ky }, 0)) / 2
}
/** Somebody said what it is, and it is no shop. */
const SPOKEN = ['amenity', 'tourism', 'leisure', 'office', 'healthcare', 'man_made', 'historic', 'railway', 'indoor'] as const

/** Storey for storey what such a building is: eaves in metres, steady for each id. */
export function pavilionHeight(kind: Pavilion, id: string): number {
  const v = variate(id, 611)
  return kind === 'kiosk' ? 3.1 + v * 0.7 : kind === 'pavilion' ? (v < 0.3 ? 8.2 + v * 3 : 4.6 + v * 1.7) : 6.4 + v * 2.4
}

export function markRetailPark(features: ReadonlyArray<OsmFeature>, elements: ReadonlyArray<unknown>): void {
  const plots = [...areas(elements, (t) => !t['building'] && (isMallTag(t) || t['landuse'] === 'retail'))]
  const tags = new Map<string, Record<string, string>>()
  for (const raw of elements) { const e = raw as RawElement; if (e?.tags?.['building'] && e.type !== 'node') tags.set(`${e.type === 'relation' ? 'r' : 'w'}${e.id}`, e.tags) }
  for (const f of features) {
    // A shop building of a quarter of a hectare is a centre whether or not somebody tagged it so.
    if (f.kind === 'building' && f.ring && f.style.use === 'retail' && !f.isBuildingPart && !f.style.mall && !f.style.decks && !f.style.openCanopy && !f.style.monument && f.height.heightM - f.height.minHeightM < LOW_M && areaOf(f.ring) > CENTRE_M2) f.style.mall = true
    if (f.kind !== 'building' || !f.ring || f.ring.length < 3 || f.height.basis !== 'guess' || (f.height.minHeightM ?? 0) > 0.5) continue
    const s = f.style, t = tags.get(f.id.replace(/~\d+$/, '').replace(/^(r\d+)-\d+$/, '$1'))
    if (!t || s.mall || s.decks || s.openCanopy || s.monument || s.stationHall || f.isBuildingPart || SPOKEN.some((k) => t[k])) continue
    const c = { lat: f.ring.reduce((a, p) => a + p.lat, 0) / f.ring.length, lon: f.ring.reduce((a, p) => a + p.lon, 0) / f.ring.length }
    const own = t['building'] === 'retail' || t['building'] === 'kiosk' || t['building'] === 'supermarket'
    // One with a name of its own on the plot is a hotel or an office as often as a shop.
    if (!own && !(/^(yes|commercial)$/.test(t['building']) && !t['name'] && plots.some((p) => insideRing(c, p.ring)))) continue
    const m2 = areaOf(f.ring), kind: Pavilion = t['building'] === 'kiosk' || m2 < KIOSK_M2 ? 'kiosk' : m2 < SHED_M2 ? 'pavilion' : 'shed'
    // In a street of an old town a shop is the ground floor of a house: only what stands on a plot of its own.
    if (own && kind === 'pavilion' && !plots.some((p) => insideRing(c, p.ring))) continue
    f.height = { ...f.height, heightM: pavilionHeight(kind, f.id), basis: 'levels', estimated: true, source: 'rule' }
    s.use = 'retail'
    if (kind !== 'kiosk') s.mall = true
    if (!s.roofTagged) { s.roofShape = 'flat'; s.roofHeightM = 0; s.roofTagged = true; s.roofMaterial ??= variate(f.id, 612) < 0.5 ? 'metal' : 'gravel' }
  }
}
