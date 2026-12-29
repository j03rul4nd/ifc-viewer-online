// ─── host-building ────────────────────────────────────────────────────────────
// A FILE THAT IS ONE FLAT OF A BUILDING THAT STANDS.
//
// Everything else a model can be takes the mapped building's place. A flat does
// not: its building is the reason to look at it on a map. So the building stays
// and is opened where the flat is. What lies under the flat's floor is drawn as
// ever; of its own storey, all but the plan of the flat; and what is over it goes
// or stays as the reader asks, because it hides what they came to see.
//
// The flat is also evidence. A block mapped at three storeys with a file of its
// fourth is taller than the map says, and it is drawn up to the flat's floor.
//
// PURE: outlines in metres and heights in, features out.

import { outlineRemainder } from './building-parts'
import { openHall, planBox } from './host-section'
import type { ModelParts } from './model-ground'
import type { LatLonPoint, OsmFeature } from './osm-features'

interface P { x: number; y: number }

/**
 * What of the building over the flat is drawn: nothing, all of it, or nothing and
 * the flat itself cut too, to look into its rooms.
 */
export type HostView = 'open' | 'whole' | 'inside'
/** A plan is cut here, over the floor: through doors and windows, over tables. */
export const INSIDE_CUT_M = 1.5

/** How one piece of an opened building is drawn (building-mesh). */
export interface HostCut {
  /** `rest` is a hall as it was, but for the well over its shop (host-section). */
  piece: 'under' | 'beside' | 'over' | 'rest'
  /** Ground of the whole building, elevation in metres: a piece has other corners, and another ground. */
  groundM: number
  /** Foot and head of the flat's storey over that ground. */
  footM: number
  headM: number
  /** Outlines of what was cut out: a wall along one is a section through the building, not a front. */
  openings?: LatLonPoint[][]
  /** Edges of its top where a walk ends in the air. */
  rails?: Array<[LatLonPoint, LatLonPoint]>
}

/** What is asked of a building to open it. */
export type Openable = Pick<OsmFeature, 'id' | 'height' | 'style'> & { name?: string; ring: LatLonPoint[]; holes?: LatLonPoint[][]; host?: HostCut
  /** Plots cut out of it, for a house that a model shows (model-in-block): party walls stand along them. */
  plots?: LatLonPoint[][] }

/** One flat as the map sees it. */
export interface FlatOnMap {
  modelId: string
  /** Outlines of what it covers, metres in the plane of the map. */
  plan: ReadonlyArray<ReadonlyArray<P>>
  /** Which way its shop window looks, where it has one. */
  front?: P | null
  /** The shared part of a centre: it stands in a hall that stays, and never opens a house. */
  gallery?: boolean
}

export interface FlatHost {
  modelId: string
  /** The mapped building, by the piece that holds most of it. */
  id: string
  name?: string
  /** As the map has it, before it was opened. */
  heightM: number
  estimated: boolean
  basis?: 'height' | 'levels' | 'guess'
  footM: number
  headM: number
  /** It stands in another file of the same building, a shop in its gallery: that one opened it. */
  within?: string
}

/** Under this much of a flat a mapped building only touches it: the wall two houses share. */
const TOUCH_SHARE = 0.18
/** With less than this of the flat inside mapped buildings it is a house of its own. */
const HELD_SHARE = 0.55
/** A storey is not lower than this, nor a flat of two higher. */
const STOREY_M = [2, 9] as const
/** A hall is this large at the least, and this many times what stands in it. */
const HALL_M2 = 900, HALL_TIMES = 1.8
/** A shop this much inside the plan of a gallery stands in it. */
const NESTED_SHARE = 0.8
/** The cut stops short of the flat, or the two walls would lie in one plane. */
const CLEAR_M = 0.03
/** Between the floor people walk on and the building under it. */
export const UNDER_FLOOR_M = 0.03

