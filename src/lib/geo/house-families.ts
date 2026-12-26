// ─── house-families ───────────────────────────────────────────────────────────
// Which kind of house a building is, and what that says about its roof.
//
// Houses are built one way in London, another in Osaka and another in Los Angeles, and
// what OSM knows of most of them is an outline and the word "yes". The family is chosen
// from what it does know: the use, the outline, the height, how many walls are shared with
// a neighbour, and the country. Everything it answers is an ESTIMATE: a tagged shape,
// height, angle, direction, colour or material always wins (building-mesh).
//
// Houses of one row agree, because the row shares country, height and walls; what varies
// inside a family is seeded by the building's own id.
//
// PURE: no three.

import { hashId, variate, type BuildingRegion } from './feature-variation'
import type { BuildingUse } from './osm-features'
import type { RoofFormShape } from './roof-form'
import type { FacadeTypology } from './building-mesh'

type RGB = readonly [number, number, number]

/** Where the way of building changes inside a region of the world. */
export type HouseCountry = 'gb' | 'nl' | 'jp' | 'us' | 'other'

/** Boxes, south west north east: coarse on purpose, and never finer than a country. */
const COUNTRIES: ReadonlyArray<readonly [HouseCountry, number, number, number, number]> = [
  ['gb', 49.9, -10.8, 61, 1.79], ['nl', 51.35, 3.3, 53.7, 7.1],
  ['jp', 24, 129.6, 46, 146], ['us', 24, -125, 49.5, -66],
]
export function houseCountry(lat: number, lon: number): HouseCountry {
  return COUNTRIES.find(([, s, w, n, e]) => lat >= s && lat <= n && lon >= w && lon <= e)?.[0] ?? 'other'
}

export type HouseFamily =
  | 'terrace-gb' | 'canal-nl' | 'house-jp' | 'house-us' | 'row-us' | 'house-north' | 'house-south' | 'haussmann' | 'plain'

export interface HouseInput {
  id: string
  use: BuildingUse | undefined
  region: BuildingRegion
  country: HouseCountry
  areaM2: number
  heightM: number
  /** Share of the outline that stands against a neighbour, 0–1. */
  attached: number
  holes: boolean
  /** The quarter's own fabric is known (barcelona-fabric): its flat terraces are no guess. */
  flatFabric?: boolean
}

export interface HouseRoof {
  family: HouseFamily
  shape: RoofFormShape | 'flat'
  pitchDeg: number
  overhangM: number
  rakeM: number
  /** Party walls that rise through the roof. */
  upstandM: number
  /** A wall in front that hides the foot of the roof. */
  parapetM: number
  board: RGB
  /** Clay tiles (or their colours), as seen. */
  tones: ReadonlyArray<RGB>
  dormers: number
  chimneys: number
  skylights: number
}

/** Fired clay from Lisbon to Athens: no two roofs of a street are the same batch. */
const CLAY: RGB[] = [[0.70, 0.42, 0.29], [0.64, 0.37, 0.26], [0.74, 0.47, 0.33], [0.60, 0.36, 0.27], [0.67, 0.44, 0.33]]
const WELSH: RGB[] = [[0.35, 0.36, 0.40], [0.40, 0.39, 0.42], [0.31, 0.33, 0.37], [0.44, 0.41, 0.41]]
const DUTCH: RGB[] = [[0.58, 0.33, 0.25], [0.33, 0.33, 0.35], [0.52, 0.31, 0.25], [0.38, 0.35, 0.35]]
const KAWARA: RGB[] = [[0.30, 0.32, 0.36], [0.37, 0.38, 0.41], [0.26, 0.27, 0.30], [0.36, 0.31, 0.29], [0.34, 0.37, 0.41], [0.46, 0.46, 0.46]]
const SHINGLE: RGB[] = [[0.36, 0.34, 0.33], [0.44, 0.40, 0.36], [0.30, 0.31, 0.33], [0.48, 0.44, 0.40], [0.42, 0.34, 0.29]]
const ZINC: RGB[] = [[0.50, 0.53, 0.57], [0.46, 0.49, 0.54], [0.55, 0.57, 0.60], [0.40, 0.42, 0.47]]
const NORTH: RGB[] = [[0.55, 0.32, 0.25], [0.48, 0.29, 0.24], [0.36, 0.34, 0.34], [0.60, 0.37, 0.28], [0.42, 0.31, 0.27]]

