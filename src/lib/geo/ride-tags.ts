// ─── ride-tags ────────────────────────────────────────────────────────────────
// What the map says about the rides of a park: the track of a roller coaster, a water slide,
// a big wheel, a carousel, a drop tower. A track is an open line with a layer and little else:
// how high it goes is worked out (ride-circuit), and said to be so.
//
// `attraction` is on whatever people queue for, a whole show hall or a goat pen included:
// only the kinds whose shape follows from the word are drawn; the others stay what they were.
//
// PURE: tags in, a few words out.

export type RideForm =
  /** Lines. `flume`: boats in a trough; `sledge`: a rail or a trough down a hillside. */
  | 'coaster' | 'monorail' | 'flume' | 'sledge' | 'slide'
  /** The building a track runs through, and the one slides start from. */
  | 'station' | 'slideTower'
  | 'wheel' | 'carousel' | 'drop' | 'swing' | 'ship' | 'bumper'
  /** A round ride of a kind nobody said: its deck and its canopy, and nothing on it. */
  | 'round'

export type RideTone = readonly [number, number, number]

export interface RideTags {
  form: RideForm
  /** As mapped; undefined where nobody said. */
  layer?: number
  tunnel?: boolean
  /** A roof over it, or a tube round it. */
  covered?: boolean
  /** Said to be of wood, or of steel. */
  wood?: boolean
  /** Its track is a station by its own tag. */
  stop?: boolean
  /** Its colour as mapped, linear and no brighter than paint in the open. */
  tone?: RideTone
  slide?: 'body' | 'speed' | 'racer' | 'raft'
  levels?: number
  /** Which way riders go: against the line. */
  back?: boolean
  /** A station of a train round the park, not of a coaster. */
  train?: boolean
  /** A station inside a hall that keeps its walls. */
  hall?: boolean
  /** Highest point as worked out, metres: filled in by ride-layer, for the panel. */
  solvedM?: number
}

export const RIDE_LINES: ReadonlySet<RideForm> = new Set<RideForm>(['coaster', 'monorail', 'flume', 'sledge', 'slide'])

const NAMED: Record<string, RideTone> = {
  red: [0.42, 0.045, 0.035], blue: [0.035, 0.13, 0.36], green: [0.05, 0.22, 0.09], yellow: [0.60, 0.40, 0.05], orange: [0.56, 0.20, 0.04], purple: [0.16, 0.05, 0.24], violet: [0.16, 0.05, 0.24],
  pink: [0.52, 0.16, 0.25], white: [0.66, 0.66, 0.64], black: [0.035, 0.036, 0.04], grey: [0.28, 0.29, 0.30], gray: [0.28, 0.29, 0.30], silver: [0.42, 0.43, 0.44], brown: [0.16, 0.085, 0.045], turquoise: [0.04, 0.30, 0.31], cyan: [0.05, 0.32, 0.40], beige: [0.52, 0.45, 0.33],
}

/** A mapped colour as paint: linear, never pure. */
export function rideTone(raw: string | undefined): RideTone | undefined {
  const s = (raw ?? '').trim().toLowerCase().split(/[;,/ ]/)[0]
  if (NAMED[s]) return NAMED[s]
  const m = /^#?([0-9a-f]{6})$/.exec(s)
  if (!m) return undefined
  const v = [0, 2, 4].map((i) => Math.pow(parseInt(m[1].slice(i, i + 2), 16) / 255, 2.2))
  const mean = (v[0] + v[1] + v[2]) / 3
  return v.map((c) => Math.min(0.68, 0.03 + (mean + (c - mean) * 0.85) * 0.75)) as unknown as RideTone
}

const yes = (v: string | undefined): boolean => v !== undefined && v !== 'no'
const FORM: Record<string, RideForm> = {
  big_wheel: 'wheel', ferris_wheel: 'wheel', carousel: 'carousel', drop_tower: 'drop', swing_carousel: 'swing', pirate_ship: 'ship', bumper_car: 'bumper', bumper_cars: 'bumper',
}

