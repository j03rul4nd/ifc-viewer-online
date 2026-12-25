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
  | 'terrace-gb' | 'canal-nl' | 'house-jp' | 'house-us' | 'house-north' | 'house-south' | 'haussmann' | 'plain'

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
const KAWARA: RGB[] = [[0.30, 0.32, 0.36], [0.37, 0.38, 0.41], [0.26, 0.27, 0.30], [0.40, 0.29, 0.25], [0.34, 0.37, 0.41], [0.46, 0.46, 0.46]]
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
      return pick(region === 'east-asia' ? KAWARA : region === 'mediterranean' ? CLAY : NORTH.slice(0, 2).concat(NORTH[3]))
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
    if ((house && H < 20) || (vague && A > 25 && A < 170 && H < 17 && h.attached > 0.2)) return {
      ...base, family: 'canal-nl', shape: dice(63) < 0.25 ? 'half-hipped' : 'gabled', pitchDeg: 47, overhangM: 0.15, rakeM: 0, upstandM: 0.15,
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
    if (house && !(h.flatFabric && h.attached > 0.3)) return {
      ...base, family: 'house-south', shape: dice(64) < 0.5 ? 'gabled' : 'hipped', pitchDeg: 20, overhangM: 0.35, rakeM: 0.2, board: WOOD, tones: CLAY, chimneys: 1,
    }
    return plain('flat', CLAY)
  }
  return plain(house ? 'gabled' : 'flat', NORTH)
}