const WHITE: RGB = [0.84, 0.83, 0.79], WOOD: RGB = [0.38, 0.27, 0.19], GREY: RGB = [0.42, 0.42, 0.42]

/** What a roof is covered with, as seen, by `roof:material`. Null for what it does not say. */
export function roofCovering(material: string | undefined, region: BuildingRegion, id: string): RGB | null {
  if (!material) return null
  const pick = (t: ReadonlyArray<RGB>): RGB => t[hashId(`${id}#cov`) % t.length]
  switch (material.split(';')[0].trim()) {
    case 'roof_tiles': case 'tile': case 'tiles': case 'clay': case 'ceramic':
      return pick(region === 'east-asia' ? KAWARA : region === 'mediterranean' ? CLAY : [NORTH[0], NORTH[1], NORTH[3]])
    case 'slate': return pick(WELSH)
    case 'zinc': case 'metal': case 'metal_sheet': case 'tin': case 'steel': return pick(ZINC)
    case 'copper': return [0.42, 0.58, 0.51]
    case 'asphalt_shingle': case 'shingle': case 'tar_paper': case 'asphalt': case 'bitumen': return pick(SHINGLE)
    case 'eternit': case 'fibre_cement': return [0.58, 0.58, 0.56]
    case 'thatch': case 'reet': return [0.50, 0.42, 0.30]
    case 'wood': return [0.46, 0.35, 0.25]
    case 'concrete': case 'gravel': return [0.62, 0.61, 0.58]
    case 'stone': return [0.56, 0.53, 0.48]
    case 'grass': case 'plants': case 'green': return [0.36, 0.50, 0.24]
    default: return null
  }
}