/** What of the park an element is, or null. A building that rides run through is found by `rideHouses`. */
export function rideTagsOf(t: Record<string, string>, type: string): RideTags | null {
  const kind = t['attraction'] ?? '', track = t['roller_coaster'] ?? ''
  if ((!kind && !track) || type === 'relation' || yes(t['abandoned']) || yes(t['demolished']) || yes(t['disused']) || t['indoor'] === 'yes') return null
  const layer = parseFloat(t['layer'] ?? ''), levels = parseFloat(t['building:levels'] ?? '')
  const built = yes(t['building']), stuff = `${t['material'] ?? ''} ${t['structure'] ?? ''} ${t['roller_coaster:type'] ?? ''} ${t['roller_coaster:material'] ?? ''}`.toLowerCase()
  const more = {
    layer: Number.isFinite(layer) ? layer : undefined, levels: levels > 0 ? levels : undefined, tunnel: yes(t['tunnel']) || undefined, covered: yes(t['covered']) || undefined,
    wood: /wood/.test(stuff) ? true : /steel|metal/.test(stuff) ? false : undefined, tone: rideTone(t['colour']), back: t['oneway'] === '-1' || undefined,
  }
  if (type === 'way' && !built) {
    if (track === 'track' || track === 'station') return { form: 'coaster', stop: track === 'station' || undefined, ...more }
    if (track) return null
    if (kind === 'water_slide') {
      const s = t['water_slide'] ?? ''
      return { form: 'slide', ...more, slide: /speed|free_?fall|kamikaze/.test(s) ? 'speed' : /racer|multi/.test(s) ? 'racer' : /raft|family|tube|bowl/.test(s) ? 'raft' : s ? 'body' : undefined }
    }
    if (kind === 'summer_toboggan' || kind === 'alpine_coaster') return { form: 'sledge', ...more }
    if (kind === 'log_flume') return { form: 'flume', ...more }
    if (kind === 'roller_coaster' && t['area'] !== 'yes') return { form: 'coaster', ...more }
  }
  const form = FORM[kind]
  if (!form) return null
  // A bumper-car hall mapped as a building keeps its walls: there is one round it.
  return form === 'bumper' && built ? null : { form, ...more }
}

/** Highest point as tagged, metres. On a track `maxheight` is no limit to anybody: it is how high it goes. */
export function rideHeightM(t: Record<string, string>): number | undefined {
  const v = parseFloat((t['height'] ?? (t['roller_coaster'] ? t['maxheight'] ?? '' : '')).replace(',', '.'))
  return v > 1 && v < 200 ? v : undefined
}

interface El { type?: string; id?: number; tags?: Record<string, string>; geometry?: Array<{ lat: number; lon: number } | null> }
interface P { x: number; y: number }

const insideOf = (p: P, r: ReadonlyArray<P>): boolean => {
  let on = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i].y > p.y) !== (r[j].y > p.y) && p.x < ((r[j].x - r[i].x) * (p.y - r[i].y)) / (r[j].y - r[i].y) + r[i].x) on = !on
  return on
}

/** A track is in a house along this much of it at least, metres. */
const THROUGH_M = 7
/** Larger than this it is a hall with more in it than a station, m². */
const HALL_M2 = 1200

/**
 * The buildings that are part of a ride: the one a track runs through and that is itself
 * tagged as the ride, and the one slides start in. By element id; empty where nothing rides.
 */
