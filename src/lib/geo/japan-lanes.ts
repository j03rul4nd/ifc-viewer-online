// ─── japan-lanes ──────────────────────────────────────────────────────────────
// THE LANES OF A JAPANESE CITY that are more than their paving: a shopping street under a
// roof of its own (shotengai), a pavement under the canopy of its shops, a path under rows
// of gateways, an alley that passes under the houses, a bamboo wood and its fence.
//
// What says so is the map: `covered` on a street, `tunnel=yes` on a path beside a shrine,
// `layer=-1` on an alley a few steps long, the species of a wood. The roof's shape, the
// spacing of gateways and stems are TYPICAL and the layer says it.
//
// PURE: features and raw elements in, styles set.

import { hashId } from './feature-variation'
import { inJapan } from './japanese-precincts'
import type { LatLonPoint, OsmFeature } from './osm-features'

type Tags = Record<string, string>
interface Raw { type: string; id: number; tags?: Tags; lat?: number; lon?: number; geometry?: ReadonlyArray<LatLonPoint | null> }

export interface LaneRoof {
  /** A vault over the whole street, a canopy along a pavement, or gateways one behind another. */
  kind: 'arcade' | 'canopy' | 'gateways'
  seed: number
  /** The carriageway a canopy's posts stand beside: left (1) or right (-1) of the line. */
  kerb?: 1 | -1
}

const lengthM = (r: ReadonlyArray<LatLonPoint>): number => { const k = Math.cos((r[0].lat * Math.PI) / 180); let s = 0; for (let i = 1; i < r.length; i++) s += Math.hypot((r[i].lon - r[i - 1].lon) * k, r[i].lat - r[i - 1].lat) * 111_320; return s }
const isBamboo = (t: Tags): boolean => /bamb[uo]|phyllostachys|竹林/i.test([t['species'], t['genus'], t['taxon'], t['taxon:en'], t['trees'], t['wood'], t['produce'], t['name']].filter(Boolean).join(' '))

export function markJapanLanes(features: ReadonlyArray<OsmFeature>, elements: ReadonlyArray<unknown>): void {
  const first = features.find((f) => f.ring?.length || f.point), o = first?.ring?.[0] ?? first?.point
  if (!o) return
  const tags = new Map<string, Tags>(), shinto: LatLonPoint[] = []
  const japan = inJapan(o.lat, o.lon)
  for (const raw of elements) {
    const e = raw as Raw, t = e?.tags
    if (!t) continue
    if (e.type !== 'node') tags.set(`${e.type === 'relation' ? 'r' : 'w'}${e.id}`, t)
    if (japan && (t['religion'] === 'shinto' || t['man_made'] === 'ceremonial_gate' || t['man_made'] === 'torii')) { const p = Number.isFinite(e.lat) ? { lat: e.lat!, lon: e.lon! } : e.geometry?.find((q): q is LatLonPoint => !!q); if (p) shinto.push(p) }
  }
  const k = Math.cos((o.lat * Math.PI) / 180), near = (a: LatLonPoint, b: LatLonPoint): number => Math.hypot((a.lon - b.lon) * k, a.lat - b.lat) * 111_320
  const roads = features.filter((f) => f.kind === 'road' && f.style.roadClass === 'vehicular' && f.ring && f.ring.length > 1)
  for (const f of features) {
    const t = tags.get(f.id.replace(/~\d+$/, '').replace(/^(r\d+)-\d+$/, '$1'))
    if (!t) continue
    if (f.kind === 'green' && isBamboo(t)) { f.style = { ...f.style, bamboo: true }; continue }
    if (!japan || f.kind !== 'road' || !f.ring || f.ring.length < 2 || f.widthM === undefined || t['indoor'] === 'yes' || t['footway'] === 'crossing') continue
    const hw = t['highway'] ?? '', walked = /^(path|footway|pedestrian|steps)$/.test(hw), long = lengthM(f.ring), layer = Number.parseFloat(t['layer'] ?? '0') || 0
    const mid = f.ring[f.ring.length >> 1]
    // A path in a "tunnel" of gateways, not of earth: beside a shrine, at the level of the ground.
    if (walked && layer === 0 && ((t['tunnel'] === 'yes' && shinto.some((p) => near(p, mid) < 160)) || /鳥居/.test(t['name'] ?? ''))) {
      f.vertical = undefined
      f.style = { ...f.style, laneRoof: { kind: 'gateways', seed: hashId(f.id) } }
      continue
    }
    // An alley under the upper floors of the houses is mapped a level down; nobody goes down to it.
    if (walked && hw !== 'steps' && layer < 0 && !t['tunnel'] && long < 70 && !/^-/.test(t['level'] ?? '')) { f.vertical = undefined; continue }
    if (!/^(yes|arcade)$/.test(t['covered'] ?? '') || t['tunnel'] || t['bridge'] || layer < 0 || long < 14) continue
    if (t['footway'] === 'sidewalk') {
      // Its posts stand along the street: the side the nearest carriageway is on.
      const a = f.ring[Math.max(0, (f.ring.length >> 1) - 1)], b = f.ring[Math.max(1, f.ring.length >> 1)], dx = (b.lon - a.lon) * k, dy = b.lat - a.lat
      let best = Infinity, kerb: 1 | -1 = 1
      for (const r of roads) for (const p of r.ring!) { const d = near(p, a); if (d < best && d < 60) { best = d; kerb = (p.lat - a.lat) * dx - (p.lon - a.lon) * k * dy > 0 ? 1 : -1 } }
      f.style = { ...f.style, laneRoof: { kind: 'canopy', seed: hashId(f.id), kerb } }
    } else if (/^(pedestrian|residential|living_street|unclassified|service)$/.test(hw) || (hw === 'footway' && (t['abutters'] === 'retail' || /通|街|商店/.test(t['name'] ?? '')))) {
      f.style = { ...f.style, laneRoof: { kind: 'arcade', seed: hashId(t['name'] ?? f.id) } }
    }
  }
}
