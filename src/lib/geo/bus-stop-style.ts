// ─── bus-stop-style ───────────────────────────────────────────────────────────
// WHAT A BUS STOP USUALLY LOOKS LIKE, COUNTRY BY COUNTRY.
//
// Only the form: whether there is a shelter, a bench or a number is the
// survey's. No operator's sign or colour, on purpose (see entrance-style).

/** What is painted where the bus stops, when it does not stop in a bus lane. */
export type StopPaint =
  /** Yellow box with broken edges and the word. */
  | 'box'
  /** The British cage: thick yellow edges and the words at the kerb. */
  | 'cage'
  /** White box and its word, down the lane. */
  | 'japan'
  /** Zigzag along the kerb, white. */
  | 'zigzag-white'
  | 'none'

export interface BusStopConvention {
  form: 'europe' | 'japan'
  paint: StopPaint
  /** A zigzag at the kerb where the bus stops in its own lane. */
  laneZigzag: boolean
  /** The word in a bus lane, one sign under the other as the driver reads it. */
  laneWord: string
  tactile: 'yellow' | 'grey'
}

type Box = readonly [south: number, west: number, north: number, east: number]
const within = (lat: number, lon: number, boxes: readonly Box[]): boolean =>
  boxes.some((b) => lat >= b[0] && lat <= b[2] && lon >= b[1] && lon <= b[3])

// Rough, as in driving-side: a few kilometres over a border get the neighbour's.
const JAPAN: readonly Box[] = [[24, 122.9, 46, 146]]
const BRITAIN: readonly Box[] = [[49.9, -8.2, 60.9, 1.8], [51.3, -10.7, 55.5, -5.3]]
const GERMAN: readonly Box[] = [[47.3, 5.9, 55.1, 15.05], [46.4, 9.5, 49.0, 17.1]]
const EUROPE: readonly Box[] = [[34.5, -11, 71.5, 32]]
const AMERICAS: readonly Box[] = [[-56, -170, 72, -34]]

export function busStopConvention(lat: number, lon: number): BusStopConvention {
  if (within(lat, lon, JAPAN)) return { form: 'japan', paint: 'japan', laneZigzag: false, laneWord: 'バス専用', tactile: 'yellow' }
  const europe = { form: 'europe', laneZigzag: true, laneWord: 'BUS', tactile: 'grey' } as const
  if (within(lat, lon, BRITAIN)) return { ...europe, paint: 'cage', laneZigzag: false }
  if (within(lat, lon, GERMAN)) return { ...europe, paint: 'zigzag-white', laneZigzag: false }
  if (within(lat, lon, EUROPE)) return { ...europe, paint: 'box' }
  if (within(lat, lon, AMERICAS)) return { ...europe, paint: 'none', laneZigzag: false, tactile: 'yellow' }
  return { ...europe, paint: 'box', laneZigzag: false, tactile: 'yellow' }
}
