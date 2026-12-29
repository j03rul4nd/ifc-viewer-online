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
import { castleGrounds, within } from './japanese-castle'
import { isOldTown } from './japanese-town'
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

const TIMBER_BRIDGES = new Set(['Q11561923'])
const offLine = (p: LatLonPoint, a: LatLonPoint, b: LatLonPoint, k: number): number => { const x = (p.lon - a.lon) * k, y = p.lat - a.lat, dx = (b.lon - a.lon) * k, dy = b.lat - a.lat, t = Math.max(0, Math.min(1, (x * dx + y * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - dx * t, y - dy * t) * 111_320 }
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
  // Bridges with a balustrade of wood: the one over the Oi at Arashiyama is known for it (its number in
  // Wikidata), the footbridges of the old cities have one as a rule.
  if (japan && isOldTown(o.lat, o.lon)) {
    const decks: LatLonPoint[] = [], up = features.filter((f) => f.kind === 'road' && f.ring && f.ring.length > 1 && f.vertical?.structure === 'bridge')
    for (const f of up) { const t = tags.get(f.id.replace(/~\d+$/, '')); if (t && (TIMBER_BRIDGES.has(t['bridge:wikidata'] ?? '') || /渡月/.test(t['bridge:name'] ?? '') || t['material'] === 'wood' || (/^(footway|path|pedestrian)$/.test(t['highway'] ?? '') && t['footway'] !== 'sidewalk' && lengthM(f.ring!) < 160 && !/^(metal|asphalt|concrete|paved|paving_stones|sett|stone)/.test(t['surface'] ?? '')))) { f.style = { ...f.style, timberRail: true, bridge: { ...f.style.bridge, timber: true } }; if (t['highway'] !== 'footway') decks.push(...f.ring!) } }
    for (const f of up) if (!f.style.timberRail && f.style.roadClass === 'pedestrian' && decks.length > 1 && f.ring!.every((p) => decks.some((a, i) => i > 0 && offLine(p, decks[i - 1], a, k) < 11))) f.style = { ...f.style, timberRail: true, bridge: { ...f.style.bridge, timber: true } }
  }
  // A wall that holds the bank of an old city is of stone.
  if (japan && isOldTown(o.lat, o.lon)) for (const f of features) if (f.style.barrier === 'retaining_wall' && !f.style.wallType) f.style = { ...f.style, wallType: 'stone' }
  // The walls of a temple, of a court or a castle, and of the old houses near them. A wall whose stuff
  // is mapped stays what it is; the others are the usual one of such a place.
  if (japan) {
    const forts = castleGrounds(elements)
    const holy: Array<{ p: LatLonPoint; r: number; lined: boolean }> = [], town = isOldTown(o.lat, o.lon)
    for (const f of features) if (f.kind === 'building' && f.ring && f.style.sacred && !/^(torii|lantern|hokora)$/.test(f.style.sacred.form)) { const big = lengthM([...f.ring, f.ring[0]]); if (big > 26) holy.push({ p: f.ring[0], r: 34 + big * 0.35, lined: big > 110 }) }
    for (const f of features) {
      if (f.style.barrier !== 'wall' || f.style.wallType || !f.ring || f.ring.length < 2 || lengthM(f.ring) < 5) continue
      const mid = f.ring[f.ring.length >> 1], by = holy.filter((h) => near(h.p, mid) < h.r)
      if (by.length) f.style = { ...f.style, roofedWall: by.some((h) => h.lined) && hashId(f.id) % 3 ? 'lined' : 'plaster' }
      else if (features.length && forts.some((r) => within(mid, r))) f.style = { ...f.style, roofedWall: 'plaster' }
      else if (town) f.style = { ...f.style, roofedWall: hashId(f.id) % 5 < 2 ? 'boards' : 'plaster' }
    }
  }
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

/**
 * The rows of gateways climb through the shrine's wood, and that wood is hardly ever mapped: the
 * grounds are, as one religious area. Trees on both sides, off every path and house. TYPICAL.
 */
export function gatewayGrove(features: ReadonlyArray<OsmFeature>, style: OsmFeature['style']): OsmFeature[] {
  const rows = features.filter((f) => f.style.laneRoof?.kind === 'gateways' && f.ring)
  if (!rows.length) return []
  const o = rows[0].ring![0], kx = Math.cos((o.lat * Math.PI) / 180) * 111_320, m = (p: LatLonPoint): { x: number; y: number } => ({ x: (p.lon - o.lon) * kx, y: (p.lat - o.lat) * 111_132 })
  const near = (r: ReadonlyArray<{ x: number; y: number }>): boolean => r.some((p) => Math.hypot(p.x, p.y) < 400)
  const ways = features.filter((f) => f.kind === 'road' && f.ring && f.widthM !== undefined).map((f) => ({ r: f.ring!.map(m), half: f.widthM! / 2 })).filter((w) => near(w.r))
  const solid = features.filter((f) => (f.kind === 'building' || f.kind === 'water' || (f.kind === 'road' && f.widthM === undefined)) && f.ring && f.ring.length > 3).map((f) => f.ring!.map(m)).filter(near)
  const off = (p: { x: number; y: number }, r: ReadonlyArray<{ x: number; y: number }>): number => {
    let best = Infinity
    for (let i = 1; i < r.length; i++) {
      const a = r[i - 1], dx = r[i].x - a.x, dy = r[i].y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
      best = Math.min(best, Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t))
    }
    return best
  }
  const inside = (p: { x: number; y: number }, r: ReadonlyArray<{ x: number; y: number }>): boolean => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i].y > p.y) !== (r[j].y > p.y) && p.x < ((r[j].x - r[i].x) * (p.y - r[i].y)) / (r[j].y - r[i].y) + r[i].x) c = !c; return c }
  const grown = features.filter((f) => f.kind === 'tree' && f.point).map((f) => m(f.point!)).filter((p) => Math.hypot(p.x, p.y) < 400), out: OsmFeature[] = []
  for (const f of rows) {
    const r = f.ring!.map(m)
    for (let i = 1; i < r.length; i++) {
      const a = r[i - 1], l = Math.hypot(r[i].x - a.x, r[i].y - a.y), ux = (r[i].x - a.x) / (l || 1), uy = (r[i].y - a.y) / (l || 1)
      for (let s = 2; s < l; s += 5) for (const lane of [-22, -15.5, -9.5, -5, 5, 9.5, 15.5, 22]) {
        const k = (hashId(`${f.id}#${i}:${s}:${lane}`) % 997) / 997, q = (k * 37) % 1, u = s + (k - 0.5) * 4, v = lane + (q - 0.5) * 3, p = { x: a.x + ux * u - uy * v, y: a.y + uy * u + ux * v }
        if (out.length >= 420 || (Math.abs(lane) > 6 && q < 0.18)) continue
        if (ways.some((w) => off(p, w.r) < w.half + 1.5) || solid.some((h) => inside(p, h) || off(p, [...h, h[0]]) < 3) || grown.some((g) => Math.hypot(g.x - p.x, g.y - p.y) < 3.6)) continue
        grown.push(p)
        // Cedars and evergreen oaks, about one to one: both tall, their crowns meet over the path.
        const tall = q > 0.5
        out.push({ id: `${f.id}#est-grove-${i}-${s}-${lane}`, kind: 'tree', point: { lat: o.lat + p.y / 111_132, lon: o.lon + p.x / kx }, height: { heightM: tall ? 15 + 7 * k : 10 + 5 * k, minHeightM: 0, estimated: true }, style: { ...style, ...(tall ? { treeShape: 'needleleaf' as const } : {}), crownRadiusM: tall ? 2.3 + k : 3.2 + 1.4 * k } })
      }
    }
  }
  return out
}