const areaOf = (r: ReadonlyArray<P>): number => {
  let a = 0
  for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += (p.x - r[0].x) * (q.y - r[0].y) - (q.x - r[0].x) * (p.y - r[0].y) }
  return Math.abs(a) / 2
}

/**
 * World height of the floor of a flat: where the most of it can be walked on,
 * near its foot. Its lowest point is no answer: that is a bracket of a balcony.
 */
export function floorOf(model: ModelParts): number | null {
  let low = Infinity
  for (const p of model.parts) for (let i = 1; i < p.tris.length; i += 3) if (p.tris[i] < low) low = p.tris[i]
  if (!Number.isFinite(low)) return null
  const BIN = 0.04, bins = new Float64Array(Math.ceil(1.6 / BIN))
  for (const { tris: t } of model.parts) for (let i = 0; i + 8 < t.length; i += 9) {
    if (t[i + 1] > low + 1.6 || Math.abs(t[i + 1] - t[i + 4]) > 0.01 || Math.abs(t[i + 1] - t[i + 7]) > 0.01) continue
    const k = Math.floor((t[i + 1] - low) / BIN)
    if (k < bins.length) bins[k] += Math.abs((t[i + 3] - t[i]) * (t[i + 8] - t[i + 2]) - (t[i + 6] - t[i]) * (t[i + 5] - t[i + 2])) / 2
  }
  const most = Math.max(...bins)
  if (most < 4) return low
  // Both faces of a slab and its finish are as large: the highest of them is walked on.
  let k = bins.length - 1
  while (bins[k] < most * 0.6) k--
  return low + (k + 1) * BIN
}

/** A shopping centre, a market, a large store: opened over the shop alone, never storey by storey. */
export const isHall = (f: Pick<OsmFeature, 'style'>, areaM2: number, guestM2: number): boolean =>
  (f.style.mall === true || f.style.use === 'retail' || f.style.store !== undefined) && areaM2 > HALL_M2 && areaM2 > guestM2 * HALL_TIMES

/**
 * Open every building a flat stands in.
 *
 * `frameOf` gives a building's plan in the same metres as the flat, the ground it
 * stands on (elevation) and the flat's floor and top over that ground.
 */
