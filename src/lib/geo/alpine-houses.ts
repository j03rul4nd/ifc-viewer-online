// ─── alpine-houses ────────────────────────────────────────────────────────────
// Houses as a mountain village of the Pyrenees or the Alps has them: a stone foot that
// also carries the wall down a slope, boards or render above it, timber balconies, and a
// slate roof that stands out well past the walls.
//
// All of it is an ESTIMATE from height and place, for houses whose materials nobody
// mapped. A tagged material, colour or roof wins, and so does a monument.
//
// Pure: no three.

import type { FacadeTypology } from './building-mesh'
import type { OsmFeature } from './osm-features'
import { buildingRegion, hashId } from './feature-variation'
import { treelineM } from './terrain-sampling'
import { Soup, type P2, type RGB } from './building-soup'
import { snowLodgeTypology } from './snow-lodges'

/** From this share of the tree line up a village is a mountain village: ~1000 m in the Pyrenees. */
const VILLAGE_TREELINE_SHARE = 0.42
/** Taller than this it is a block of flats wherever it stands. */
export const ALPINE_MAX_M = 26

/** Is a village at this height, here, built like a mountain village of Europe? */
export function isAlpineVillage(lat: number, lon: number, elevationM: number): boolean {
  const r = buildingRegion(lat, lon)
  return (r === 'mediterranean' || r === 'northern-europe') && elevationM > treelineM(lat) * VILLAGE_TREELINE_SHARE
}

/** Mark the houses nobody described. Halls and sheds of a factory keep their own look. */
export function alpineHouse(f: OsmFeature): OsmFeature {
  if (f.kind !== 'building' || f.isBuildingPart || f.style.alpine) return f
  const s = f.style
  if (s.wallMaterial || s.wallColor || s.monument || s.stationHall || s.mall || s.openCanopy || s.decks || f.height.heightM > ALPINE_MAX_M) return f
  if (s.use === 'industrial' || s.use === 'tower' || s.use === 'shrine') return f
  // A parish church up here is rubble from the ground to the slates. No belfry: nobody mapped one.
  return { ...f, style: { ...s, alpine: s.use === 'temple' ? 'church' : true } }
}

const SLATE: RGB[] = [[0.27, 0.28, 0.30], [0.31, 0.31, 0.32], [0.24, 0.26, 0.29], [0.34, 0.32, 0.31]]
const COMMON = { roofTones: SLATE, shutterTone: [0.30, 0.19, 0.12] as RGB, groundFloorM: 3.2, storeyM: 2.8, bayM: 3.3, windowWidthM: 1.25, balconyProbability: 0.62, alpine: true }
/** What stands above the stone foot: boards, pale render, or stone all the way up. */
const WALLS: FacadeTypology[] = [
  { ...COMMON, palette: [[0.235, 0.158, 0.106], [0.180, 0.121, 0.086], [0.285, 0.195, 0.130], [0.215, 0.155, 0.116]] },
  { ...COMMON, palette: [[0.83, 0.78, 0.68], [0.80, 0.73, 0.61], [0.86, 0.83, 0.76]] },
  { ...COMMON, palette: [[0.52, 0.48, 0.42], [0.47, 0.44, 0.40], [0.56, 0.51, 0.44]], balconyProbability: 0.4 },
]

/** Houses in a row belong together, so the kind goes by the house and not by its neighbours' use. */
const CHURCH: FacadeTypology = { ...WALLS[2], balconyProbability: 0, groundFloorM: 3.4, storeyM: 3.4, bayM: 5.2, windowWidthM: 0.55 }

/** Where a lift comes in: a tall foot of stone, bands of glass over it and dark boards between. No flat was ever let there. */
const HALL: FacadeTypology = { ...WALLS[0], palette: [[0.180, 0.128, 0.094], [0.205, 0.150, 0.112]], curtain: true, balconyProbability: 0, groundFloorM: 3.6, storeyM: 3.6, bayM: 3.6, windowWidthM: 2.6 }

export function alpineTypology(id: string, look: OsmFeature['style']['alpine'] = true): FacadeTypology {
  if (look === 'snow') return snowLodgeTypology(id)
  if (look === 'hall') return HALL
  if (look === 'church') return CHURCH
  const k = hashId(`${id}#alp`) % 100
  return WALLS[k < 38 ? 0 : k < 72 ? 1 : 2]
}

const EAVE_M = 0.85
const BOARD_M = 0.24

/** Height of a pitched roof over a house this deep: slates want 24 degrees and more. */
export interface AlpineRoof {
  ring: ReadonlyArray<P2>
  /** Unit vector along the ridge, through the origin. */
  axis: P2
  eaveM: number
  ridgeM: number
  roof: RGB
  /** The boards of a gable, and of the eaves seen from below. */
  wall: RGB
}

