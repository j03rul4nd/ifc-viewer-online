// ─── parking-lots ─────────────────────────────────────────────────────────────
// The surface car parks of a scene with their bays laid out (parking-bays), once
// per set of features: the road layer paints the lines, the furniture stands the
// islands, and the invented scenery parks its cars in the same bays.
//
// `estimated`: nobody mapped the bays. Only the outline, the aisles and now and
// then a count are data.

import type { LatLonPoint, OsmFeature } from './osm-features'
import { cosLatScale, latLonToNormalized, WEB_MERCATOR_WORLD_M } from './geo-math'
import { planBaySteps, within, type BayPlan, type Lane, type P2 } from './parking-bays'
import type { Steps } from './steps'

export interface ParkingLot { id: string; plan: BayPlan; areaM2: number }

/** Clear width of an aisle cars back out into, by how they drive in it, metres. */
const AISLE_HALF_M = { oneway: 2.4, both: 2.8 }
/** What a trunk and its pit take, metres. */
const TREE_HALF_M = 0.9
/** A lot larger than this is a field somebody parks on once a year, m². */
const MAX_LOT_M2 = 60_000

const kept = new WeakMap<ReadonlyArray<OsmFeature>, { at: string; lots: ParkingLot[] }>()

interface Box { x0: number; y0: number; x1: number; y1: number }
const boxOf = (r: ReadonlyArray<P2>): Box => r.reduce((b, p) => ({
  x0: Math.min(b.x0, p.x), y0: Math.min(b.y0, p.y), x1: Math.max(b.x1, p.x), y1: Math.max(b.y1, p.y),
}), { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity })
const meet = (a: Box, b: Box): boolean => a.x0 <= b.x1 && b.x0 <= a.x1 && a.y0 <= b.y1 && b.y0 <= a.y1

/** Metres from the anchor, the frame everything here is in. */
export function lotFrame(anchorLat: number, anchorLon: number): { toLocal(p: LatLonPoint): P2; origin: { nx: number; ny: number }; mToN: number } {
  const o = latLonToNormalized(anchorLat, anchorLon), mToN = 1 / (WEB_MERCATOR_WORLD_M * cosLatScale(anchorLat))
  return { origin: o, mToN, toLocal: (p) => { const n = latLonToNormalized(p.lat, p.lon); return { x: (n.nx - o.nx) / mToN, y: (n.ny - o.ny) / mToN } } }
}

export function* parkingLotSteps(features: ReadonlyArray<OsmFeature>, anchorLat: number, anchorLon: number): Steps<ParkingLot[]> {
  const at = `${anchorLat}:${anchorLon}`, hit = kept.get(features)
  if (hit?.at === at) return hit.lots
  const lots: ParkingLot[] = [], mine = features.filter((f) => f.style.parking && f.ring && f.ring.length >= 4)
  if (mine.length) {
    const { toLocal } = lotFrame(anchorLat, anchorLon)
    const rings = mine.map((f) => f.ring!.map(toLocal)), boxes = rings.map(boxOf)
    const near = (b: Box): number[] => boxes.flatMap((o, i) => (meet(o, b) ? [i] : []))
    const lanes = mine.map((): Lane[] => []), holes = rings.map((_, i) => (mine[i].holes ?? []).map((h) => h.map(toLocal)))
    let n = 0
    for (const f of features) {
      if (++n % 1500 === 0) yield
      const below = f.vertical?.structure === 'tunnel' || (f.vertical?.layer ?? 0) !== 0
      if (f.kind === 'road' && f.ring && f.widthM !== undefined && !below && !f.style.crossing) {
        const points = f.ring.map(toLocal)
        const aisle = f.style.highway === 'service'
        // The lines of a crossing or a kerb are not in the way of a parked car.
        for (const i of near(boxOf(points))) lanes[i].push({
          points, serves: aisle, oneway: !!f.style.oneway, street: !aisle && f.style.roadClass === 'vehicular',
          halfM: aisle ? Math.max(f.widthM / 2, f.style.oneway ? AISLE_HALF_M.oneway : AISLE_HALF_M.both) : f.widthM / 2 + (f.style.roadClass === 'vehicular' ? 0.4 : 0),
        })
      } else if (((f.kind === 'building' && !f.style.openCanopy && (f.height.minHeightM ?? 0) < 2) || f.kind === 'green' || f.kind === 'water') && f.ring) {
        const ring = f.ring.map(toLocal)
        for (const i of near(boxOf(ring))) if (ring.some((p) => within(p, rings[i])) && !rings[i].every((p) => within(p, ring))) holes[i].push(ring)
      } else if (f.kind === 'tree' && f.point) {
        const p = toLocal(f.point)
        for (const i of near({ x0: p.x, y0: p.y, x1: p.x, y1: p.y })) if (within(p, rings[i])) lanes[i].push({ points: [p, { x: p.x + 0.01, y: p.y }], halfM: TREE_HALF_M, serves: false, oneway: false })
      }
    }
    for (const [i, f] of mine.entries()) {
      yield
      const ring = rings[i], areaM2 = Math.abs(ring.reduce((s, p, k) => { const q = ring[(k + 1) % ring.length]; return s + p.x * q.y - q.x * p.y }, 0) / 2)
      if (areaM2 > MAX_LOT_M2 || areaM2 < 9) continue
      const plan = yield* planBaySteps({ ring, holes: holes[i], lanes: lanes[i], ...f.style.lot })
      if (plan.bays.length) lots.push({ id: f.id, plan, areaM2 })
    }
  }
  kept.set(features, { at, lots })
  return lots
}
