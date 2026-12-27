// ─── villas ───────────────────────────────────────────────────────────────────
// ONE HOUSE ON ITS OWN PLOT, PIECE BY PIECE. A cadastre counts the floors of every volume of
// a house: two over the living room, one over the garage. Drawn as one block at the highest
// count a house with a garage is a small block of flats. Here the volumes of one house become
// pieces that know each other: the tall one has the tiles, the low ones a terrace, all of one
// render, and all of them stand on ONE level, which on a slope is not that of the ground.
//
// Outlines and floors are the cadastre's. The roof, the render, the shutters and the level are
// the usual ones of such a house: an ESTIMATE, seeded by the house's own number.
//
// PURE: outlines and metres.

import ClipperLib, { type Path, type Paths } from 'clipper-lib'
import type { FacadeTypology } from './building-mesh'
import type { P2, Soup } from './building-soup'
import { hashId, roll, type BuildingRegion } from './feature-variation'
import type { HouseRoof } from './house-families'
import { GLASS, IRON, SOLID, type ReliefKit } from './house-relief'
import type { LatLonPoint, OsmFeature } from './osm-features'

type RGB = readonly [number, number, number]
/** The tall volume, one lower than it, a small one higher. */
export type VillaRole = 'main' | 'low' | 'top'
export interface VillaStyle {
  /** The house it is a piece of: what the pieces agree on is drawn from this name. */
  of: string
  role: VillaRole
  /** Outlines of the whole house: its level is one. Only where it has more than this piece. */
  all?: LatLonPoint[][]
  /** Built, when the cadastre says. */
  year?: number
  estimated: true
}

/** Tag on the pieces the fusion makes: which house, and which volume of it. */
export const VILLA_TAG = '_villa'

/** A lone house: people live in it, one or two homes, small, up to three floors. */
export const VILLA_MAX_M2 = 420, VILLA_MAX_FLOORS = 3
export interface HouseRecord {
  id: string; ring: ReadonlyArray<LatLonPoint>; floorsAboveGround?: number; currentUse?: string; numberOfBuildingUnits?: number
  parts?: ReadonlyArray<{ ring: ReadonlyArray<LatLonPoint>; floorsAboveGround?: number; floorsBelowGround?: number }>
}
const areaDeg = (r: ReadonlyArray<LatLonPoint>): number => { const k = Math.cos((r[0].lat * Math.PI) / 180) * 111_320; let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += ((r[j].lon - r[0].lon) * (r[i].lat - r[0].lat) - (r[i].lon - r[0].lon) * (r[j].lat - r[0].lat)) * k * 111_132; return Math.abs(s / 2) }

export function isLoneHouse(b: HouseRecord): boolean {
  if (!b.currentUse?.startsWith('1_') || (b.numberOfBuildingUnits ?? 1) > 2 || (b.floorsAboveGround ?? 1) > VILLA_MAX_FLOORS || b.ring.length < 3) return false
  const a = areaDeg(b.ring)
  return a >= 20 && a <= VILLA_MAX_M2
}

export interface HouseVolume { ring: LatLonPoint[]; holes: LatLonPoint[][]; floors: number; role: VillaRole }
/** A volume smaller than this belongs to what it stands against, square metres. */
const SLIVER_M2 = 6
const S = 1000

