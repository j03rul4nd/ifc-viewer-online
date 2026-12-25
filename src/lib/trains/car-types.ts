// ─── car-types ────────────────────────────────────────────────────────────────
// The kinds of train a map can tell apart, with the measures such trains
// typically have. None is a real series and none wears an operator's mark: what
// is known is the kind of railway (its tags and its name) and the colour of the
// line. A line that says nothing gets the plain commuter train.
//
// PURE. Metres over the top of the rails.

import type { Tone } from './solid'

export type CarKind = 'commuter' | 'private' | 'metro' | 'smallMetro' | 'highSpeed' | 'tram'

export interface CarSpec {
  kind: CarKind
  /** From the middle of one gap to the next; the body is shorter by `gap`. */
  pitch: number
  gap: number
  /** Half the width of the body. */
  half: number
  floor: number
  roof: number
  /** Middles of the doors, and the width of an opening. */
  doors: readonly number[]
  door: number
  doorH: number
  /** Pivot to pivot, and axle to axle in a bogie. */
  bogies: number
  axles: number
  wheel: number
  /** Gauge its bogies are drawn for; the track moves the wheels to its own. */
  gauge: number
  front: 'mask' | 'door' | 'wedge' | 'nose' | 'tram'
  /** Length of the front that is not saloon. */
  cab: number
  body: Tone
  /** Bare steel or aluminium, or paint. */
  metal: number
  seat: Tone
  /** Seats along the walls, or in rows across. */
  rows: boolean
  /** Top of the folded and of the raised collector is worked out from these: on the roof of a middle car, or none. */
  panto: boolean
}

const STEEL: Tone = [0.5, 0.51, 0.52]

export const CAR_SPECS: Readonly<Record<CarKind, CarSpec>> = {
  commuter: {
    kind: 'commuter', pitch: 20, gap: 0.5, half: 1.475, floor: 1.13, roof: 3.62, doors: [-7.2, -2.4, 2.4, 7.2], door: 1.3, doorH: 1.85,
    bogies: 13.8, axles: 2.1, wheel: 0.43, gauge: 1.067, front: 'mask', cab: 2.2, body: STEEL, metal: 1, seat: [0.13, 0.2, 0.16], rows: false, panto: true,
  },
  private: {
    kind: 'private', pitch: 20, gap: 0.5, half: 1.39, floor: 1.13, roof: 3.66, doors: [-7.2, -2.4, 2.4, 7.2], door: 1.3, doorH: 1.85,
    bogies: 13.8, axles: 2.1, wheel: 0.43, gauge: 1.067, front: 'door', cab: 2.1, body: [0.54, 0.52, 0.47], metal: 0.15, seat: [0.3, 0.09, 0.08], rows: false, panto: true,
  },
  metro: {
    kind: 'metro', pitch: 20, gap: 0.5, half: 1.4, floor: 1.1, roof: 3.58, doors: [-7.2, -2.4, 2.4, 7.2], door: 1.3, doorH: 1.85,
    bogies: 13.8, axles: 2.1, wheel: 0.43, gauge: 1.067, front: 'wedge', cab: 2.2, body: [0.6, 0.61, 0.615], metal: 0.85, seat: [0.1, 0.14, 0.28], rows: false, panto: true,
  },
  smallMetro: {
    kind: 'smallMetro', pitch: 16.6, gap: 0.45, half: 1.24, floor: 0.96, roof: 3.12, doors: [-5.35, 0, 5.35], door: 1.3, doorH: 1.78,
    bogies: 11, axles: 1.9, wheel: 0.33, gauge: 1.435, front: 'wedge', cab: 1.9, body: [0.61, 0.615, 0.62], metal: 0.85, seat: [0.24, 0.07, 0.16], rows: false, panto: true,
  },
  highSpeed: {
    kind: 'highSpeed', pitch: 25, gap: 0.5, half: 1.68, floor: 1.3, roof: 3.62, doors: [-10.6, 10.6], door: 0.9, doorH: 1.9,
    bogies: 17.5, axles: 2.5, wheel: 0.43, gauge: 1.435, front: 'nose', cab: 11.5, body: [0.58, 0.59, 0.6], metal: 0.1, seat: [0.11, 0.15, 0.27], rows: true, panto: true,
  },
  tram: {
    kind: 'tram', pitch: 13.4, gap: 0.6, half: 1.1, floor: 0.82, roof: 3.3, doors: [-0.6, 4.5], door: 1.05, doorH: 1.95,
    bogies: 6.4, axles: 1.6, wheel: 0.33, gauge: 1.372, front: 'tram', cab: 1.3, body: [0.66, 0.64, 0.58], metal: 0.15, seat: [0.12, 0.22, 0.2], rows: false, panto: true,
  },
}

/** A private railway says so in the name of its line, as people there know it. */
const PRIVATE = /電鉄|電気鉄道|急行|東急|小田急|京王|西武|東武|京急|京成|相鉄|阪急|阪神|近鉄|南海|名鉄|西鉄/
const FAST = /新幹線|shinkansen|high.?speed|高铁|高速铁路|\bLGV\b|\bAVE\b/i

/** The kind of train of a track, from what the map says of it. */
export function carKindOf(t: { system?: string; line?: string; carM?: number; fast?: boolean }): CarKind {
  if (t.system === 'tram') return 'tram'
  if (t.carM !== undefined && t.carM < 18) return 'smallMetro'
  if (t.fast || (t.line && FAST.test(t.line))) return 'highSpeed'
  if (t.system === 'subway' || t.system === 'light_rail') return 'metro'
  return t.line && PRIVATE.test(t.line) ? 'private' : 'commuter'
}