/**
 * A pitched roof with its eaves: slopes with their own light, gable walls that are walls,
 * a board along every edge. `ring` runs counter-clockwise, metres round the origin.
 */
export function alpineRoof({ ring, axis, eaveM, ridgeM, roof, wall }: AlpineRoof): Soup {
  const s = new Soup(), n = ring.length
  const along = (p: P2): number => p.x * axis.x + p.y * axis.y, across = (p: P2): number => -p.x * axis.y + p.y * axis.x
  const half = Math.max(0.5, ...ring.map((p) => Math.abs(across(p)))), fall = (ridgeM - eaveM) / half
  const out = ring.map((p, i) => offset(ring[(i + n - 1) % n], p, ring[(i + 1) % n], EAVE_M))
  // Past the wall the slope goes on down.
  const zOut = ring.map((p, i) => eaveM - fall * Math.max(0, Math.abs(across(out[i])) - Math.abs(across(p))))
  const foot = (p: P2): P2 => ({ x: axis.x * along(p), y: axis.y * along(p) })
  const board: RGB = [0.24, 0.155, 0.10], under: RGB = [0.20, 0.135, 0.09]
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = ring[i], b = ring[j], A = out[i], B = out[j]
    const len = Math.hypot(b.x - a.x, b.y - a.y)
    if (len < 0.05) continue
    const ra = foot(a), rb = foot(b), RA = foot(A), RB = foot(B)
    const gable = Math.abs(along(b) - along(a)) < len * 0.35
    if (gable) {
      // The wall goes on up to the ridge, and the roof stands out over it.
      s.quad([a.x, a.y, eaveM], [b.x, b.y, eaveM], [rb.x, rb.y, ridgeM], [ra.x, ra.y, ridgeM], wall)
      if (Math.hypot(rb.x - ra.x, rb.y - ra.y) < 1) {
        rake(s, A, zOut[i], RA, ridgeM, B, zOut[j], RB, board, under)
        continue
      }
    }
    s.quad([A.x, A.y, zOut[i]], [B.x, B.y, zOut[j]], [RB.x, RB.y, ridgeM], [RA.x, RA.y, ridgeM], roof)
    // The board along the eaves, and the boarding seen from the street.
    s.quad([A.x, A.y, zOut[i] - BOARD_M], [B.x, B.y, zOut[j] - BOARD_M], [B.x, B.y, zOut[j]], [A.x, A.y, zOut[i]], board)
    s.quad([a.x, a.y, eaveM - BOARD_M], [b.x, b.y, eaveM - BOARD_M], [B.x, B.y, zOut[j] - BOARD_M], [A.x, A.y, zOut[i] - BOARD_M], under)
  }
  return s
}

/** The two boards that climb a gable, with the underside of the roof behind them. */
function rake(s: Soup, A: P2, za: number, RA: P2, ridge: number, B: P2, zb: number, RB: P2, board: RGB, under: RGB): void {
  s.quad([A.x, A.y, za - BOARD_M], [RA.x, RA.y, ridge - BOARD_M], [RA.x, RA.y, ridge], [A.x, A.y, za], board)
  s.quad([RB.x, RB.y, ridge - BOARD_M], [B.x, B.y, zb - BOARD_M], [B.x, B.y, zb], [RB.x, RB.y, ridge], board)
  const nx = B.y - A.y, ny = A.x - B.x, l = Math.hypot(nx, ny) || 1, d = EAVE_M
  const back = (p: P2): P2 => ({ x: p.x - (nx / l) * d, y: p.y - (ny / l) * d })
  const a = back(A), b = back(B), ra = back(RA), rb = back(RB), e = BOARD_M
  s.quad([a.x, a.y, za - e], [ra.x, ra.y, ridge - e], [RA.x, RA.y, ridge - e], [A.x, A.y, za - e], under)
  s.quad([rb.x, rb.y, ridge - e], [b.x, b.y, zb - e], [B.x, B.y, zb - e], [RB.x, RB.y, ridge - e], under)
}

/** A corner moved outwards by `d` off both its walls, and never far at a sharp one. */
function offset(o: P2, p: P2, q: P2, d: number): P2 {
  const n = (a: P2, b: P2): P2 => { const l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: (b.y - a.y) / l, y: -(b.x - a.x) / l } }
  const u = n(o, p), v = n(p, q), k = 1 + u.x * v.x + u.y * v.y
  const w = k > 0.35 ? d / k : d
  return { x: p.x + (u.x + v.x) * w, y: p.y + (u.y + v.y) * w }
}