export function openHosts<T extends Openable>(
  features: ReadonlyArray<T>, flats: ReadonlyArray<FlatOnMap>, view: HostView,
  frameOf: (f: T, flat: FlatOnMap) => { ring: P[]; holes: P[][]; groundM: number; floorM: number; topM: number },
  toLatLon: (p: P) => LatLonPoint,
): { features: T[]; hosts: FlatHost[] } {
  if (flats.length === 0) return { features: features as T[], hosts: [] }
  let out = features as T[]
  const hosts: FlatHost[] = [], galleries: Array<{ box: P[]; host: FlatHost }> = []
  const sizeOf = (f: FlatOnMap): number => f.plan.reduce((a, r) => a + (r.length >= 3 ? areaOf(r) : 0), 0)
  // The largest first: the gallery before its shops.
  for (const flat of [...flats].sort((a, b) => sizeOf(b) - sizeOf(a))) {
    const plan = flat.plan.filter((r) => r.length >= 3), size = plan.reduce((a, r) => a + areaOf(r), 0)
    if (size < 4) continue
    const round = galleries.find((g) => size - outlineRemainder(plan[0], [], [g.box]).reduce((a, r) => a + areaOf(r.ring), 0) > size * NESTED_SHARE)
    if (round) { hosts.push({ ...round.host, modelId: flat.modelId, within: round.host.modelId }); continue }
    const box = [Infinity, Infinity, -Infinity, -Infinity]
    for (const r of plan) for (const p of r) { box[0] = Math.min(box[0], p.x); box[1] = Math.min(box[1], p.y); box[2] = Math.max(box[2], p.x); box[3] = Math.max(box[3], p.y) }
    const held = new Map<T, { share: number; hall: boolean; f: ReturnType<typeof frameOf> }>()
    for (const f of out) {
      if (f.ring.length < 3) continue
      const fr = frameOf(f, flat)
      if (!fr.ring.some((p) => p.x >= box[0] - 60) || fr.ring.every((p) => p.x < box[0]) || fr.ring.every((p) => p.x > box[2]) || fr.ring.every((p) => p.y < box[1]) || fr.ring.every((p) => p.y > box[3])) continue
      const whole = areaOf(fr.ring) - fr.holes.reduce((a, h) => a + areaOf(h), 0)
      const left = outlineRemainder(fr.ring, fr.holes, plan).reduce((a, r) => a + areaOf(r.ring) - r.holes.reduce((b, h) => b + areaOf(h), 0), 0)
      const share = (whole - left) / size
      const hall = f.host?.piece === 'rest' || (!f.host && isHall(f, whole, size))
      if (share > TOUCH_SHARE && (hall || !flat.gallery)) held.set(f, { share, hall, f: fr })
    }
    if ([...held.values()].reduce((a, h) => a + h.share, 0) < HELD_SHARE) continue
    const next: T[] = []
    let main: { share: number; host: FlatHost } | null = null
    for (const f of out) {
      const h = held.get(f)
      if (!h) { next.push(f); continue }
      const { ring, holes, groundM, floorM, topM } = h.f, height = f.height
      const footM = floorM - UNDER_FLOOR_M, headM = footM + Math.min(STOREY_M[1], Math.max(STOREY_M[0], topM - footM))
      // Under this volume altogether, or over a piece another flat has cut off: nothing here to open.
      if (headM <= height.minHeightM || (f.host && footM >= height.heightM - 0.3)) { next.push(f); continue }
      if (h.hall) {
        const back = (r: P[]): LatLonPoint[] => r.map(toLatLon), shop = planBox(plan), topOf = flat.gallery ? topM : headM
        // A guess of a height gives way to a file that says how high its storey is.
        const roofM = height.estimated && !flat.gallery ? Math.max(height.heightM, headM + 0.6) : height.heightM
        for (const p of openHall({ ring, holes, box: shop, front: flat.gallery ? null : flat.front, minM: height.minHeightM, topM: roofM, footM, headM: topOf, whole: view === 'whole' && !flat.gallery, sky: view === 'inside' })) {
          next.push({
            ...f, ring: back(p.ring), holes: p.holes.map(back), height: { ...height, minHeightM: p.from, heightM: p.to },
            style: p.piece === 'rest' || p.piece === 'over' ? f.style : { ...f.style, roofShape: 'flat' as const, roofTagged: true, roofHeightM: 0 },
            host: { piece: p.piece, groundM, footM, headM: topOf, openings: [...(f.host?.openings ?? []), ...p.openings.map(back)], ...(p.rails?.length ? { rails: p.rails.map(([a, b]): [LatLonPoint, LatLonPoint] => [toLatLon(a), toLatLon(b)]) } : {}) },
          })
        }
        if (!main || h.share > main.share) main = { share: h.share, host: { modelId: flat.modelId, id: f.id, name: f.name, heightM: height.heightM, estimated: height.estimated, basis: height.basis, footM, headM: topOf } }
        continue
      }
      // A ground floor has nothing under it; the one over an archway stands on the arch.
      const foot = footM < height.minHeightM + 0.8 ? height.minHeightM : footM
      const cut = (piece: HostCut['piece'], from: number, to: number, more: Partial<Openable> = {}): void => {
        next.push({ ...f, ...more, height: { ...height, minHeightM: from, heightM: to }, host: { piece, groundM, footM, headM } })
      }
      const flat0 = { ...f.style, roofShape: 'flat' as const, roofTagged: true, roofHeightM: 0 }
      if (foot > height.minHeightM) cut('under', height.minHeightM, foot, { style: flat0 })
      const grown = plan.map((r) => grow(r, CLEAR_M))
      for (const rest of outlineRemainder(ring, holes, grown)) {
        cut('beside', foot, view === 'inside' ? Math.max(foot + 0.3, Math.min(headM, floorM + INSIDE_CUT_M)) : headM, { style: flat0, ring: rest.ring.map(toLatLon), holes: rest.holes.map((r) => r.map(toLatLon)) })
      }
      if (view === 'whole' && height.heightM > headM + 0.4) cut('over', headM, height.heightM)
      if (!main || h.share > main.share) {
        main = { share: h.share, host: { modelId: flat.modelId, id: f.id, name: f.name, heightM: height.heightM, estimated: height.estimated, basis: height.basis, footM, headM } }
      }
    }
    if (main) { hosts.push(main.host); out = next; if (flat.gallery) galleries.push({ box: planBox(plan), host: main.host }) }
  }
  return { features: out, hosts }
}

