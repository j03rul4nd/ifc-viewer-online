// ─── lift-types ───────────────────────────────────────────────────────────────
// What kind of machine a mapped lift is, and the sizes that go with it.
//
// OpenStreetMap says little: the kind (`aerialway`), and in good resorts the seats,
// the people per hour, the ride time and whether the grips let go of the rope
// (`aerialway:detachable`). The rest follows from what such machines are built like,
// so every size here is an ESTIMATE; where the map gives a figure, it is used.
//
// Pure: no three.js.

import { lineLengthM, type SkiLift } from './ski-data'

/**
 * `tricable`: big cabins on wheels over fixed ropes (bi- and tri-cable gondolas);
 * `tram`: a cable car, two cabins that go to and fro; `pulsed`: a gondola whose cabins
 * travel in small groups; `chair-fixed` never lets go of its rope, `chair` does.
 */
export type LiftType =
  | 'gondola' | 'pulsed' | 'tricable' | 'tram' | 'goods'
  | 'chair' | 'chair-fixed' | 'mixed'
  | 'tbar' | 'jbar' | 'platter' | 'rope' | 'carpet'

export type TowerStyle = 'tube' | 'lattice' | 'post'

export interface LiftSpec {
  type: LiftType
  /** Seats or places of one vehicle. */
  seats: number
  bubble: boolean
  /** A carpet under a gallery. */
  covered: boolean
  /** Between the rope going up and the one coming down, metres. */
  trackM: number
  /** Rope over the ground at a tower, before the relief asks for more. */
  pylonM: number
  tallestM: number
  stationM: number
  /** Between towers where the map has none. */
  pylonEveryM: number
  speedMps: number
  /** Between two vehicles; 0 = none are drawn. For `pulsed`, between two groups. */
  spacingM: number
  /** Vehicles in one group. */
  group: number
  clearanceM: number
  tower: TowerStyle
  towerRadiusM: number
}

type SpecInput = Pick<SkiLift, 'kind'> & Partial<SkiLift>

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v))

/** The speed the map gives: length over ride time, when the two make sense together. */
function mappedSpeed(l: SpecInput, lo: number, hi: number): number | null {
  if (!l.durationMin || !l.line || l.durationMin <= 0) return null
  const v = lineLengthM(l.line) / (l.durationMin * 60)
  return v >= lo && v <= hi ? v : null
}

export function liftType(l: SpecInput): LiftType {
  const seats = l.occupancy ?? null
  switch (l.kind) {
    case 'cable_car': return 'tram'
    case 'funitel': return 'tricable'
    case 'goods': return 'goods'
    case 'mixed_lift': return 'mixed'
    case 'gondola': {
      // Nothing with one rope carries more than 16 in a cabin.
      if (seats !== null && seats > 16) return 'tricable'
      // So few people per hour that single cabins would be a quarter of a kilometre apart: they run in groups.
      if (l.capacity && seats && l.capacity > 60 && (6 * 3600 * seats) / l.capacity > 260) return 'pulsed'
      return 'gondola'
    }
    case 'chair_lift': {
      if (l.detachable != null) return l.detachable ? 'chair' : 'chair-fixed'
      if (l.bubble || (seats !== null && seats >= 6)) return 'chair'
      if (seats !== null && seats <= 3) return 'chair-fixed'
      // A fixed grip is loaded at 2.5 m/s; anything quicker lets go in the station.
      const v = mappedSpeed(l, 1, 7)
      if (v !== null) return v > 3.2 ? 'chair' : 'chair-fixed'
      return seats !== null && l.line && lineLengthM(l.line) > 1100 ? 'chair' : 'chair-fixed'
    }
    case 'magic_carpet': return 'carpet'
    case 'rope_tow': return 'rope'
    case 't-bar': return 'tbar'
    case 'j-bar': return 'jbar'
    default: return 'platter'
  }
}

