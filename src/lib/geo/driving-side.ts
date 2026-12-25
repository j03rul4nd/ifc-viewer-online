// ─── driving-side ─────────────────────────────────────────────────────────────
// Which side of the road a place drives on, from where it is.
//
// OSM states it on almost no way (`driving_side` belongs to the country), and a
// stop line, a bus lane or a kerb-side cycle lane drawn for the wrong side is a
// street nobody there has seen. The countries that drive on the left are few,
// so they are listed as boxes; where a box spills over a neighbour that drives
// on the right, the neighbour is cut back out.
//
// Coarse on purpose: a site within a few kilometres of such a border may get
// the other side's answer.
//
// PURE.

/** south, west, north, east. */
type Box = readonly [number, number, number, number]

const LEFT: readonly Box[] = [
  [49.8, -8.7, 61, 1.9], // Great Britain, Ireland
  [49.1, -2.75, 49.75, -2], // Channel Islands
  [35.7, 14.1, 36.1, 14.6], // Malta
  [34.5, 32.2, 35.75, 34.65], // Cyprus
  [24, 122.9, 45.6, 146], // Japan
  [22.1, 113.8, 22.57, 114.5], // Hong Kong
  [22.1, 113.52, 22.22, 113.6], // Macau
  [5.6, 97.3, 20.5, 105.7], // Thailand
  [-11, 95, 7.4, 141.02], // Malaysia, Singapore, Indonesia, Brunei
  [5.9, 68, 35.6, 97.4], // India, Sri Lanka, Nepal, Bhutan, Bangladesh
  [23.6, 60.8, 37.1, 77.9], // Pakistan
  [-0.8, 72.6, 7.2, 73.8], // Maldives
  [-12, 140.8, -0.7, 156], // Papua New Guinea
  [-44, 112.8, -9.9, 154], // Australia
  [-47.5, 166, -34, 179], // New Zealand
  [-20.8, 176.8, -12.4, 180], // Fiji
  [-35, 16.4, -22, 33], // South Africa, Botswana, Namibia's south, Eswatini, Lesotho
  [-29, 11.7, -17, 25.3], // Namibia, Botswana
  [-22.5, 21.9, -8.2, 36], // Zambia, Zimbabwe, Malawi
  [-27, 30.2, -10.4, 40.9], // Mozambique
  [-11.8, 29.5, 4.7, 41.95], // Tanzania, Kenya, Uganda
  [-20.6, 57.2, -19.9, 63.6], // Mauritius
  [17.6, -78.5, 18.6, -76.1], // Jamaica
  [20.9, -79.4, 27.3, -72.7], // Bahamas
  [10, -61.95, 13.4, -59.4], // Trinidad and Tobago, Barbados, Grenada, St Vincent
  [1.1, -61.4, 8.6, -57.2], // Guyana
  [1.8, -58.1, 6.1, -53.95], // Suriname
]

const RIGHT: readonly Box[] = [
  [49.8, -2.2, 50.05, 1.9], // the French coast across the Channel
  [50, 1.45, 51.05, 1.9], // Calais, Boulogne
  [35, 123, 38.7, 129.6], // South Korea
  [38, 122.9, 43.5, 131], // North Korea, China
  [42, 129, 45.6, 136.5], // Russia's far east
  [43.8, 145.3, 45.6, 146], // Kunashir
  [24, 117, 26, 122.2], // Taiwan
  [27.5, 78.95, 35.6, 97.4], // Tibet, minus what the next list gives back
  [9.6, 97.4, 28.5, 98.6], // Myanmar
  [13.9, 100.9, 22.6, 105.7], // Laos
  [10.3, 102.4, 14.7, 105.7], // Cambodia
  [4.6, 105.6, 7.4, 109], // the sea off Vietnam
  [5, 117.2, 7.4, 126.7], // Philippines
  [15.8, 92.2, 28.5, 97.4], // Myanmar's west
  [29.3, 60.8, 37.1, 66.3], // Iran, Afghanistan
  [31.4, 66.3, 37.1, 69.3], // Afghanistan's south east
  [-4.5, 29, 0.0, 30.45], // Rwanda, Burundi
  [-13.45, 21.9, -8.2, 28.4], // Congo's south
  [-18, 11.7, -8.2, 21.9], // Angola
]

/** Boxes inside a RIGHT one that still drive on the left. */
const LEFT_AGAIN: readonly Box[] = [
  [26.3, 80.1, 28.9, 88.2], // Nepal
  [26.7, 88.7, 28.2, 92.1], // Bhutan
  [20.7, 88, 26.6, 92.6], // Bangladesh
  [22, 91.2, 28.2, 94.6], // India's north east
  [28.5, 77, 31.4, 80.4], // Uttarakhand
  [32.6, 77, 35, 78.95], // Ladakh
  [-13.9, 27.2, -12, 28.9], // Zambia's copperbelt
  [24, 122.9, 31, 131], // Ryukyu
  [29.9, 66.3, 31.4, 67.2], // Quetta
]

const within = (lat: number, lon: number) => (b: Box): boolean =>
  lat >= b[0] && lat <= b[2] && lon >= b[1] && lon <= b[3]

export function drivesOnLeft(lat: number, lon: number): boolean {
  const here = within(lat, lon)
  if (LEFT_AGAIN.some(here)) return true
  return LEFT.some(here) && !RIGHT.some(here)
}