/** The family of one building, and the roof it would have if nobody said. */
export function houseRoof(h: HouseInput): HouseRoof {
  const { id, use, region, country, areaM2: A, heightM: H } = h
  const dice = (ch: number): number => variate(id, ch)
  const house = use === 'house', vague = use === undefined || use === 'generic', flats = use === 'apartments'
  const small = H <= 11.5
  const base = { overhangM: 0.4, rakeM: 0.25, upstandM: 0, parapetM: 0, dormers: 0, chimneys: 0, skylights: 0 }
  const plain = (shape: HouseRoof['shape'], tones: ReadonlyArray<RGB>): HouseRoof =>
    ({ ...base, family: 'plain', shape, pitchDeg: region === 'mediterranean' ? 22 : 34, board: GREY, tones })
  if (h.holes || use === 'temple' || use === 'shrine' || use === 'tower' || use === 'industrial' || use === 'civic') {
    return plain('flat', region === 'mediterranean' ? CLAY : region === 'east-asia' ? KAWARA : NORTH)
  }
  if (country === 'gb') {
    const row = h.attached > 0.12
    if ((house && H < 17) || (vague && small && A > 22 && A < 150 && row)) return {
      ...base, family: 'terrace-gb', shape: 'gabled', pitchDeg: 33, overhangM: row ? 0.12 : 0.3, rakeM: 0.12,
      upstandM: 0.34, parapetM: 0, board: WHITE, tones: WELSH, chimneys: 1, skylights: dice(61) < 0.3 ? 1 : 0, dormers: dice(62) < 0.16 ? 1 : 0,
    }
    return plain('flat', WELSH)
  }
  if (country === 'nl') {
    if ((house && H < 20) || ((vague || flats) && A > 25 && A < 190 && H < 19 && h.attached > 0.2)) return {
      ...base, family: 'canal-nl', shape: dice(63) < 0.12 ? 'hipped' : 'gabled', pitchDeg: 48, overhangM: 0.15, rakeM: 0, upstandM: 0.15,
      board: WHITE, tones: DUTCH, chimneys: 1, dormers: dice(62) < 0.4 ? 1 : 0, skylights: dice(61) < 0.3 ? 1 : 0,
    }
    return plain('flat', DUTCH)
  }
  if (country === 'jp') {
    if ((house && small) || (vague && H <= 10.5 && A >= 24 && A <= 190)) {
      const k = dice(64)
      return {
        ...base, family: 'house-jp', shape: k < 0.40 ? 'gabled' : k < 0.72 ? 'hipped' : k < 0.80 ? 'skillion' : 'flat', pitchDeg: 25,
        overhangM: 0.5, rakeM: 0.35, board: dice(65) < 0.5 ? WOOD : GREY, tones: KAWARA,
      }
    }
    return plain('flat', KAWARA)
  }
  if (country === 'us') {
    if ((house && small) || ((vague || flats) && H <= 9 && A >= 14 && A <= 420 && h.attached < 0.25)) {
      const shed = A < 60
      return {
        ...base, family: 'house-us', shape: dice(64) < (shed ? 0.8 : 0.5) ? 'gabled' : 'hipped', pitchDeg: 22 + 6 * dice(66),
        overhangM: shed ? 0.25 : 0.55, rakeM: shed ? 0.15 : 0.35, board: WHITE, tones: SHINGLE, chimneys: !shed && dice(67) < 0.35 ? 1 : 0,
      }
    }
    // A row on a hill: a gable to the street, or a flat roof behind a cornice.
    if ((house || vague || flats) && H <= 15 && A >= 40 && A <= 330) return {
      ...base, family: 'row-us', shape: dice(64) < 0.5 ? 'gabled' : 'flat', pitchDeg: 38, overhangM: 0.1, rakeM: 0.35, board: WHITE, tones: SHINGLE,
    }
    return plain('flat', SHINGLE)
  }
  if (region === 'western-europe' && (flats || vague || house) && H >= 13 && H <= 30 && A >= 60 && A <= 900) return {
    ...base, family: 'haussmann', shape: 'mansard', pitchDeg: 45, overhangM: 0.22, rakeM: 0, board: GREY, tones: ZINC, dormers: 9, chimneys: 2,
  }
  if (region === 'northern-europe' || region === 'western-europe') {
    if ((house && H < 17) || ((vague || flats) && H <= 19 && A >= 25 && A <= 330 && dice(68) < 0.8)) return {
      ...base, family: 'house-north', shape: dice(64) < 0.62 ? 'gabled' : dice(64) < 0.84 ? 'hipped' : 'half-hipped', pitchDeg: 40, overhangM: 0.5, rakeM: 0.35,
      board: dice(65) < 0.5 ? WOOD : WHITE, tones: NORTH, chimneys: 1, dormers: dice(62) < 0.45 ? 2 : 0, skylights: dice(61) < 0.4 ? 2 : 0,
    }
    return plain('flat', NORTH)
  }
  if (region === 'mediterranean') {
    // Between party walls in Barcelona a house carries a terrace; on its own, tiles.
    if (house && H < 13 && !(h.flatFabric && h.attached > 0.3)) return {
      ...base, family: 'house-south', shape: dice(64) < 0.5 ? 'gabled' : 'hipped', pitchDeg: 20, overhangM: 0.35, rakeM: 0.2, board: WOOD, tones: CLAY, chimneys: 1,
    }
    return plain('flat', CLAY)
  }
  return plain(house ? 'gabled' : 'flat', NORTH)
}

interface Guessed { id: string; ring: ReadonlyArray<{ lat: number; lon: number }>; height: { heightM: number; basis?: string; source?: string }; style: { use?: BuildingUse; store?: unknown }; isBuildingPart?: boolean; interior?: boolean }
/**
 * The height of a Japanese house nobody counted. A district's own median (height-prior)
 * comes from what mappers did measure, its blocks and shops: a lane of small plots came out
 * four storeys high. Up to 150 m² it is two floors, now and then three. Still a guess.
 * A narrow building among shops, which carries their signs (mall-kinds), keeps the district's height.
 */