/** A plan pushed out by a hair, corner by corner. */
function grow(r: ReadonlyArray<P>, d: number): P[] {
  const c = r.reduce((a, p) => ({ x: a.x + p.x / r.length, y: a.y + p.y / r.length }), { x: 0, y: 0 })
  return r.map((p) => { const l = Math.hypot(p.x - c.x, p.y - c.y) || 1; return { x: p.x + ((p.x - c.x) / l) * d, y: p.y + ((p.y - c.y) / l) * d } })
}

/**
 * Where the floor of a storey is, over the pavement, in a building the map gives
 * a height or a count of storeys: the ground floor of an old street is a shop and
 * taller than what is over it. An estimate, and told as one.
 */
export function storeyFloorM(storey: number, host: { heightM: number; levels?: number } | null): number {
  if (storey <= 0) return 0
  const typical = 3.2, n = host?.levels ?? (host ? Math.max(1, Math.round(host.heightM / typical)) : 0)
  const each = host && n >= 2 ? Math.min(4, Math.max(2.7, (host.heightM - 1) / n)) : typical
  const ground = Math.min(4.6, each * 1.25)
  return ground + (storey - 1) * each
}

const WORDS: ReadonlyArray<readonly [RegExp, number]> = [
  [/(?:^|[^a-z])(?:first|primer|primera|primero|premier|erster?|erstes|primo|primeiro)(?:[^a-z]|$)/, 1], [/(?:^|[^a-z])(?:second|segon|segona|segundo|segunda|deuxieme|zweiter?|zweites|secondo)(?:[^a-z]|$)/, 2],
  [/(?:^|[^a-z])(?:third|tercer|tercera|tercero|troisieme|dritter?|drittes|terzo|terceiro)(?:[^a-z]|$)/, 3], [/(?:^|[^a-z])(?:fourth|quart|quarta|cuarto|cuarta|quatrieme|vierter?|viertes|quarto)(?:[^a-z]|$)/, 4],
  [/(?:^|[^a-z])(?:fifth|cinque|cinquena|quinto|quinta|cinquieme|funfter?|funftes)(?:[^a-z]|$)/, 5],
]
/** The storey a file says it is, counted from the pavement's 0, from the plain name of its storey (model-kind). */
export function storeyNumber(name: string): number | null {
  // East Asia counts the ground floor as the first.
  const asia = /(\d{1,2})\s*(?:階|楼|樓|层|層|f(?![a-z]))/.exec(name)
  if (asia) return Number(asia[1]) - 1
  const m = /(?:^|[^a-z0-9])(?:planta|pis|piso|p|level|lvl|l|floor|storey|story|nivel|nivell|niveau|etage|og|obergeschoss|piano|andar|pavimento|geschoss|ebene|livello|n)\s*0?(\d{1,2})(?:[^0-9]|$)/.exec(name)
    ?? /(?:^|[^0-9])0?(\d{1,2})\s*(?:st|nd|rd|th|r|n|t|e|a|o|er|eme|°|º|ª)?\s*(?:planta|pis|piso|floor|storey|story|etage|og|obergeschoss|piano|andar|geschoss|stock)(?:[^a-z]|$)/.exec(name)
  if (m) return Number(m[1])
  for (const [w, n] of WORDS) if (w.test(name)) return n
  return null
}
