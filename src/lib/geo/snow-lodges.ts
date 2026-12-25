// ─── snow-lodges ──────────────────────────────────────────────────────────────
// The houses of a ski village in deep-snow country (Hokkaido, the Sea of Japan side), which
// are no stone chalets: concrete and dark-timber blocks of flats with wide windows and a
// flat roof made to carry the snow, and small lodges under steep metal.
//
// Heights, walls and roofs here are ESTIMATES for what nobody mapped, by size and use and
// steady by id; a tagged height, colour, material or roof always wins. Pure: no three.

import type { FacadeTypology } from './building-mesh'
import type { OsmFeature } from './osm-features'
import { hashId } from './feature-variation'

type RGB = readonly [number, number, number]

const METAL: RGB[] = [[0.17, 0.18, 0.20], [0.26, 0.17, 0.13], [0.33, 0.13, 0.11], [0.15, 0.20, 0.28], [0.30, 0.31, 0.33]]
const BASE = { roofTones: METAL, shutterTone: [0.10, 0.10, 0.11] as RGB, groundFloorM: 3.2, storeyM: 3.1 }

const BLOCKS: FacadeTypology[] = [
  // Fair-faced concrete.
  { ...BASE, palette: [[0.47, 0.465, 0.45], [0.40, 0.40, 0.395], [0.54, 0.53, 0.51]], bayM: 4.4, windowWidthM: 3.0, balconyProbability: 0.75, rhythms: [2] },
  // Boards stained nearly black, or cedar.
  { ...BASE, palette: [[0.125, 0.092, 0.069], [0.150, 0.114, 0.088], [0.200, 0.152, 0.116]], alpine: true, bayM: 4.0, windowWidthM: 2.7, balconyProbability: 0.6, rhythms: [2, 2, 3] },
  // Glass between slabs.
  { ...BASE, palette: [[0.20, 0.19, 0.185], [0.44, 0.43, 0.41]], bayM: 4.8, windowWidthM: 3.8, balconyProbability: 0, curtain: true, rhythms: [3, 0] },
]
const LODGES: FacadeTypology[] = [
  { ...BASE, palette: [[0.180, 0.133, 0.102], [0.13, 0.097, 0.072], [0.270, 0.198, 0.146]], alpine: true, bayM: 3.4, windowWidthM: 1.7, balconyProbability: 0.35, rhythms: [1, 3] },
  // Siding in the plain colours of the north.
  { ...BASE, palette: [[0.72, 0.69, 0.62], [0.58, 0.62, 0.64], [0.63, 0.54, 0.42], [0.36, 0.40, 0.43]], bayM: 3.4, windowWidthM: 1.6, balconyProbability: 0.15, rhythms: [1] },
]

export function snowLodgeTypology(id: string): FacadeTypology {
  const h = hashId(`${id}#lodge`)
  return id.length > 0 && h % 100 < 55 ? BLOCKS[(h >>> 8) % BLOCKS.length] : LODGES[(h >>> 8) % LODGES.length]
}

/** Storeys such a building usually has, by the ground it covers. */
export function lodgeStoreys(areaM2: number, id: string): number {
  const u = (hashId(`${id}#floors`) % 1000) / 1000
  if (areaM2 < 45) return 1
  if (areaM2 < 200) return u < 0.72 ? 2 : 3
  if (areaM2 < 420) return u < 0.35 ? 2 : u < 0.8 ? 3 : 4
  if (areaM2 < 900) return u < 0.3 ? 3 : u < 0.75 ? 4 : 5
  return u < 0.35 ? 4 : u < 0.75 ? 5 : 6
}

/** Long, thin or huge and plain: a shed or a hall, and it stays as low as it was. */
const HALL_M2 = 2600

export function snowLodge(f: OsmFeature, areaM2: number, pitchedOk: boolean): OsmFeature {
  if (f.kind !== 'building' || f.isBuildingPart || !f.ring) return f
  const s = f.style
  if (s.monument || s.stationHall || s.mall || s.openCanopy || s.decks || s.use === 'industrial' || s.use === 'tower' || s.use === 'shrine' || s.use === 'temple') return f
  const storeys = lodgeStoreys(areaM2, f.id)
  // What a survey, a tag or a count of floors says stays; so does what is lower by its kind.
  const guess = f.height.estimated && !f.height.minHeightM && areaM2 < HALL_M2 && f.height.basis !== 'levels' && f.height.basis !== 'height'
  const steep = s.roofTagged ? null : pitchedOk && storeys <= 3 && areaM2 < 260 && hashId(`${f.id}#roof`) % 100 < 58
  const heightM = guess ? 0.6 + storeys * 3.1 + (steep ? 2.6 : 0) : f.height.heightM
  return {
    ...f,
    height: guess ? { ...f.height, heightM } : f.height,
    style: {
      ...s,
      ...(s.wallMaterial || s.wallColor ? {} : { alpine: 'snow' as const }),
      ...(steep === null ? {} : steep ? { roofShape: 'gabled' as const, roofAngleDeg: 34 } : { roofShape: 'flat' as const, roofTagged: true }),
    },
  }
}
