// ─── woods-by-region ──────────────────────────────────────────────────────────
// How high the woods of a mountain reach, what they are made of and how deep its winter
// is, by where on Earth it stands. Typical figures for a wide region, never a survey:
// a mapped `leaf_type` wins over the kind, and the map alone says where a wood is.
//
// Pure.

type Box = readonly [south: number, west: number, north: number, east: number]
/** Two latitudes and the tree line at each, metres; straight between and past them. */
type Line = readonly [latA: number, mA: number, latB: number, mB: number]

const LINES: ReadonlyArray<readonly [Box, Line]> = [
  [[24, 122, 46.5, 146.5], [36, 2500, 43.2, 1550]],        // Japan: wet, windy, low for its latitude
  [[46.5, 135, 65, 170], [50, 1100, 60, 500]],             // Kamchatka, Kurils, Sakhalin
  [[41.8, -2.5, 43.6, 3.4], [42, 2300, 43, 2300]],         // Pyrenees
  [[43.5, 4.5, 48.5, 17], [44, 2350, 47.5, 1950]],         // Alps
  [[55, 3, 71.5, 31], [60, 1100, 69, 550]],                // Scandinavia
  [[54, -11, 61, 2], [56, 600, 58, 500]],                  // Scotland
  [[31, -125, 60, -101], [39.6, 3500, 51, 2250]],          // Rockies and Cascades
  [[52, -170, 71, -125], [58, 950, 64, 800]],              // Alaska, Yukon
  [[-56, -76, -30, -64], [-36, 2000, -50, 1050]],          // southern Andes
  [[-48, 166, -34, 179], [-39, 1450, -45, 1150]],          // New Zealand
  [[-39, 145, -34, 150.5], [-36, 1900, -37, 1800]],        // Australian Alps
]

const inBox = (b: Box, lat: number, lon: number): boolean => lat >= b[0] && lat <= b[2] && lon >= b[1] && lon <= b[3]

/** Metres above the sea to which trees grow there. An ESTIMATE, right to a couple of hundred. */
export function treeLineM(lat: number, lon: number): number {
  const own = LINES.find(([b]) => inBox(b, lat, lon))
  if (own) {
    const [a, ma, b, mb] = own[1]
    return Math.max(150, ma + ((lat - a) / (b - a)) * (mb - ma))
  }
  const l = Math.abs(lat)
  // Dry tropics high, then down to the sea at the edge of the tundra.
  return l < 30 ? 3900 : Math.max(0, 3900 - (l - 30) * 98)
}

/** Share of broadleaved trees with pale trunks (birch, and aspen in the Rockies): low down, and in the last wood under the tree line. */
const PALE: ReadonlyArray<readonly [Box, low: number, high: number]> = [
  [[35.5, 135, 46.5, 146.5], 0.66, 0.90],   // northern Japan: mixed woods, then a belt of dakekanba
  [[46.5, 135, 65, 170], 0.5, 0.95],
  [[58, 3, 71.5, 31], 0.25, 0.95],          // Scandinavia: mountain birch makes the tree line
  [[52, -170, 71, -101], 0.25, 0.1],
  [[35, -116, 49, -104], 0.22, 0.02],
]

/** 0..1: how many of the trees are pale broadleaves at a height. 0 where the woods are conifers. */
export function paleShare(lat: number, lon: number, elevationM: number): number {
  const own = PALE.find(([b]) => inBox(b, lat, lon))
  if (!own) return 0
  const top = treeLineM(lat, lon), t = Math.min(1, Math.max(0, (elevationM - (top - 1000)) / 700))
  return own[1] + (own[2] - own[1]) * t * t * (3 - 2 * t)
}

/**
 * 0..1: how deep and light the snow of an ordinary winter lies. 1 = the snow country on the
 * Sea of Japan, where roofs and firs carry a metre of it; 0 = as anywhere else drawn here.
 */
export function deepSnow(lat: number, lon: number): number {
  // The side of Japan the winter wind reaches first.
  if (lat > 35.5 && lat < 45.6 && lon > 135.8 && lon < 146) {
    const divide = lat > 41.4 ? 142.6 : 137.2 + (lat - 35.5) * 0.62
    return Math.min(1, Math.max(0.35, (divide - lon) / 0.7 + 0.6))
  }
  return 0
}

/** Snow lies from this height in midwinter, metres, where no lift says so. An ESTIMATE. */
export function winterSnowLineM(lat: number, lon: number): number {
  if (deepSnow(lat, lon) > 0) return lat > 41 ? 0 : lat > 37 ? 200 : 600
  return Math.max(0, treeLineM(lat, lon) - 800)
}
