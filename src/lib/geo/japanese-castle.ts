// ─── japanese-castle ──────────────────────────────────────────────────────────
// THE CASTLES OF JAPAN: which of the buildings inside the grounds is a corner tower, a gate, a
// granary or a hall of the palace. The map gives the outline of the grounds, a name in Japanese
// and hardly ever a height; what kind it is comes from the name or the tags, how it looks is
// TYPICAL (japanese-halls).
//
// PURE: features and raw elements in, styles set.

import { hashId } from './feature-variation'
import { sacredBox } from './japanese-halls'
import { inJapan } from './japanese-precincts'
import type { LatLonPoint, OsmFeature } from './osm-features'

type Tags = Record<string, string>
interface Raw { type: string; id: number; tags?: Tags; geometry?: ReadonlyArray<LatLonPoint | null>; members?: ReadonlyArray<{ role?: string; geometry?: ReadonlyArray<LatLonPoint | null> }> }

export const within = (p: LatLonPoint, r: ReadonlyArray<LatLonPoint>): boolean => { let hit = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i].lat > p.lat !== r[j].lat > p.lat && p.lon < ((r[j].lon - r[i].lon) * (p.lat - r[i].lat)) / (r[j].lat - r[i].lat) + r[i].lon) hit = !hit; return hit }

/** The outlines of castles, as the map has them. */
export function castleGrounds(elements: ReadonlyArray<unknown>): LatLonPoint[][] {
  const out: LatLonPoint[][] = []
  for (const raw of elements) {
    const e = raw as Raw, t = e?.tags
    if (!t || e.type === 'node' || t['historic'] !== 'castle' || t['building']) continue
    const r = (e.geometry ?? e.members?.find((m) => m.role === 'outer')?.geometry ?? []).filter((p): p is LatLonPoint => !!p)
    if (r.length > 3 && inJapan(r[0].lat, r[0].lon)) out.push(r)
  }
  return out
}

/** Things of today inside the walls: they look like what they are. */
const TODAY = /便所|トイレ|案内|事務|売店|収蔵|展示|駐|restroom|office|exhibition|information|toilet/i

export function markCastle(features: ReadonlyArray<OsmFeature>, elements: ReadonlyArray<unknown>): void {
  const forts = castleGrounds(elements)
  if (!forts.length) return
  const tags = new Map<string, Tags>()
  for (const raw of elements) { const e = raw as Raw; if (e?.tags && e.type !== 'node' && e.tags['building']) tags.set(`${e.type === 'relation' ? 'r' : 'w'}${e.id}`, e.tags) }
  for (const f of features) {
    if (f.kind !== 'building' || !f.ring || f.isBuildingPart || f.style.sacred) continue
    const t = tags.get(f.id.replace(/~\d+$/, '').replace(/^(r\d+)-\d+$/, '$1')), b = t?.['building'] ?? ''
    if (!t || !forts.some((r) => within(f.ring![0], r))) continue
    const name = `${t['name'] ?? ''} ${t['name:en'] ?? ''}`
    if (TODAY.test(name) || /^(retail|office|toilets|school|kiosk|service|roof)$/.test(b) || t['shop'] || t['amenity'] === 'toilets') continue
    const k = Math.cos((f.ring[0].lat * Math.PI) / 180) * 111_320, box = sacredBox(f.ring.map((p) => ({ x: (p.lon - f.ring![0].lon) * k, y: (p.lat - f.ring![0].lat) * 111_132 })), { x: 0, y: -1 })
    const levels = Number.parseFloat(t['building:levels'] ?? ''), said = Number.parseFloat(t['height'] ?? '')
    const form = /門|\bmon\b|gate/i.test(name) || b === 'gatehouse' ? (/櫓門|大手/.test(name) || levels >= 2 ? 'towergate' : 'gate')
      : /櫓|天守|yagura|keep/i.test(name) || t['tower:type'] === 'defensive' ? 'yagura' : /蔵|倉|granary/i.test(name) || b === 'warehouse' ? 'kura' : 'hall'
    if (form !== 'yagura' && form !== 'towergate' && form !== 'gate' && box.w * box.d < 12) continue
    // A concrete keep of the last century is mapped with its parts and its height: that stays.
    if (form === 'yagura' && f.style.roofShape !== 'flat' && Number.isFinite(said) && said > 25) continue
    const { monument: _m, rampart: _r, store: _s, street: _t, housing: _h, ...style } = f.style
    f.style = { ...style, use: 'temple', sacred: { form, faith: 'buddhist', paint: 'timber', cover: 'tile', frontDeg: ((Math.atan2(box.front.x, box.front.y) * 180) / Math.PI + 360) % 360, seed: hashId(f.id) % 9973, estimated: true, ...(form === 'yagura' ? { storeys: /天守/.test(name) ? Math.max(3, levels || 5) : levels || 2 } : {}) } }
    f.height = Number.isFinite(said) ? f.height : { ...f.height, heightM: form === 'yagura' ? 11 : form === 'towergate' ? 10 : 7, estimated: true }
  }
}