const SIZES: Record<LiftType, Omit<LiftSpec, 'type' | 'seats' | 'bubble' | 'covered' | 'group'> & { seats: number; range: [number, number]; speeds: [number, number] }> = {
  gondola: { seats: 8, trackM: 6.2, pylonM: 14, tallestM: 62, stationM: 4.2, pylonEveryM: 190, speedMps: 6, spacingM: 65, range: [28, 170], speeds: [3, 7.5], clearanceM: 7.5, tower: 'tube', towerRadiusM: 0.62 },
  pulsed: { seats: 8, trackM: 5.6, pylonM: 13, tallestM: 62, stationM: 4.2, pylonEveryM: 190, speedMps: 5, spacingM: 420, range: [220, 900], speeds: [2, 7], clearanceM: 7.5, tower: 'tube', towerRadiusM: 0.55 },
  tricable: { seats: 28, trackM: 9.6, pylonM: 36, tallestM: 85, stationM: 7.4, pylonEveryM: 700, speedMps: 7.5, spacingM: 220, range: [120, 600], speeds: [4, 9], clearanceM: 13, tower: 'lattice', towerRadiusM: 4.6 },
  tram: { seats: 60, trackM: 9.5, pylonM: 30, tallestM: 95, stationM: 8, pylonEveryM: 900, speedMps: 9, spacingM: -1, range: [-1, -1], speeds: [3, 12], clearanceM: 14, tower: 'lattice', towerRadiusM: 4 },
  goods: { seats: 4, trackM: 2.6, pylonM: 9, tallestM: 40, stationM: 3, pylonEveryM: 320, speedMps: 3, spacingM: -1, range: [-1, -1], speeds: [1, 5], clearanceM: 5, tower: 'lattice', towerRadiusM: 0.9 },
  chair: { seats: 4, trackM: 5.8, pylonM: 10.5, tallestM: 32, stationM: 3.72, pylonEveryM: 120, speedMps: 5, spacingM: 30, range: [16, 62], speeds: [3.2, 6.5], clearanceM: 6.5, tower: 'tube', towerRadiusM: 0.46 },
  'chair-fixed': { seats: 3, trackM: 4.6, pylonM: 9, tallestM: 28, stationM: 3.7, pylonEveryM: 95, speedMps: 2.4, spacingM: 15, range: [9, 30], speeds: [1.2, 3.2], clearanceM: 6, tower: 'tube', towerRadiusM: 0.36 },
  mixed: { seats: 6, trackM: 6.2, pylonM: 13, tallestM: 50, stationM: 4.2, pylonEveryM: 150, speedMps: 5, spacingM: 34, range: [18, 90], speeds: [3, 6.5], clearanceM: 7.5, tower: 'tube', towerRadiusM: 0.55 },
  tbar: { seats: 2, trackM: 2.9, pylonM: 7.4, tallestM: 13, stationM: 4.2, pylonEveryM: 85, speedMps: 2.8, spacingM: 18, range: [10, 34], speeds: [1.5, 4], clearanceM: 5, tower: 'post', towerRadiusM: 0.24 },
  jbar: { seats: 1, trackM: 2.2, pylonM: 6.6, tallestM: 12, stationM: 3.8, pylonEveryM: 70, speedMps: 2.4, spacingM: 13, range: [8, 26], speeds: [1.2, 4], clearanceM: 4.4, tower: 'post', towerRadiusM: 0.2 },
  platter: { seats: 1, trackM: 1.9, pylonM: 6, tallestM: 12, stationM: 3.4, pylonEveryM: 70, speedMps: 2.8, spacingM: 14, range: [8, 30], speeds: [1.2, 4.5], clearanceM: 4, tower: 'post', towerRadiusM: 0.17 },
  rope: { seats: 1, trackM: 1.2, pylonM: 1.15, tallestM: 3, stationM: 1.05, pylonEveryM: 34, speedMps: 1.5, spacingM: 6, range: [4, 10], speeds: [0.5, 3], clearanceM: 0.75, tower: 'post', towerRadiusM: 0.06 },
  carpet: { seats: 1, trackM: 0, pylonM: 0, tallestM: 0, stationM: 0, pylonEveryM: 0, speedMps: 0, spacingM: 0, range: [0, 0], speeds: [0, 0], clearanceM: 0, tower: 'post', towerRadiusM: 0 },
}

/** Everything a builder needs to know of one lift. */
export function liftSpec(l: SpecInput): LiftSpec {
  const type = liftType(l)
  const { range, speeds, seats: usual, ...size } = SIZES[type]
  const chair = type === 'chair' || type === 'chair-fixed'
  const seats = Math.max(1, Math.round(l.occupancy ?? usual))
  const speedMps = mappedSpeed(l, speeds[0], speeds[1]) ?? size.speedMps
  const group = type === 'pulsed' ? 4 : 1
  let spacingM = size.spacingM
  // People per hour over places gives the seconds between two vehicles, and the speed the metres.
  // A figure no larger than one cabin is a mistake in the map (`capacity=10`).
  if (spacingM > 0 && l.capacity && l.capacity > 60) spacingM = clamp((speedMps * 3600 * seats * group) / l.capacity, range[0], range[1])
  return {
    ...size, type, speedMps, spacingM, group,
    seats: chair ? clamp(seats, 1, 8) : seats,
    bubble: l.bubble === true, covered: l.covered === true,
    // A wider chair needs its ropes further apart.
    trackM: chair ? size.trackM + (clamp(seats, 2, 8) - (type === 'chair' ? 4 : 3)) * 0.45 : size.trackM,
  }
}

/** Cabin across × high × along, metres: 0.36 m² a seat, 0.21 m² for who stands. */
export function cabinSize(spec: Pick<LiftSpec, 'type' | 'seats'>): { w: number; h: number; d: number } {
  if (spec.type === 'goods') return { w: 1.3, h: 1.1, d: 2.1 }
  if (spec.type === 'tram') {
    const w = clamp(Math.sqrt((spec.seats * 0.21) / 2.1), 1.35, 3.6)
    return { w, h: spec.seats > 25 ? 2.9 : 2.4, d: clamp((spec.seats * 0.21) / w, 1.6, 9) }
  }
  if (spec.type === 'tricable') return { w: 2.45, h: 2.75, d: clamp((spec.seats * 0.36) / 2.45, 2.6, 5.2) }
  const k = clamp(Math.sqrt((spec.seats * 0.42 + 0.6) / 4), 0.78, 1.22)
  return { w: 1.98 * k, h: 2.25, d: 2.1 * k }
}