/** The volumes of a house, those of the same height in one; null where it has only one. */
export function houseVolumes(b: HouseRecord): HouseVolume[] | null {
  const parts = (b.parts ?? []).filter((p) => (p.floorsAboveGround ?? 0) > 0 && p.ring.length >= 3)
  if (!parts.length) return null
  const o = parts[0].ring[0], ky = 111_132, kx = 111_320 * Math.cos((o.lat * Math.PI) / 180), { Clipper, ClipperOffset, ClipType, PolyType, PolyFillType, JoinType, EndType } = ClipperLib
  const path = (r: ReadonlyArray<LatLonPoint>): Path => { const p = r.map((q) => ({ X: Math.round((q.lon - o.lon) * kx * S), Y: Math.round((q.lat - o.lat) * ky * S) })); return Clipper.Orientation(p) ? p : p.reverse() }
  const back = (p: Path): LatLonPoint[] => p.map((q) => ({ lat: o.lat + q.Y / S / ky, lon: o.lon + q.X / S / kx }))
  const size = (p: Path): number => Math.abs(Clipper.Area(p)) / S / S
  // The heights of what is worth a volume of its own; a sliver takes the height that covers most.
  const byFloors = new Map<number, number>(), items = parts.map((p) => ({ p: path(p.ring), n: Math.min(p.floorsAboveGround!, 4) }))
  for (const q of items) byFloors.set(q.n, (byFloors.get(q.n) ?? 0) + size(q.p))
  const usual = [...byFloors].sort((x, y) => y[1] - x[1])[0][0]
  const out: HouseVolume[] = []
  for (const n of [...byFloors.keys()].sort((x, y) => y - x)) {
    const mine = items.filter((q) => (size(q.p) < SLIVER_M2 ? usual : q.n) === n).map((q) => q.p)
    if (!mine.length) continue
    // Parts are drawn to the centimetre and not quite against each other: out a hand, joined, and in again.
    const wide: Paths = [], one: Paths = [], a = new ClipperOffset(2, 50), c = new ClipperOffset(2, 50)
    a.AddPaths(mine, JoinType.jtMiter, EndType.etClosedPolygon); a.Execute(wide, 0.08 * S)
    c.AddPaths(wide, JoinType.jtMiter, EndType.etClosedPolygon); c.Execute(one, -0.08 * S)
    const joined: Paths = [], u = new Clipper()
    u.AddPaths(one, PolyType.ptSubject, true); u.Execute(ClipType.ctUnion, joined, PolyFillType.pftNonZero, PolyFillType.pftNonZero)
    const holes = joined.filter((p) => !Clipper.Orientation(p) && size(p) > 2)
    for (const p of joined) {
      const ring = Clipper.CleanPolygons([p], 0.12 * S)[0] ?? []
      if (!Clipper.Orientation(p) || ring.length < 3 || size(ring) < 3) continue
      out.push({ ring: back(ring), holes: holes.filter((h) => Clipper.PointInPolygon(h[0], p) !== 0).map(back), floors: n, role: 'low' })
    }
  }
  if (!out.length) return null
  // The house itself: the highest volume a room fits in, else the largest.
  const sized = out.map((v) => ({ v, a: areaDeg(v.ring) })), main = sized.find((q) => q.a >= 26)?.v ?? sized.reduce((p, q) => (q.a > p.a ? q : p)).v
  for (const v of out) v.role = v === main || v.floors === main.floors ? 'main' : v.floors > main.floors ? 'top' : 'low'
  return out
}

interface Raw { type?: string; id?: number | string; tags?: Record<string, string> }
/**
 * Says of each house on its own what it is a piece of. The pieces the fusion made say so
 * themselves; a house the map calls one, small, low and standing alone, is its only piece.
 */
export function markVillas(features: ReadonlyArray<OsmFeature>, elements: ReadonlyArray<unknown>, region: (lat: number, lon: number) => BuildingRegion): void {
  const first = features.find((f) => f.kind === 'building' && f.ring?.length)?.ring?.[0]
  if (!first || region(first.lat, first.lon) !== 'mediterranean') return
  const tagsOf = new Map<string, Record<string, string>>()
  for (const raw of elements) { const e = raw as Raw; if (e?.tags && (e.tags[VILLA_TAG] || e.tags['building'] !== undefined)) tagsOf.set(`${e.type === 'relation' ? 'r' : 'w'}${e.id}`, e.tags) }
  const groups = new Map<string, OsmFeature[]>()
  for (const f of features) {
    if (f.kind !== 'building' || !f.ring || f.ring.length < 3) continue
    const t = tagsOf.get(f.id) ?? tagsOf.get(f.id.replace(/-\d+$/, '')), said = t?.[VILLA_TAG]?.split('|')
    if (!t || (!said && (f.isBuildingPart || f.style.use !== 'house' || f.height.minHeightM > 0.5 || f.height.heightM > 11.5 || areaDeg(f.ring) > VILLA_MAX_M2 || areaDeg(f.ring) < 26))) continue
    const s = f.style
    if (s.openCanopy || s.monument || s.stone || s.sacred || s.rampart || s.decks || s.store || s.mall || s.wallMaterial) continue
    const year = Number.parseInt(t['start_date'] ?? '', 10), of = said?.[0] ?? f.id
    f.style = { ...s, use: 'house', villa: { of, role: (said?.[1] as VillaRole | undefined) ?? 'main', ...(year > 1000 ? { year } : {}), estimated: true } }
    const g = groups.get(of)
    if (g) g.push(f); else groups.set(of, [f])
  }
  for (const g of groups.values()) if (g.length > 1) { const all = g.map((f) => f.ring!); for (const f of g) f.style.villa!.all = all }
}

// ── How it looks ──────────────────────────────────────────────────────────────