export function rideHouses(elements: ReadonlyArray<unknown>): Map<number, RideTags> {
  const out = new Map<number, RideTags>(), tracks: P[][] = [], starts: P[] = [], rounds: El[] = []
  const ways = (elements as El[]).filter((e) => e?.type === 'way' && e.tags && e.geometry)
  const lines = ways.map((el) => ({ el, ride: rideTagsOf(el.tags!, 'way') })).filter((w) => w.ride && RIDE_LINES.has(w.ride.form) && !(w.ride.stop && isRing(w.el)))
  const any = ways.find((e) => e.tags!['attraction'] || e.tags!['roller_coaster'])
  if (!any && lines.length === 0) return out
  const o = (lines[0]?.el ?? any!).geometry!.find((p) => p)!, kx = 111_320 * Math.cos((o.lat * Math.PI) / 180), ky = 110_574
  const flat = (el: El): P[] => (el.geometry ?? []).filter((p): p is { lat: number; lon: number } => !!p).map((p) => ({ x: (p.lon - o.lon) * kx, y: (p.lat - o.lat) * ky }))
  const ends = new Set<string>(), key = (p: P): string => `${p.x.toFixed(1)},${p.y.toFixed(1)}`
  for (const { el, ride } of lines) if (ride!.form === 'slide') { const l = flat(el); if (l.length > 1) ends.add(key(ride!.back ? l[0] : l[l.length - 1])) }
  for (const { el, ride } of lines) {
    const l = flat(el)
    if (l.length < 2) continue
    if (ride!.form !== 'slide') tracks.push(l)
    else { const s = ride!.back ? l[l.length - 1] : l[0]; if (!ends.has(key(s))) starts.push(s) }
  }
  for (const el of ways) {
    const t = el.tags!, stop = t['roller_coaster'] === 'station' && isRing(el)
    if (!yes(t['building']) && !stop) continue
    const kind = stop ? 'roller_coaster' : t['attraction'] ?? ''
    if (kind === 'amusement_ride' || kind === 'kiddie_ride' || kind === 'yes') { rounds.push(el); if (starts.length === 0) continue }
    if (starts.length === 0 && !/^(roller_coaster|train|log_flume)$/.test(kind)) continue
    const r = flat(el)
    if (r.length < 4) continue
    const levels = parseFloat(t['building:levels'] ?? ''), layer = parseFloat(t['layer'] ?? '')
    const more = { levels: levels > 0 ? levels : undefined, layer: Number.isFinite(layer) ? layer : undefined }
    if (/^(roller_coaster|train|log_flume)$/.test(kind)) {
      let in_ = 0
      for (const l of tracks) for (let i = 1; i < l.length; i++) {
        const a = l[i - 1], b = l[i], d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(d))
        for (let k = 0; k < n; k++) if (insideOf({ x: a.x + ((b.x - a.x) * (k + 0.5)) / n, y: a.y + ((b.y - a.y) * (k + 0.5)) / n }, r)) in_ += d / n
      }
      if (in_ > THROUGH_M) out.set(el.id!, { form: 'station', ...more, train: kind === 'train' || undefined, hall: areaOf(r) > HALL_M2 || undefined })
      continue
    }
    if (areaOf(r) < 420 && !t['amenity'] && !t['shop'] && starts.some((s) => insideOf(s, r) || r.some((p, i) => i > 0 && off(s, r[i - 1], p) < 0.4))) out.set(el.id!, { form: 'slideTower', ...more })
  }
  for (const el of rounds) {
    const r = flat(el), a = areaOf(r), round = (Math.PI * 4 * a) / Math.max(1e-6, r.reduce((s, p, i) => s + (i ? Math.hypot(p.x - r[i - 1].x, p.y - r[i - 1].y) : 0), 0)) ** 2
    if (!out.has(el.id!) && r.length > 8 && round > 0.95 && a > 40 && a < 450 && !el.tags!['height'] && !el.tags!['building:levels']) out.set(el.id!, { form: 'round' })
  }
  return out
}

/** Drawn round: `roller_coaster=station` is a piece of track, or the outline of its building. */
const isRing = (el: El): boolean => { const g = el.geometry ?? [], a = g[0], b = g[g.length - 1]; return g.length > 3 && !!a && !!b && a.lat === b.lat && a.lon === b.lon }

const off = (p: P, a: P, b: P): number => {
  const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y)
}
const areaOf = (r: ReadonlyArray<P>): number => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p.x * q.y - q.x * p.y }, 0)) / 2

/**
 * What of it the one query asks for: 71 pieces of track, 48 of slides and six open rides in the
 * largest park measured, none or two in a city. The rides that are buildings come with those.
 */
export function rideParts(b: string): string {
  return `way["roller_coaster"~"^(track|station)$"](${b});way["attraction"~"^(water_slide|log_flume|summer_toboggan|alpine_coaster|roller_coaster|big_wheel|carousel|drop_tower|swing_carousel|pirate_ship|bumper_car)$"](${b});`
    + `node["attraction"~"^(big_wheel|carousel|drop_tower|swing_carousel|pirate_ship)$"](${b});`
}