export function lowHouses<T extends Guessed>(all: T[]): T[] {
  return all.map((b) => {
    const use = b.style.use
    if (b.height.basis !== 'guess' || b.style.store || b.isBuildingPart || b.interior || b.height.heightM < 7 || !(use === undefined || use === 'generic' || use === 'house')) return b
    const o = b.ring[0]
    if (!o || houseCountry(o.lat, o.lon) !== 'jp') return b
    const k = Math.cos((o.lat * Math.PI) / 180)
    let a = 0
    for (let i = 0, j = b.ring.length - 1; i < b.ring.length; j = i++) a += (b.ring[j].lon - o.lon) * (b.ring[i].lat - o.lat) - (b.ring[i].lon - o.lon) * (b.ring[j].lat - o.lat)
    const areaM2 = (Math.abs(a) / 2) * k * 111_320 * 111_320
    if (areaM2 > 150) return b
    return { ...b, height: { ...b.height, heightM: (variate(b.id, 69) < 0.17 ? 9.2 : 6.7) + 0.9 * variate(b.id, 70), source: 'rule' } }
  })
}

const FACES: Partial<Record<HouseFamily, FacadeTypology>> = {
  // London stock brick, white stucco, and the painted fronts of the west.
  'terrace-gb': {
    palette: [[0.86, 0.85, 0.81], [0.62, 0.50, 0.39], [0.86, 0.85, 0.81], [0.74, 0.80, 0.84], [0.88, 0.77, 0.73], [0.55, 0.42, 0.34], [0.85, 0.82, 0.66], [0.72, 0.80, 0.73], [0.66, 0.55, 0.44]],
    roofTones: WELSH, shutterTone: [0.86, 0.85, 0.82], groundFloorM: 3.2, storeyM: 3.0, bayM: 2.5, windowWidthM: 1.12, balconyProbability: 0.18, rhythms: [1],
  },
  // Dark brick, tall white windows close together.
  'canal-nl': {
    palette: [[0.38, 0.25, 0.20], [0.46, 0.28, 0.21], [0.30, 0.22, 0.19], [0.52, 0.34, 0.25], [0.34, 0.28, 0.25], [0.42, 0.24, 0.19], [0.78, 0.75, 0.68]],
    roofTones: DUTCH, shutterTone: [0.88, 0.87, 0.83], groundFloorM: 3.3, storeyM: 2.95, bayM: 1.85, windowWidthM: 1.22, balconyProbability: 0, rhythms: [1, 1, 3],
  },
  // Siding panels in quiet greys, creams and browns, wide sliding windows.
  'house-jp': {
    palette: [[0.86, 0.85, 0.81], [0.76, 0.72, 0.65], [0.62, 0.60, 0.57], [0.80, 0.80, 0.80], [0.50, 0.42, 0.36], [0.84, 0.79, 0.70], [0.36, 0.36, 0.38]],
    roofTones: KAWARA, shutterTone: [0.62, 0.63, 0.63], groundFloorM: 2.9, storeyM: 2.75, bayM: 3.1, windowWidthM: 1.7, balconyProbability: 0.55, rhythms: [3, 1, 1],
  },
  // Painted boards.
  'house-us': {
    palette: [[0.86, 0.85, 0.80], [0.70, 0.76, 0.79], [0.80, 0.74, 0.62], [0.74, 0.77, 0.68], [0.84, 0.80, 0.70], [0.62, 0.64, 0.64]],
    roofTones: SHINGLE, shutterTone: [0.88, 0.88, 0.86], groundFloorM: 3.0, storeyM: 2.8, bayM: 3.7, windowWidthM: 1.3, balconyProbability: 0, rhythms: [1],
  },
  'row-us': {
    palette: [[0.86, 0.84, 0.77], [0.66, 0.74, 0.78], [0.82, 0.70, 0.60], [0.70, 0.76, 0.66], [0.84, 0.78, 0.60], [0.76, 0.66, 0.68], [0.88, 0.87, 0.84], [0.56, 0.60, 0.62]],
    roofTones: SHINGLE, shutterTone: [0.90, 0.89, 0.86], groundFloorM: 3.2, storeyM: 3.1, bayM: 2.6, windowWidthM: 1.05, balconyProbability: 0, rhythms: [1],
  },
}
/** The walls of a family that builds its own way; null where the street's own will do. */
export function houseTypology(family: HouseFamily): FacadeTypology | null { return FACES[family] ?? null }