/** White boxes with a terrace on top: hardly before 1990, every second one after 2008. */
export function isModernVilla(v: VillaStyle): boolean {
  const y = v.year
  return roll(v.of, 951) < (y === undefined ? 0.16 : y < 1990 ? 0.05 : y < 2003 ? 0.12 : y < 2009 ? 0.24 : 0.55)
}

const CLAY: RGB[] = [[0.70, 0.42, 0.29], [0.64, 0.37, 0.26], [0.74, 0.47, 0.33], [0.60, 0.36, 0.27], [0.67, 0.44, 0.33], [0.57, 0.33, 0.24], [0.72, 0.50, 0.38]]

/** The roof over one volume, from the family's own. */
export function villaRoof(house: HouseRoof, v: VillaStyle, areaM2: number): HouseRoof {
  const dice = (ch: number): number => roll(v.of, ch), modern = isModernVilla(v)
  // Over a garage one steps out onto a terrace; every third has tiles there too. A turret has them.
  const flat = modern || (v.role === 'low' && (areaM2 < 9 || dice(952) < 0.62))
  const hipped = dice(953) < 0.46
  return {
    ...house, family: 'house-south', shape: flat ? 'flat' : v.role === 'top' ? 'hipped' : hipped ? 'hipped' : 'gabled', pitchDeg: 17 + 7 * dice(954), overhangM: 0.42 + 0.16 * dice(955), rakeM: 0.22,
    upstandM: 0, dormers: 0, skylights: 0, chimneys: v.role === 'main' ? 1 : 0, tones: CLAY, board: dice(956) < 0.5 ? [0.38, 0.27, 0.19] : [0.80, 0.78, 0.72],
  }
}

// Render: white and off-white on half of them, then creams, ochres and a salmon; some stone or brick coloured.
const RENDER: RGB[] = [[0.90, 0.89, 0.86], [0.88, 0.86, 0.80], [0.91, 0.90, 0.88], [0.87, 0.82, 0.71], [0.85, 0.77, 0.62], [0.89, 0.87, 0.82], [0.82, 0.70, 0.53], [0.86, 0.74, 0.62], [0.80, 0.74, 0.64], [0.90, 0.88, 0.84]]
const COOL: RGB[] = [[0.92, 0.92, 0.91], [0.88, 0.88, 0.87], [0.93, 0.92, 0.90], [0.74, 0.73, 0.71]]
const DECK: RGB[] = [[0.62, 0.42, 0.32], [0.58, 0.55, 0.50], [0.66, 0.46, 0.35], [0.64, 0.61, 0.56]]
const plain = { roofTones: DECK, groundFloorM: 3.0, storeyM: 3.0, bayM: 3.7, windowWidthM: 1.2, balconyProbability: 0.16 }
const SHUTTERS: RGB[] = [[0.20, 0.32, 0.24], [0.36, 0.24, 0.16], [0.84, 0.83, 0.79], [0.30, 0.20, 0.13], [0.24, 0.34, 0.44]]
const TYPES: FacadeTypology[] = SHUTTERS.map((shutterTone) => ({ ...plain, palette: RENDER, shutterTone, rhythms: [0] }))
const MODERN: FacadeTypology = { ...plain, palette: COOL, roofTones: [[0.66, 0.65, 0.62], [0.72, 0.71, 0.68]], shutterTone: [0.28, 0.29, 0.30], bayM: 4.4, windowWidthM: 2.5, balconyProbability: 0.2, rhythms: [2, 3] }
export const villaTypology = (v: VillaStyle): FacadeTypology => (isModernVilla(v) ? MODERN : TYPES[hashId(`${v.of}#shutter`) % TYPES.length])

// ── Where it stands ───────────────────────────────────────────────────────────

/** How far the hill may rise over the floor at the back, and the most a foot shows in front, metres. */
const BURIED_M = 0.35, FOOT_MAX_M = 3.3
/**
 * The level of the ground floor on a slope, elevation in metres. On its lowest corner a house
 * is a hole in the hill at its back, on its highest it floats. Builders cut a little behind and
 * fill in front: the floor lies just under the highest ground, on a foot no taller than a storey.
 */
export function villaFloorM(minM: number, maxM: number): number {
  return maxM - minM <= BURIED_M ? minM : Math.min(maxM - BURIED_M, minM + FOOT_MAX_M)
}

/** What shows of a volume over the ground behind it, and the step between two floors, metres. */
const VOLUME_SHOWS_M = 2.2, STEP_M = 3
/**
 * The level of one volume of a house whose ground floor is at `floorM`. Where the hill would
 * close over it the volume steps up with it, by whole storeys: a garage above the road behind
 * the house, floors that still meet.
 */
