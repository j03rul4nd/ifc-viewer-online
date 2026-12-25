// ─── entrance-style ───────────────────────────────────────────────────────────
// WHAT A STATION MOUTH USUALLY LOOKS LIKE, COUNTRY BY COUNTRY.
//
// Only used where the survey is silent, and only for three things: the shape of
// the sign, whether a stair in a pavement normally has a roof over it, and
// whether exits are known by their number. A mapped roof, railing or little
// building always wins. A form taken from here is an ESTIMATE and the plan says
// so (`estimated: ['type']`).
//
// NO OPERATOR'S SYMBOL, ON PURPOSE: those are registered marks and OSM names
// only the network. An M, a U, or the front of a train is what says "station"
// without claiming whose.

export type SignGlyph = 'M' | 'U' | 'train'

export interface EntranceConvention {
  glyph: SignGlyph
  plate: 'disc' | 'square'
  /** A stair in the pavement normally stands under a roof with walls. */
  roofed: boolean
  /** Exits are known by number: the number is the big thing on the sign. */
  numbered: boolean
}

type Box = readonly [south: number, west: number, north: number, east: number]

// Rough and disjoint, like driving-side: a site a few kilometres over a border
// gets the neighbour's sign, which is what stands there too more often than not.
const GERMAN: readonly Box[] = [[47.3, 5.9, 55.1, 15.05], [46.4, 9.5, 49.0, 17.1]]
/** Japan, Korea, Taiwan, Hong Kong and its neighbours. */
const EAST_ASIA: readonly Box[] = [[24, 122.9, 46, 146], [33, 124.5, 38.7, 129.6], [21.8, 119.9, 25.4, 122.1], [22.1, 113.4, 22.9, 114.5]]
/** Singapore, Malaysia's cities, Thailand. */
const TROPICS: readonly Box[] = [[1.1, 103.5, 1.5, 104.1], [2.8, 101.2, 3.4, 101.9], [5.6, 97.3, 20.5, 105.6]]
/** Britain: the stairs are open, the letter is nobody's. */
const BRITAIN: readonly Box[] = [[49.9, -8.2, 60.9, 1.8]]

const within = (lat: number, lon: number, boxes: readonly Box[]): boolean =>
  boxes.some((b) => lat >= b[0] && lat <= b[2] && lon >= b[1] && lon <= b[3])

export function entranceConvention(lat: number, lon: number): EntranceConvention {
  if (within(lat, lon, EAST_ASIA)) return { glyph: 'train', plate: 'square', roofed: true, numbered: true }
  if (within(lat, lon, TROPICS)) return { glyph: 'train', plate: 'square', roofed: true, numbered: true }
  if (within(lat, lon, GERMAN)) return { glyph: 'U', plate: 'square', roofed: false, numbered: false }
  if (within(lat, lon, BRITAIN)) return { glyph: 'train', plate: 'square', roofed: false, numbered: false }
  return { glyph: 'M', plate: 'disc', roofed: false, numbered: false }
}

/** `2(closed)` → `2`; anything that is not a short number of an exit → nothing. */
export function exitNumber(raw: string | undefined): string | undefined {
  const s = (raw ?? '').split(/[;(（]/)[0].trim()
  return s && s.length <= 5 ? s : undefined
}