export function volumeFloorM(floorM: number, highM: number, heightM: number): number {
  const missing = highM + Math.min(VOLUME_SHOWS_M, heightM) - (floorM + heightM)
  return missing > 0 ? floorM + Math.ceil(missing / STEP_M) * STEP_M : floorM
}

export interface FootEdge {
  a: P2; b: P2
  /** Outward. */
  n: P2
  lengthM: number
  /** Something of the same height or lower stands against it. */
  shared: boolean
  /** Lowest ground along it so far out, over the floor. */
  groundM: (outM: number) => number
  /** It looks at the street. */
  street: boolean
}
const STONE: RGB[] = [[0.40, 0.35, 0.27], [0.46, 0.41, 0.33], [0.36, 0.33, 0.28]], DARK: RGB = [0.035, 0.04, 0.046]

/**
 * What shows of a house under its floor: a foot of stone or darker render down to the ground,
 * a cellar window where it is as tall as a room, and on the side the hill falls to a terrace
 * with its railing.
 */
export function villaFoot(s: Soup, kit: ReliefKit | null, v: VillaStyle, edges: ReadonlyArray<FootEdge>, wall: RGB): void {
  const h = hashId(`${v.of}#foot`), stone: RGB = h % 5 < 3 ? STONE[h % 3] : [wall[0] * 0.72, wall[1] * 0.70, wall[2] * 0.66]
  let view: FootEdge | null = null, least = -0.45
  for (const e of edges) {
    if (e.shared || e.lengthM < 0.4) continue
    const g = e.groundM(0.6), u = { x: (e.b.x - e.a.x) / e.lengthM, y: (e.b.y - e.a.y) / e.lengthM }, out = (p: P2, d: number): P2 => ({ x: p.x + e.n.x * d, y: p.y + e.n.y * d })
    if (v.role === 'main' && e.lengthM > 4.2 && !e.street && g < least && g > -4.2) { least = g; view = e }
    // A band even on the level: rain splashes the render.
    const top = g < -0.35 ? -0.02 : 0.38, bottom = Math.min(g, 0) - 1.4, a = out(e.a, 0.05), b = out(e.b, 0.05)
    s.wall({ x: a.x - u.x * 0.05, y: a.y - u.y * 0.05 }, { x: b.x + u.x * 0.05, y: b.y + u.y * 0.05 }, bottom, top, stone)
    s.quad([a.x, a.y, top], [b.x, b.y, top], [e.b.x, e.b.y, top], [e.a.x, e.a.y, top], [stone[0] * 1.15, stone[1] * 1.15, stone[2] * 1.15])
    if (g < -2.1 && e.lengthM > 2.6 && kit) {
      const mid = out({ x: (e.a.x + e.b.x) / 2, y: (e.a.y + e.b.y) / 2 }, 0.06)
      if (e.street && e.lengthM > 3.4) for (let k = 0; k < 5; k++) kit.box('bold', mid, u, 2.7, 0.08, g + 0.02 + k * 0.42, 0.4, [0.36, 0.35, 0.33])
      else { kit.box('bold', mid, u, 1.26, 0.06, g + 0.95, 0.96, [0.70, 0.69, 0.66]); kit.box('bold', mid, u, 1.08, 0.09, g + 1.04, 0.78, DARK) }
    }
  }
  if (!view || !kit || (h >>> 6) % 100 > 72) return
  const e = view, deep = 2 + ((h >>> 9) % 10) * 0.09, g = Math.min(e.groundM(deep), e.groundM(0.6)), long = Math.min(e.lengthM, 9), u = { x: (e.b.x - e.a.x) / e.lengthM, y: (e.b.y - e.a.y) / e.lengthM }
  if (g < -4.6) return
  const c = { x: (e.a.x + e.b.x) / 2 + e.n.x * deep / 2, y: (e.a.y + e.b.y) / 2 + e.n.y * deep / 2 }
  s.box(c, u, long / 2, deep / 2, g - 1.4, -0.06, [wall[0] * 0.94, wall[1] * 0.94, wall[2] * 0.94], [0.50, 0.38, 0.29])
  kit.balcony({ x: (e.a.x + e.b.x) / 2, y: (e.a.y + e.b.y) / 2 }, u, long, deep, 0, 0.95, [0.62, 0.60, 0.56], isModernVilla(v) ? GLASS : (h >>> 13) % 3 ? IRON : SOLID)
}
