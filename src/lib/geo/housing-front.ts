// ─── housing-front ────────────────────────────────────────────────────────────
// What a block of flats shows on each of its sides, by the family it is of (housing-
// estates): the stairs with their half-landing windows over a porch and its letter boxes,
// balconies one flat screened from the next, access galleries with a row of doors, blinds
// at every height, awnings and terraces glazed in, washing, the outdoor units of the air
// conditioning; a blank gable, with the block's number where the map has one.
//
// The windows are the facade shader's, on the grid of house-relief, and every body here is
// a copy of the same box and the same balcony: no draw call of its own. All of it is an
// ESTIMATE seeded by the building's id, save the place of a mapped entrance.
//
// PURE: metres in, copies out.

import type { FacadeTypology } from './building-mesh'
import type { P2, RGB, Soup } from './building-soup'
import { hashId, variate } from './feature-variation'
import type { HousingFamily, HousingStyle } from './housing-estates'
import { GLASS, IRON, openingOf, SOLID, type Railing, type ReliefKit, type ReliefWall } from './house-relief'

/** Which side of the building a wall is. `court`: of a perimeter block, away from the street. `shut`: a neighbour stands against it. */
export type HousingSide = 'entry' | 'living' | 'gable' | 'court'

const FLAT_ROOF: RGB[] = [[0.58, 0.57, 0.55], [0.52, 0.52, 0.51], [0.62, 0.60, 0.56]]
const TILE_ROOF: RGB[] = [[0.55, 0.32, 0.25], [0.48, 0.29, 0.24], [0.42, 0.31, 0.27]]
const NO_LEAF: RGB = [0.6, 0.6, 0.58]
/** Pattern 4 of the facade shader: a framed window in a wall of concrete panels, one to a bay and a storey. */
const PANELS = 4
/** And in plain render, with no stone at its foot. */
const RENDER = 5
const FACES: Record<HousingFamily, FacadeTypology> = {
  'bloc-es': {
    palette: [[0.82, 0.78, 0.69], [0.78, 0.74, 0.66], [0.84, 0.81, 0.75], [0.76, 0.68, 0.57], [0.74, 0.73, 0.70]],
    roofTones: [[0.60, 0.40, 0.31], [0.60, 0.58, 0.54], [0.56, 0.42, 0.34]], shutterTone: [0.70, 0.68, 0.62], groundFloorM: 3.2, storeyM: 2.75, bayM: 2.65, windowWidthM: 1.35, balconyProbability: 1, rhythms: [PANELS],
  },
  comunidad: {
    palette: [[0.62, 0.37, 0.28], [0.84, 0.82, 0.77], [0.74, 0.62, 0.48], [0.55, 0.34, 0.27], [0.80, 0.78, 0.73], [0.70, 0.48, 0.36], [0.66, 0.65, 0.63]],
    roofTones: FLAT_ROOF, shutterTone: [0.72, 0.71, 0.68], groundFloorM: 3.2, storeyM: 2.9, bayM: 2.8, windowWidthM: 1.5, balconyProbability: 1, rhythms: [RENDER],
  },
  danchi: {
    palette: [[0.86, 0.84, 0.78], [0.82, 0.80, 0.75], [0.88, 0.87, 0.84], [0.80, 0.75, 0.67]],
    roofTones: FLAT_ROOF, shutterTone: NO_LEAF, groundFloorM: 3.0, storeyM: 2.7, bayM: 2.9, windowWidthM: 1.6, balconyProbability: 1, rhythms: [2],
  },
  mansion: {
    palette: [[0.86, 0.84, 0.79], [0.56, 0.42, 0.34], [0.78, 0.72, 0.62], [0.68, 0.67, 0.65], [0.88, 0.87, 0.85], [0.66, 0.52, 0.43], [0.46, 0.45, 0.45], [0.80, 0.78, 0.75]],
    roofTones: FLAT_ROOF, shutterTone: NO_LEAF, groundFloorM: 3.2, storeyM: 2.85, bayM: 2.9, windowWidthM: 1.7, balconyProbability: 1, rhythms: [6],
  },
  platte: {
    palette: [[0.80, 0.79, 0.76], [0.84, 0.80, 0.68], [0.76, 0.78, 0.74], [0.86, 0.84, 0.80], [0.82, 0.73, 0.63]],
    roofTones: FLAT_ROOF, shutterTone: NO_LEAF, groundFloorM: 3.2, storeyM: 2.8, bayM: 3.0, windowWidthM: 1.55, balconyProbability: 1, rhythms: [PANELS],
  },
  zeile: {
    palette: [[0.86, 0.82, 0.70], [0.85, 0.84, 0.80], [0.80, 0.76, 0.68], [0.84, 0.76, 0.60], [0.77, 0.79, 0.73]],
    roofTones: TILE_ROOF, shutterTone: NO_LEAF, groundFloorM: 3.1, storeyM: 2.75, bayM: 3.1, windowWidthM: 1.5, balconyProbability: 1, rhythms: [RENDER],
  },
  siedlung: {
    palette: [[0.86, 0.83, 0.75], [0.84, 0.70, 0.46], [0.66, 0.38, 0.29], [0.87, 0.85, 0.80], [0.62, 0.66, 0.68]],
    roofTones: FLAT_ROOF, shutterTone: NO_LEAF, groundFloorM: 3.0, storeyM: 2.85, bayM: 2.9, windowWidthM: 1.4, balconyProbability: 1, rhythms: [RENDER],
  },
  blockrand: {
    palette: [[0.84, 0.79, 0.68], [0.80, 0.74, 0.62], [0.86, 0.84, 0.79], [0.78, 0.68, 0.56], [0.82, 0.70, 0.60], [0.72, 0.72, 0.68], [0.86, 0.79, 0.60]],
    roofTones: TILE_ROOF, shutterTone: [0.30, 0.33, 0.31], groundFloorM: 3.2, storeyM: 3.35, bayM: 2.55, windowWidthM: 1.18, balconyProbability: 0, rhythms: [3, 3, 1],
  },
  reihe: {
    palette: [[0.86, 0.84, 0.78], [0.84, 0.77, 0.62], [0.78, 0.66, 0.54], [0.70, 0.45, 0.36], [0.82, 0.81, 0.78]],
    roofTones: TILE_ROOF, shutterTone: NO_LEAF, groundFloorM: 2.9, storeyM: 2.7, bayM: 2.9, windowWidthM: 1.4, balconyProbability: 0, rhythms: [RENDER],
  },
}
/** The same block over shops: the shader puts a shop window in every bay of a ground floor this high. */
const SHOPS: FacadeTypology = { ...FACES.blockrand, groundFloorM: 4.1, bayM: 2.85 }
export const housingTypology = (h: HousingStyle): FacadeTypology => (h.shops ? SHOPS : FACES[h.family])
/** Behind the shops the yard has windows. */
export const YARD_GROUND_M = 3.2
/** What covers a flat deck; `roofTones` are tiles where the family has them. */
export const flatDeck = (h: HousingStyle): ReadonlyArray<RGB> => (h.family === 'bloc-es' ? FACES['bloc-es'].roofTones : FLAT_ROOF)

/** Slabs whose pieces were built as one: tones and balconies go by the slab, not by the piece. */
export const oneSlab = (h: HousingStyle): boolean => h.family !== 'blockrand'

export function housingSide(h: HousingStyle, n: P2, lenM: number, street: boolean): HousingSide {
  if (h.family === 'blockrand') return street ? 'entry' : 'court'
  const k = n.x * h.face.x + n.y * h.face.y
  // Balconies to the street; behind them the gallery with the doors, where it is wide enough for one.
  if (h.family === 'mansion') return k > 0.72 ? 'living' : k < -0.72 && lenM > 7 ? 'entry' : k < -0.72 || lenM > 8 || (street && lenM > 4.5) ? 'court' : 'gable'
  // All round: these have rooms on every side, the garden's as good as the street's.
  if (h.family === 'comunidad') return h.piece || lenM < 5.4 ? 'gable' : k > 0.72 ? 'entry' : 'living'
  if (h.piece) return k > 0.72 ? 'entry' : 'gable'
  if (k > 0.72) return 'entry'
  if (k < -0.72 || h.tower) return 'living'
  // An estate of the twenties turns its corners with windows; everybody else's ends are blank.
  return h.family === 'siedlung' && lenM > 18 ? 'living' : 'gable'
}

const mul = (c: RGB, k: number): RGB => [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)]
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
const WHITE: RGB = [0.70, 0.69, 0.66], DARK: RGB = [0.035, 0.04, 0.046], METAL: RGB = [0.44, 0.45, 0.46], CONCRETE: RGB = [0.46, 0.45, 0.43], UNIT: RGB = [0.60, 0.60, 0.58]
const BRICK: RGB = [0.27, 0.115, 0.075], LEAF: RGB = [0.07, 0.135, 0.045]
const CLOTHS: RGB[] = [[0.74, 0.74, 0.72], [0.12, 0.2, 0.36], [0.55, 0.14, 0.12], [0.62, 0.58, 0.46], [0.2, 0.22, 0.24], [0.42, 0.55, 0.62], [0.70, 0.56, 0.30]]
/** What an awning is made of: green, green striped away to one tone, ochre, rust, cream. */
const AWNINGS: RGB[] = [[0.045, 0.17, 0.10], [0.06, 0.20, 0.13], [0.52, 0.30, 0.09], [0.36, 0.09, 0.06], [0.58, 0.53, 0.42]]
const BLINDS: RGB[] = [[0.64, 0.62, 0.56], [0.52, 0.48, 0.40], [0.66, 0.65, 0.62], [0.20, 0.13, 0.08]]
const ACCENT: RGB[] = [[0.42, 0.12, 0.08], [0.10, 0.20, 0.34], [0.52, 0.34, 0.09], [0.14, 0.27, 0.17], [0.30, 0.30, 0.31]]
const DOORS: RGB[] = [[0.045, 0.07, 0.05], [0.16, 0.028, 0.026], [0.03, 0.06, 0.13], [0.19, 0.11, 0.06], [0.24, 0.16, 0.05]]
const GALLERY_DOORS: RGB[] = [[0.10, 0.17, 0.20], [0.26, 0.17, 0.10], [0.13, 0.20, 0.15], [0.36, 0.35, 0.32]]

/** One stretch of wall of a block of flats. `doors`: metres from its first corner. */
export function housingFront(kit: ReliefKit, w: ReliefWall, h: HousingStyle, side: HousingSide, doors: ReadonlyArray<number>): void {
  const dx = w.b.x - w.a.x, dy = w.b.y - w.a.y, len = Math.hypot(dx, dy)
  if (len < 0.3) return
  const u: P2 = { x: dx / len, y: dy / len }, n: P2 = { x: u.y, y: -u.x }, f = h.family
  const at = (along: number, out: number): P2 => ({ x: w.a.x + u.x * along + n.x * out, y: w.a.y + u.y * along + n.y * out })
  const all = hashId(`${h.slab}#hsg`), pale = mix(mul(w.wall, 1.14), WHITE, 0.3), low = mul(w.wall, 0.72)
  const dice = (c: number): number => variate(w.seed, c), bay = w.bayM
  const bays = Math.max(1, Math.round(w.lengthM / bay)), storeys = Math.max(0, Math.round((w.topM - 0.98 - w.groundM) / w.storeyM)), top = w.topM - 1.1
  /** 0 to 999, one for every window of the front. */
  const base = hashId(w.seed), roll = (k: number, j: number): number => { let v = (base ^ Math.imul(k + 11, 0x9e3779b1) ^ Math.imul(j + 3 + Math.round(w.a.x), 0x85ebca6b)) >>> 0; v = Math.imul(v ^ (v >>> 15), 0x2c1b3c6d) >>> 0; return ((v ^ (v >>> 13)) >>> 0) % 1000 }
  const mid = (j: number): number => (j + 0.5) * bay - w.u0
  // Where the run goes on round a slight bend, a bay may lie over it: it belongs to the side its axis is on.
  const on0 = w.u0 > 0.05, on1 = w.u0 + len < w.lengthM - 0.05
  const whole = (j: number): boolean => mid(j) - (on0 ? 0 : bay / 2) > -0.05 && mid(j) + (on1 ? 0 : bay / 2) < len + (on1 ? -0.05 : 0.05)
  const fits = (c: number, half: number): boolean => c - (on0 ? 0 : half) > 0.05 && c + (on1 ? 0 : half) < len - 0.05
  const floorZ = (k: number): number => w.groundM + k * w.storeyM
  const pane = openingOf(w.style, w.balconies, w.storeyM, bay, w.windowM), win = openingOf(w.style, false, w.storeyM, bay, w.windowM)
  /** Whether a garage or a shop opens there: its layer draws that stretch of the foot. */
  const shut = (c: number, half: number): boolean => !!w.taken?.some(([p, q]) => c + half > p + 0.02 && c - half < q - 0.02)
  /** A course along the foot of the wall, in pieces between what opens in it. */
  const course = (over: number, out: number, deep: number, z: number, high: number, c: RGB): void => {
    let from = -over
    for (const [p, q] of [...(w.taken ?? [])].sort((a, b) => a[0] - b[0]).concat([[len + over, len + over]])) {
      if (p - from > 0.15) kit.box('bold', at((from + p) / 2, out), u, p - from, deep, z, high, c)
      from = Math.max(from, q)
    }
  }
  const shafts = new Set<number>(), flats = f === 'danchi' || f === 'mansion', gallery = side === 'entry' && (f === 'mansion' || f === 'danchi' && storeys >= 6)

  if (h.piece === 'hall') { if (side === 'entry' && bay > 0) porch(len / 2 - 0.38, len / 2); kit.box('bold', at(len / 2, 0.12), u, len + 0.3, 0.34, w.wallTopM - 0.2, 0.22, pale); return }
  // A foot, a lip under the coping, the parapet's own cap.
  if (f !== 'blockrand') course(0.04, 0.02, 0.1, -1.2, (f === 'siedlung' ? 0.85 : 0.55) + 1.2, f === 'siedlung' ? BRICK : low)
  if (w.flatRoof) kit.box('bold', at(len / 2, 0.04), u, len + 0.16, 0.18, w.wallTopM - 0.13, 0.15, flats ? CONCRETE : pale)
  if (h.piece) { if (side === 'entry' && bay > 0) shaft(len / 2); return }
  if (f === 'comunidad' && side === 'gable') { bands(); return }
  if (side === 'gable') { gable(); return }
  if (bay <= 0) return

  // ── The stairs, each in the bay its door is in ───────────────────────────────
  const held = new Set<number>(), ways: number[] = []
  if ((side === 'entry' && f !== 'reihe') || (f === 'mansion' && side === 'living')) for (const x of doors) {
    const own = Math.floor((x + w.u0) / bay), half = gallery ? 3.6 : bay / 2 - 0.45
    const free = (j: number): boolean => fits(mid(j), half) && !held.has(j) && !shut(mid(j), Math.min(half, bay / 2))
    // Where a garage or a shop has its bay, people go in by the next one.
    const j = free(own) ? own : shut(mid(own), bay / 2) ? [1, -1, 2, -2, 3, -3].map((q) => own + q).find(free) : undefined
    if (j === undefined) continue
    held.add(j)
    if (f === 'mansion') shafts.add(j); else if (f !== 'blockrand' && !gallery) { shafts.add(j); shaft(mid(j)) }
    ways.push(j === own ? Math.max(1.3, Math.min(len - 1.3, x)) : mid(j))
    porch(ways[ways.length - 1], mid(j))
  }
  if (f === 'blockrand') { if (side === 'entry') street(); else yard(); return }
  if (f === 'reihe') { if (side === 'entry') houses(); else gardens(); return }
  if (f === 'comunidad') { community(); return }
  if (gallery) { galleries(); return }
  if (f === 'mansion' && side === 'court') { back(); return }
  if (side === 'living') living(); else back()

  // ── Fronts, side by side and storey by storey ────────────────────────────────
  /** Rooms behind balconies. */
  function living(): void {
    if (flats) { long(); return }
    const kind = all % 100
    // Two windows to a balcony; between them, on the slabs of the north, two without.
    const es = f === 'bloc-es', every = es ? 2 : 3, wide = es ? 2 * bay - 0.55 : f === 'siedlung' ? bay * 0.96 : bay * 1.32, deep = es ? 1.15 : 1.35
    const rail: Railing = es ? (kind < 55 ? SOLID : IRON) : f === 'platte' ? (kind < 75 ? SOLID : GLASS) : kind < 60 ? SOLID : IRON
    const front = es ? pale : f === 'platte' ? mix(w.wall, ACCENT[all % ACCENT.length], 0.5) : f === 'siedlung' ? WHITE : mix(w.wall, WHITE, 0.6)
    for (let k = 0; k < storeys; k++) {
      const z = floorZ(k)
      if (z + pane.sill + 2 * pane.halfH > top + 0.4) break
      for (let j = 0; j < bays; j++) {
        if (!whole(j)) continue
        const c = mid(j), slot = j % every, v = roll(k, j)
        if (es) {
          if (slot === 1 && whole(j - 1)) continue
          const two = slot === 0 && j + 1 < bays && whole(j + 1), m = two ? c + bay / 2 : c, wd = two ? wide : bay - 0.5
          kit.balcony(at(m, 0), u, wd, deep, z, 1.02, front, rail)
          // A side screen between one flat and the next.
          kit.box('bold', at(m - wd / 2 - 0.02, deep / 2 - 0.05), u, 0.1, deep - 0.1, z, w.storeyM - 0.14, pale)
          if (v < 190) {
            // Glazed in, as half of them end up: a cage of white bars over the rail.
            kit.box('bold', at(m, deep - 0.09), u, wd - 0.1, 0.05, z + 1.03, w.storeyM - 1.2, DARK)
            for (let q = 0; q <= 4; q++) kit.box('fine', at(m - wd / 2 + 0.08 + (q * (wd - 0.16)) / 4, deep - 0.06), u, 0.055, 0.06, z + 1.03, w.storeyM - 1.2, v % 3 ? WHITE : [0.16, 0.12, 0.09])
          } else if (v < 430) {
            // An awning let down from the slab over it, some of the way or past the rail.
            const drop = [0.55, 1.0, 1.35, 1.75][v % 4], dye = AWNINGS[(all >>> 4) % 100 < 70 ? (v >> 3) % 2 : (v >> 3) % 5]
            kit.box('bold', at(m, deep + 0.07 + drop * 0.12), u, wd - 0.06, 0.03, z + w.storeyM - 0.16 - drop, drop, dye)
            kit.box('fine', at(m, deep + 0.06), u, wd, 0.12, z + w.storeyM - 0.28, 0.14, mul(dye, 0.7))
          } else if (v < 560) washing(m, deep + 0.1, z + 0.95, wd * 0.8, v)
          else if (v < 640) plants(m, deep - 0.16, z + 0.12, wd * 0.8, v)
          if (v % 10 < 3) kit.box('bold', at(m + wd / 2 - 0.55, 0.22), u, 0.8, 0.3, z + 0.1, 0.56, UNIT)
          for (const q of two ? [-1, 1] : [0]) blind(m + q * bay / 2, z, v + q * 31, 0.05)
          continue
        }
        const stack = f === 'siedlung' ? (j % 4 === 1 || j % 4 === 2) : slot === 1
        if (stack) {
          if (f === 'siedlung' && j % 4 === 2 && whole(j - 1)) continue
          const pair = f === 'siedlung' && whole(j + 1), m = pair ? c + bay / 2 : c, wd = pair ? 2 * bay - 0.35 : wide
          kit.balcony(at(m, 0), u, wd, deep, z, 1.0, front, rail)
          // Side walls the whole height: a stack of loggias standing before the front.
          if (f !== 'zeile') for (const q of [-1, 1]) kit.box('bold', at(m + q * (wd / 2 + 0.06), deep / 2), u, 0.14, deep, z - 0.14, w.storeyM, f === 'siedlung' ? WHITE : pale)
          if (v < 420) plants(m, deep + 0.09, z + 0.72, wd * 0.72, v)
          else if (v < 480) washing(m, deep * 0.6, z + 1.5, wd * 0.6, v)
          else if (v < 600) kit.box('fine', at(m + (v % 2 ? 0.4 : -0.4), deep * 0.55), u, 1.5, 1.5, z + 2.12, 0.06, ACCENT[v % ACCENT.length])
          blind(c, z, v, 0.05)
        } else sash(c, z, v)
      }
      // The top balcony has a roof of its own.
      if (k === storeys - 1 && !es) for (let j = 0; j < bays; j++) if (whole(j) && (f === 'siedlung' ? j % 4 === 1 && whole(j + 1) : j % every === 1)) kit.box('bold', at(f === 'siedlung' ? mid(j) + bay / 2 : mid(j), deep / 2), u, (f === 'siedlung' ? 2 * bay - 0.2 : wide) + 0.2, deep + 0.1, z + w.storeyM - 0.14, 0.14, f === 'siedlung' ? WHITE : pale)
    }
    // Ground floor: windows behind bars in the south, plain ones elsewhere.
    for (let j = 0; j < bays; j++) if (whole(j)) ground(mid(j), j)
  }

  /** Where each floor lies: a pale edge of the slab, on one building in three none. */
  function bands(): void {
    if (all % 3 === 0) return
    for (let k = 0; k <= storeys; k++) { const z = floorZ(k); if (z < top + 0.3) kit.box('fine', at(len / 2, 0.03), u, len + 0.06, 0.09, z - 0.17, 0.17, mix(pale, WHITE, 0.45)) }
  }

  /**
   * Flats with a terrace each, two bays of terrace and two of windows, the same on all the
   * building: what differs from one to the next is what its people did with it.
   */
  function community(): void {
    const kind = all % 100, rail: Railing = kind < 45 ? GLASS : kind < 75 ? SOLID : IRON, edge = mix(pale, WHITE, 0.45), dye = AWNINGS[4 - ((all >>> 5) % 3 === 0 ? 1 : 0)], deep = 1.55, panel = mix(w.wall, [0.16, 0.15, 0.15], 0.62)
    const every = 4, turn = (all >>> 3) % 2 ? 0 : 1, terrace = (j: number): boolean => (j + turn) % every < 2
    bands()
    for (let k = 0; k < storeys; k++) {
      const z = floorZ(k)
      if (z + pane.sill + 2 * pane.halfH > top + 0.4) break
      for (let j = 0; j < bays; j++) {
        if (!whole(j)) continue
        const c = mid(j), v = roll(k, j)
        if (!terrace(j) || shafts.has(j)) {
          // A darker panel joins the two windows of a pair into one band.
          if (!shafts.has(j) && !terrace(j + 1) && whole(j + 1) && j + 1 < bays && !shafts.has(j + 1)) { const span = bay - 2 * win.halfW; if (span > 0.3) kit.box('fine', at(c + bay / 2, 0.02), u, span - 0.02, 0.07, z + win.sill, 2 * win.halfH, panel) }
          if (!shafts.has(j)) sash(c, z, v)
          continue
        }
        if ((j + turn) % every === 1 && whole(j - 1) && terrace(j - 1) && !shafts.has(j - 1)) continue
        const two = (j + turn) % every === 0 && j + 1 < bays && whole(j + 1) && !shafts.has(j + 1), m = two ? c + bay / 2 : c, wd = two ? 2 * bay - 0.3 : bay - 0.35
        kit.balcony(at(m, 0), u, wd, deep, z, 1.05, rail === SOLID ? edge : mix(edge, METAL, 0.25), rail)
        // A wall between this terrace and the next flat's window, from slab to slab.
        for (const q of [-1, 1]) kit.box('bold', at(m + q * (wd / 2 + 0.05), deep / 2), u, 0.1, deep, z - 0.12, w.storeyM, edge)
        if (k === storeys - 1) kit.box('bold', at(m, deep / 2), u, wd + 0.2, deep + 0.06, z + w.storeyM - 0.16, 0.16, edge)
        for (const q of two ? [-1, 1] : [0]) blind(m + q * bay / 2, z, v + q * 31, 0.05)
        if (w.spare) continue
        if (v < 300) { const drop = [0.5, 0.95, 1.4][v % 3]; kit.box('bold', at(m, deep + 0.05 + drop * 0.1), u, wd - 0.12, 0.03, z + w.storeyM - 0.2 - drop, drop, dye); kit.box('fine', at(m, deep + 0.03), u, wd - 0.05, 0.12, z + w.storeyM - 0.3, 0.13, mul(dye, 0.75)) }
        else if (v < 520) plants(m, deep - 0.2, z + 0.1, wd * 0.6, v)
        if (v % 7 < 3) { const x = m + (v % 2 ? 0.7 : -0.7); kit.box('fine', at(x, 0.85), u, 0.95, 0.6, z + 0.7, 0.05, v % 3 ? WHITE : [0.26, 0.16, 0.10]); kit.box('fine', at(x, 0.85), u, 0.08, 0.08, z, 0.7, METAL); for (const q of [-0.72, 0.72]) { kit.box('fine', at(x + q, 0.85), u, 0.42, 0.42, z + 0.42, 0.05, DARK); kit.box('fine', at(x + q * 1.27, 0.85), u, 0.04, 0.42, z + 0.42, 0.42, DARK) } }
      }
    }
    for (let j = 0; j < bays; j++) if (whole(j)) ground(mid(j), j)
  }

  /** The balcony that runs the whole length, one flat screened from the next. */
  function long(): void {
    const kind = all % 100, rail: Railing = kind < 48 || (kind < 62 && f === 'danchi') ? SOLID : kind < 78 && f === 'mansion' ? GLASS : IRON, tone = mix(w.wall, WHITE, 0.4), run = len - 0.3, flat = 2 * bay, deep = 1.2
    for (let k = 0; k < storeys; k++) {
      const z = floorZ(k)
      if (z + 2 > top + 0.4) break
      if (run > 1.6) kit.balcony(at(len / 2, 0), u, run, deep, z, 1.1, tone, rail)
      for (let j = 0; j < bays; j += 2) {
        const x0 = mid(j) - bay / 2, v = roll(k, j)
        if (x0 < -0.1 || x0 + flat > len + 0.4) continue
        kit.box('bold', at(Math.max(0.1, x0), deep / 2), u, 0.07, deep - 0.08, z, 2.05, WHITE)
        kit.box('bold', at(x0 + 0.62, 0.3), u, 0.8, 0.3, z + 0.04, 0.58, UNIT)
        // The poles hang from the slab over them, washing or not.
        if (w.spare) continue
        if (v < 640) kit.box('fine', at(x0 + flat / 2, deep - 0.28), u, flat - 0.7, 0.035, z + 1.92, 0.035, METAL)
        if (v < 420) washing(x0 + flat * (0.36 + (v % 5) * 0.06), deep - 0.28, z + 1.92, flat * 0.5, v)
        // Bedding out to air over the parapet.
        if (v >= 420 && v < 540) for (let q = 0; q < 1 + (v % 2); q++) {
          const c = x0 + flat * 0.34 + q * 1.35, t = CLOTHS[[0, 3, 5, 6][(v >> 2) % 4]]
          kit.box('fine', at(c, deep + 0.05), u, 1.15, 0.07, z + 0.34, 0.82, t); kit.box('fine', at(c, deep - 0.05), u, 1.15, 0.24, z + 1.12, 0.06, t)
        }
      }
      if (rail === SOLID) kit.box('fine', at(len / 2, deep + 0.01), u, run, 0.03, z - 0.02, 0.05, mul(tone, 0.6))
    }
    kit.box('bold', at(len / 2, deep / 2), u, run, deep, Math.min(floorZ(storeys), w.wallTopM - 0.3) - 0.14, 0.14, tone)
    for (let j = 0; j < bays; j++) if (whole(j)) ground(mid(j), j)
  }

  /** The other side of a lifted danchi: a street of doors on every floor, and the towers that climb to it. */
  function galleries(): void {
    const tone = mix(w.wall, CONCRETE, 0.25), run = len - 0.2, deep = 1.45, flat = 2 * bay, door = GALLERY_DOORS[all % GALLERY_DOORS.length]
    for (let k = 0; k < storeys; k++) {
      const z = floorZ(k)
      if (z + 2 > top + 0.4) break
      if (run > 1.6) kit.balcony(at(len / 2, 0), u, run, deep, z, 1.15, tone, SOLID)
      for (let j = 0; j < bays; j += 2) {
        const c = mid(j)
        if (!whole(j)) continue
        // The steel door, its frame, a meter box beside it and a lamp over it.
        kit.box('bold', at(c, 0.03), u, 1.7, 0.09, z, 2.4, w.wall)
        kit.box('fine', at(c, 0.07), u, 0.95, 0.08, z, 2.08, METAL); kit.box('fine', at(c, 0.09), u, 0.84, 0.08, z, 2.02, door)
        if (w.spare) continue
        kit.box('fine', at(c + 0.72, 0.09), u, 0.36, 0.1, z + 0.5, 1.4, mul(tone, 0.85))
        kit.box('fine', at(c + bay, 0.13), u, 1.5, 0.04, z + 0.98, 1.1, mul(METAL, 0.8))
      }
    }
    kit.box('bold', at(len / 2, deep / 2), u, run, deep, Math.min(floorZ(storeys), w.wallTopM - 0.3) - 0.14, 0.14, tone)
    // Lift and stairs stand out of the front, higher than the roof, open at every landing.
    for (const x of ways) {
      if (x < 3.4 || x > len - 3.4) continue
      const high = w.wallTopM + 2.6
      kit.box('bold', at(x - 1.45, deep + 1.3), u, 2.7, 2.7, 2.9, high - 2.9, tone)
      for (const q of [-1, 1]) kit.box('bold', at(x + 1.5 + q * 1.42, deep + 1.3), u, 0.18, 2.7, 0, high - 0.9, tone)
      for (let k = 0; k <= storeys; k++) { const z = floorZ(k) - w.storeyM / 2; if (z > 2 && z < high - 2) { kit.box('bold', at(x + 1.5, deep + 2.58), u, 2.7, 0.14, z - 0.15, 1.25, tone); kit.box('bold', at(x + 1.5, deep + 1.9), u, 2.7, 1.4, z - 0.15, 0.15, CONCRETE) } }
      kit.box('bold', at(x + 1.5, deep + 1.3), u, 3, 2.7, high - 0.95, 0.16, tone)
      for (let k = 1; k <= storeys; k++) kit.box('bold', at(x - 1.45, deep + 2.66), u, 0.5, 0.04, floorZ(k) + 0.9 - w.storeyM, 1.1, DARK)
    }
    for (let j = 0; j < bays; j++) if (whole(j)) ground(mid(j), j)
  }

  /** The side of the stairs: kitchens and bathrooms, and lines to hang the washing out of them. */
  function back(): void {
    const south = f === 'bloc-es', japan = flats
    for (let j = 0; j < bays; j++) {
      if (!whole(j) || shafts.has(j)) continue
      ground(mid(j), j)
      for (let k = 0; k < storeys; k++) {
        const z = floorZ(k), v = roll(k, j)
        if (z + win.sill + 2 * win.halfH > top) break
        // The laundry of each flat, behind a screen of slats that lets the air through.
        if (south && j % 4 === 1) {
          const c = mid(j), z0 = z + 0.35, high = w.storeyM - 0.75
          kit.box('bold', at(c, 0.05), u, 1.55, 0.12, z0, high, DARK)
          for (let q = 0; q < 6; q++) kit.box('fine', at(c, 0.13), u, 1.55, 0.06, z0 + (q + 0.25) * (high / 6), 0.16, pale)
          for (const q of [-0.8, 0.8]) kit.box('bold', at(c + q, 0.08), u, 0.09, 0.2, z0, high, pale)
          kit.box('bold', at(c, 0.1), u, 1.7, 0.24, z0 - 0.1, 0.1, pale)
          continue
        }
        sash(mid(j), z, v)
        if (south && v < 230) {
          const c = mid(j), z0 = z + win.sill - 0.12
          for (const o of [0.3, 0.5]) kit.box('fine', at(c, o), u, 1.7, 0.012, z0, 0.012, METAL)
          for (const q of [-0.85, 0.85]) kit.box('fine', at(c + q, 0.27), u, 0.03, 0.54, z0, 0.03, METAL)
          if (v < 150) washing(c, 0.5, z0, 1.5, v)
        }
        if ((south ? v > 900 : japan && v > 700)) kit.box('bold', at(mid(j) + bay * 0.36, 0.2), u, 0.76, 0.28, z + 0.25, 0.54, UNIT)
      }
    }
  }

  /** The street front of an old perimeter block: stucco round the windows, iron balconies one over the other. */
  function street(): void {
    const axes = bays >= 6 ? [1, bays - 2] : bays >= 3 ? [(bays - 1) >> 1] : [], hung = dice(401) < 0.72, plain = dice(402) < 0.28, stone = plain ? pale : mix(pale, WHITE, 0.35)
    course(0.05, 0.05, 0.16, -1.2, h.shops ? 1.5 : 1.85, mix(low, CONCRETE, 0.4))
    kit.box('bold', at(len / 2, 0.1), u, len + 0.2, 0.22, w.groundM - 0.2, 0.2, stone)
    if (w.flatRoof || !plain) {
      kit.box('bold', at(len / 2, 0.26), u, len + 0.4, 0.55, w.wallTopM - 0.62, 0.2, stone); kit.box('bold', at(len / 2, 0.14), u, len + 0.2, 0.3, w.wallTopM - 0.86, 0.24, stone)
      if (!plain) for (let x = 0.4; x < len - 0.2; x += 0.85) kit.box('fine', at(x, 0.2), u, 0.16, 0.36, w.wallTopM - 0.84, 0.22, stone)
    }
    if (!plain && storeys > 3) kit.box('fine', at(len / 2, 0.06), u, len, 0.12, floorZ(storeys - 1) - 0.16, 0.14, stone)
    // Rusticated stone up to the first floor.
    const pier = bay - 2 * win.halfW - 0.3
    if (!plain && !h.shops && pier > 0.3) for (let z = 0.95; z < w.groundM - 0.4; z += 0.46) for (let j = 0; j + 1 < bays; j++) if (whole(j) && whole(j + 1) && !shut(mid(j) + bay / 2, pier / 2)) kit.box('fine', at(mid(j) + bay / 2, 0.02), u, pier, 0.09, z, 0.41, w.wall)
    // Over shops: a board along the front, piers between them, and here and there an awning.
    if (h.shops) {
      course(0, 0.09, 0.2, w.groundM - 0.86, 0.56, mix(mul(stone, 0.9), CONCRETE, 0.2))
      for (let j = 0; j < bays; j++) if (whole(j) && !shut(mid(j), bay / 2) && !held.has(j)) {
        const v = roll(90, j >> 1)
        kit.box('bold', at(mid(j) - bay / 2, 0.06), u, 0.5, 0.14, 0.3, w.groundM - 1.1, stone)
        if (v < 420) for (let q = 0; q < 3; q++) kit.box('bold', at(mid(j), 0.3 + q * 0.4), u, bay - 0.3, 0.42, w.groundM - 0.95 - q * 0.17, 0.05, AWNINGS[v % AWNINGS.length])
      }
    }
    for (let j = 0; j < bays; j++) for (let k = 0; k < storeys; k++) {
      const c = mid(j), z = floorZ(k), head = z + win.sill + 2 * win.halfH, v = roll(k, j)
      if (!whole(j) || head > top) continue
      if (hung && axes.includes(j) && k < storeys - (plain ? 0 : 1)) {
        const wd = Math.min(bay * 1.25, 3.1)
        kit.balcony(at(c, 0), u, wd, 1.15, z, 1.0, stone, plain ? SOLID : IRON)
        for (const q of [-1, 1]) kit.box('bold', at(c + q * (wd / 2 - 0.35), 0.45), u, 0.18, 0.86, z - 0.4, 0.28, stone)
        kit.box('bold', at(c, 0.03), u, 1.25, 0.09, z + 0.05, head - z, WHITE); kit.box('bold', at(c, 0.05), u, 1.05, 0.09, z + 0.12, head - z - 0.18, DARK); kit.box('fine', at(c, 0.09), u, 0.06, 0.06, z + 0.1, head - z - 0.12, WHITE)
        if (v < 520) plants(c, 1.26, z + 0.72, wd * 0.75, v)
        continue
      }
      kit.box('fine', at(c, 0.09), u, 2 * win.halfW + 0.42, 0.22, z + win.sill - 0.14, 0.13, stone)
      if (plain) continue
      // A moulded frame, and over the lower floors a lid on it.
      for (const q of [-1, 1]) kit.box('fine', at(c + q * (win.halfW + 0.09), 0.035), u, 0.17, 0.1, z + win.sill, 2 * win.halfH, stone)
      if (k >= storeys - 1) kit.box('fine', at(c, 0.045), u, 2 * win.halfW + 0.38, 0.12, head, 0.2, stone)
      else kit.box('bold', at(c, 0.13), u, 2 * win.halfW + 0.62, 0.26, head + 0.02, 0.2, stone)
      if (k === 0 && storeys > 2) { kit.box('fine', at(c, 0.07), u, 2 * win.halfW + 0.3, 0.16, head + 0.22, 0.1, stone); kit.box('fine', at(c, 0.07), u, win.halfW + 0.2, 0.16, head + 0.32, 0.1, stone) }
    }
    pipes([0.18 - w.u0])
  }

  /** The yard behind it: plain render, the stairs between two floors, a pipe down the wall. */
  function yard(): void {
    course(0, 0.03, 0.1, -1.2, 1.75, mix(low, CONCRETE, 0.5))
    let stair = bays >= 3 && len > 6.5 ? 1 + Math.floor(dice(410 + Math.round(w.a.x)) * (bays - 2)) : -1
    if (stair >= 0 && shut(mid(stair), bay / 2)) stair = -1
    if (stair >= 0 && whole(stair)) { shafts.add(stair); shaft(mid(stair)); kit.box('bold', at(mid(stair), 0.13), u, 1.12, 0.08, 0, 2.15, DOORS[all % 4 === 3 ? 0 : 3]) }
    for (let j = 0; j < bays; j++) {
      if (!whole(j) || shafts.has(j)) continue
      for (let k = -1; k < storeys; k++) {
        const z = k < 0 ? 0 : floorZ(k), o = k < 0 ? openingOf(w.style, false, w.groundM, bay, w.windowM) : win
        if (z + o.sill + 2 * o.halfH > top) break
        if (k < 0 && shut(mid(j), bay / 2)) continue
        kit.box('fine', at(mid(j), 0.06), u, 2 * o.halfW + 0.2, 0.16, z + o.sill - 0.08, 0.07, METAL)
        // Balconies hung on later, on posts down to the yard.
        if (k >= 0 && dice(403) < 0.42 && j % 4 === 2) { kit.balcony(at(mid(j), 0), u, bay + 0.3, 1.5, z, 1.0, METAL, IRON); for (const q of [-1, 1]) kit.box('bold', at(mid(j) + q * (bay / 2 + 0.05), 1.42), u, 0.1, 0.1, k ? z - w.storeyM : 0, k ? w.storeyM : z, METAL) }
      }
    }
    pipes([0.2])
  }

  /** A terrace drawn as one building: a door, a hood and a wall between neighbours to each house. */
  function houses(): void {
    const count = Math.max(1, Math.round(w.lengthM / 6)), unit = w.lengthM / count
    for (let i = 0; i < count; i++) {
      const x = i * unit - w.u0 + (i % 2 ? unit - 1.15 : 1.15)
      if (x < 0.7 || x > len - 0.7 || shut(x, 0.9)) continue
      kit.lift(w.footM ?? 0)
      const t = DOORS[(all + i) % DOORS.length]
      kit.box('bold', at(x, 0.02), u, 1.9, 0.09, 0, w.groundM - 0.25, w.wall)
      kit.box('bold', at(x, 0.05), u, 1.24, 0.1, 0, 2.38, WHITE); kit.box('bold', at(x, 0.08), u, 0.98, 0.1, 0.16, 2.08, t); kit.box('fine', at(x, 0.135), u, 0.3, 0.02, 1.35, 0.6, DARK)
      kit.box('bold', at(x, 0.5), u, 1.7, 1.0, 2.46, 0.1, mul(w.wall, 0.8)); kit.box('bold', at(x, 0.5), u, 1.5, 1.0, 0, 0.16, CONCRETE)
      kit.box('fine', at(x + (i % 2 ? -0.86 : 0.86), 0.12), u, 0.34, 0.12, 1.15, 0.36, METAL)
      kit.lift(0)
    }
    for (let j = 0; j < bays; j++) if (whole(j)) for (let k = 0; k < storeys; k++) sash(mid(j), floorZ(k), roll(k, j))
    pipes(Array.from({ length: Math.max(0, count - 1) }, (_, i) => (i + 1) * unit - w.u0))
  }
  function gardens(): void {
    const count = Math.max(1, Math.round(w.lengthM / 6)), unit = w.lengthM / count
    for (let i = 0; i <= count; i++) { const x = i * unit - w.u0; if (x > -0.1 && x < len + 0.1 && i > 0 && i < count) kit.box('bold', at(x, 1.35), u, 0.12, 2.7, 0, 1.85, mix(w.wall, WHITE, 0.3)) }
    for (let i = 0; i < count; i++) { const x = (i + 0.5) * unit - w.u0; if (x > 1.6 && x < len - 1.6) { kit.box('fine', at(x, 1.45), u, unit - 0.7, 2.7, 0, 0.09, CONCRETE); if ((all + i) % 3) kit.box('bold', at(x, 0.95), u, unit * 0.6, 1.9, 2.5, 0.06, AWNINGS[2 + ((all + i) % 3)]) } }
    for (let j = 0; j < bays; j++) if (whole(j)) for (let k = 0; k < storeys; k++) sash(mid(j), floorZ(k), roll(k, j))
  }

  /** An end wall: blank, with a pipe, the number it is known by, or the stairs a fire would need. */
  function gable(): void {
    if (len < 6 || f === 'reihe') return
    if (f !== 'danchi') { pipes([0.5]); if (f === 'bloc-es' && w.wallTopM > 20) kit.box('fine', at(len / 2, 0.02), u, len, 0.06, w.wallTopM * 0.5, 0.05, low); return }
    if (h.number !== undefined && w.wallTopM > 9) digits(String(h.number), len / 2, w.wallTopM - Math.min(5.6, w.wallTopM * 0.4))
    if (w.wallTopM > 22 && n.x + n.y * 0.3 > 0) {
      const deep = 2.4, wide = 2.9, c = len / 2 - 1.4 > 2 ? Math.min(len - 2, len * 0.78) : len / 2
      for (let z = w.groundM; z < w.wallTopM - 2; z += w.storeyM) { kit.balcony(at(c, 0), u, wide, deep, z, 1.1, CONCRETE, IRON); kit.box('fine', at(c, deep * 0.5), u, wide * 0.7, 0.9, z + w.storeyM * 0.5, 0.1, METAL) }
      for (const q of [-1, 1]) kit.box('bold', at(c + q * (wide / 2 - 0.1), deep - 0.12), u, 0.16, 0.16, 0, w.wallTopM - 1.4, METAL)
    }
  }
  /** Figures of straight strokes, two metres high, as they are painted on an end wall. */
  function digits(text: string, x: number, z: number): void {
    const wide = 1.25, high = 2.3, s = 0.27, tone: RGB = [0.10, 0.12, 0.15], gap = 1.75
    const LIT = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg']
    ;[...text].forEach((d, i) => {
      const c = x + (i - (text.length - 1) / 2) * gap, bar = (k: string): [number, number, number, number] => k === 'a' ? [0, high - s, wide, s] : k === 'g' ? [0, high / 2 - s / 2, wide, s] : k === 'd' ? [0, 0, wide, s]
        : [(k === 'b' || k === 'c' ? 1 : -1) * (wide - s) / 2, k === 'b' || k === 'f' ? high / 2 : 0, s, high / 2]
      for (const k of LIT[Number(d)] ?? '') { const [o, y, l, t] = bar(k); kit.box('bold', at(c + o, 0.02), u, l, 0.06, z + y, t, tone) }
    })
  }

  // ── Parts ────────────────────────────────────────────────────────────────────
  /** The strip of the stairs up the front: windows on the half landings, between two floors. */
  function shaft(c: number): void {
    const wide = Math.min(bay, 3.1), south = f === 'bloc-es', brick = f === 'siedlung', block = f === 'blockrand'
    const tone = brick ? w.wall : block ? w.wall : f === 'platte' ? mix(w.wall, ACCENT[all % ACCENT.length], 0.38) : mul(w.wall, south ? 0.86 : 0.93), end = Math.min(w.wallTopM - 0.2, w.topM - 0.4)
    kit.box('bold', at(c, south ? 0.12 : 0.04), u, wide, south ? 0.36 : 0.18, 0, end, tone)
    const o = south ? 0.31 : 0.14, glass = block ? 0.95 : brick ? 0.8 : 1.35
    // A frame of brick from the door to the eaves.
    if (brick) for (const q of [-1, 1]) kit.box('bold', at(c + q * (glass / 2 + 0.16), o - 0.02), u, 0.26, 0.12, 2.6, end - 3.1, BRICK)
    for (let k = 0; k < storeys; k++) {
      const z = floorZ(k) - w.storeyM * 0.5 + 0.95 + (k === 0 ? 0.35 : 0), high = block ? 1.35 : brick ? 1.7 : 1.2
      if (z + high > end - 0.2 || z < 2.9) continue
      if (south) {
        // Concrete lattice: what lights a stair in the south lets the air through.
        kit.box('bold', at(c, o), u, 1.7, 0.05, z - 0.5, 1.75, DARK)
        for (let q = 0; q < 7; q++) kit.box('fine', at(c, o + 0.05), u, 1.7, 0.08, z - 0.5 + q * 0.27, 0.09, pale)
        for (const q of [-0.85, -0.42, 0, 0.42, 0.85]) kit.box('fine', at(c + q, o + 0.05), u, 0.08, 0.08, z - 0.5, 1.75, pale)
        continue
      }
      kit.box('bold', at(c, o - 0.03), u, glass + 0.16, 0.1, z - 0.08, high + 0.16, WHITE); kit.box('bold', at(c, o), u, glass, 0.09, z, high, DARK)
      kit.box('fine', at(c, o + 0.05), u, 0.05, 0.03, z, high, WHITE); if (brick) kit.box('fine', at(c, o + 0.05), u, glass, 0.03, z + high / 2, 0.05, WHITE)
      kit.box('fine', at(c, o + 0.03), u, glass + 0.3, 0.16, z - 0.15, 0.06, METAL)
    }
    pipes([c - wide / 2 - 0.1])
  }

  /** The way in, where the door is: a hood, the leaves, the letter boxes beside them, a step and a lamp. */
  function porch(x: number, c: number): void {
    kit.lift(w.footM ?? 0)
    const s = x <= c ? 1 : -1, o = f === 'bloc-es' ? 0.3 : 0.13
    if (f === 'blockrand') {
      const high = Math.min(w.groundM - 0.5, 3.3), t = DOORS[[3, 0, 3, 3][(all >>> 3) % 4]], leaf = high - 0.75
      const stone = mix(pale, WHITE, 0.3)
      kit.box('bold', at(x, 0.05), u, 2.5, 0.2, 0, high + 0.2, stone); kit.box('bold', at(x, 0.09), u, 1.8, 0.2, 0, high - 0.05, DARK)
      kit.box('bold', at(x, 0.12), u, 1.7, 0.18, 0.06, leaf, t); kit.box('bold', at(x, 0.12), u, 1.86, 0.2, leaf + 0.06, 0.12, stone)
      for (const q of [-1, 1]) for (const [z, tall] of [[0.3, 0.7], [1.2, leaf - 1.45]] as const) kit.box('fine', at(x + q * 0.42, 0.215), u, 0.55, 0.02, z, tall, mul(t, 1.45))
      kit.box('fine', at(x, 0.22), u, 0.05, 0.03, 0.06, leaf, mul(t, 0.5)); kit.box('fine', at(x + 0.12, 0.25), u, 0.04, 0.05, 1.05, 0.3, [0.42, 0.36, 0.22])
      kit.box('bold', at(x, 0.18), u, 2.9, 0.42, high + 0.2, 0.16, stone); for (const q of [-1, 1]) kit.box('bold', at(x + q * 1.1, 0.14), u, 0.26, 0.3, high - 0.35, 0.55, stone)
      kit.box('fine', at(x + 1.42, 0.12), u, 0.22, 0.06, 1.2, 0.46, METAL); kit.box('bold', at(x, 0.35), u, 2.0, 0.7, -0.5, 0.56, CONCRETE)
      kit.lift(0)
      return
    }
    if (gallery) {
      // The hall under the lifts: open, its boxes on the wall inside.
      kit.box('bold', at(x, 2.6), u, 7.4, 5.0, 2.72, 0.26, CONCRETE); for (const q of [-1, 1]) kit.box('bold', at(x + q * 3.4, 4.6), u, 0.34, 0.34, 0, 2.72, CONCRETE)
      kit.box('bold', at(x + 0.9, 0.04), u, 2.2, 0.14, 0, 2.5, DARK); letters(x - 1.9, 0.1, 2.3, 1.35, 8, 6); kit.box('bold', at(x, 2.6), u, 7.4, 5.0, -0.5, 0.6, mul(CONCRETE, 0.9))
      kit.lift(0)
      return
    }
    const south = f === 'bloc-es', brick = f === 'siedlung', wide = south ? 1.9 : brick ? 1.05 : 1.7, high = brick ? 2.15 : 2.3, hood = south ? 1.7 : brick ? 0.8 : 1.35
    const trim = south || flats ? METAL : brick ? BRICK : mix(ACCENT[(all >>> 2) % ACCENT.length], WHITE, 0.15)
    // What frames it: tiles in the south, brick in the twenties, a coloured surround later.
    kit.box('bold', at(c, o), u, Math.min(bay, 3.1) + (brick ? -0.5 : 0.06), 0.1, 0, 2.72, south ? [[0.16, 0.085, 0.05], [0.09, 0.13, 0.11], [0.34, 0.31, 0.26]][(all >>> 5) % 3] as unknown as RGB : brick ? BRICK : mul(w.wall, 0.8))
    kit.box('bold', at(x, o + 0.05), u, wide + 0.2, 0.1, 0.14, high + 0.1, trim)
    if (brick) { kit.box('bold', at(x, o + 0.07), u, wide, 0.1, 0.16, high - 0.02, DOORS[(all >>> 4) % DOORS.length]); for (const z of [0.95, 1.4, 1.85]) kit.box('fine', at(x, o + 0.125), u, 0.62, 0.02, z, 0.32, DARK) }
    else {
      kit.box('bold', at(x, o + 0.07), u, wide, 0.1, 0.2, high - 0.06, DARK)
      for (const q of south ? [-0.5, 0, 0.5] : [-0.16, 0.5]) kit.box('fine', at(x + q * wide, o + 0.13), u, 0.07, 0.03, 0.2, high - 0.06, trim)
      kit.box('fine', at(x, o + 0.13), u, wide, 0.03, 1.02, 0.07, trim); kit.box('fine', at(x + 0.12, o + 0.17), u, 0.04, 0.06, 0.95, 0.5, METAL)
    }
    const side = x + s * (wide / 2 + (brick ? 0.5 : 0.62))
    if (Math.abs(side - c) < bay / 2 + 0.5) letters(side, o + 0.05, brick ? 0.4 : south ? 0.62 : 0.76, brick ? 0.8 : 1.0, brick ? 1 : 3, south ? 6 : 5)
    kit.box('bold', at(c, hood / 2 + 0.08), u, Math.min(bay + 0.3, 3.3), hood + 0.16, 2.74, brick ? 0.12 : 0.17, brick ? CONCRETE : mix(pale, CONCRETE, 0.4))
    if (south || flats) for (const q of [-1, 1]) kit.box('bold', at(c + q * (Math.min(bay, 3) / 2 - 0.05), hood - 0.1), u, 0.13, 0.13, 0, 2.74, south ? METAL : CONCRETE)
    kit.box('fine', at(x - s * (wide / 2 + 0.3), o + 0.1), u, 0.16, 0.14, 2.2, 0.24, [0.72, 0.68, 0.55])
    kit.box('bold', at(x, 0.75), u, Math.min(bay, 2.7), 1.5, -0.6, 0.72, CONCRETE)
    if (f === 'zeile' || f === 'platte') { kit.box('bold', at(x, 0.98), u, 2.4, 1.96, -0.6, 0.64, mul(CONCRETE, 0.9)); kit.box('fine', at(x - 1.25, 0.95), u, 0.04, 1.8, 0.95, 0.04, METAL); for (const q of [0.15, 1.8]) kit.box('fine', at(x - 1.25, q), u, 0.04, 0.04, 0, 0.95, METAL) }
    kit.lift(0)
  }
  function letters(x: number, o: number, wide: number, high: number, cols: number, rows: number): void {
    const z = 0.72
    kit.box('bold', at(x, o + 0.05), u, wide, 0.16, z, high, [0.50, 0.51, 0.52])
    const cw = wide / cols, ch = high / rows
    for (let i = 0; i < cols; i++) for (let k = 0; k < rows; k++) kit.box('fine', at(x - wide / 2 + (i + 0.5) * cw, o + 0.14), u, cw * 0.66, 0.012, z + (k + 0.62) * ch, Math.min(0.03, ch * 0.2), [0.09, 0.09, 0.09])
  }
  /** A framed window with its ledge, and the blind as somebody left it. */
  function sash(c: number, z: number, v: number): void {
    const o = side === 'living' && w.balconies ? pane : win, wide = 2 * o.halfW
    if (!fits(c, o.halfW) || z + o.sill + 2 * o.halfH > top) return
    // The shader draws a door the height of the floor on this wall: under a window it is wall.
    if (o === pane && pane.sill < 0.5) kit.box('bold', at(c, 0.02), u, wide + 0.12, 0.09, z + 0.06, 0.8, w.wall)
    kit.box('fine', at(c, 0.07), u, wide + 0.24, 0.18, z + (o === pane ? 0.86 : o.sill) - 0.09, 0.08, f === 'bloc-es' ? pale : METAL)
    blind(c, z, v, 0.02, o === pane ? 0.95 : undefined)
  }
  function blind(c: number, z: number, v: number, out: number, sill?: number): void {
    v = Math.abs(v)
    const o = side === 'living' && w.balconies ? pane : win, foot = z + (sill ?? o.sill), head = z + o.sill + 2 * o.halfH, r = ((v * 37) % 100) / 100
    if (!fits(c, o.halfW)) return
    if (flats) return
    const drop = (head - foot) * (r < 0.36 ? 0.12 : r < 0.62 ? 0.35 : r < 0.8 ? 0.62 : r < 0.9 ? 1 : 0.12)
    if (f !== 'bloc-es' && r < 0.62) return
    kit.box('fine', at(c, out), u, 2 * o.halfW, 0.07, head - drop, drop, BLINDS[(all >>> 6) % 100 < 75 ? (all >>> 7) % 3 : v % 4])
  }
  function washing(c: number, o: number, z: number, wide: number, v: number): void {
    const n = Math.max(2, Math.round(wide / 0.42))
    for (let q = 0; q < n; q++) { const t = (v * (q + 3)) % 97, l = 0.34 + (t % 5) * 0.11; if (t % 6) kit.box('fine', at(c - wide / 2 + (q + 0.5) * (wide / n), o), u, 0.24 + (t % 3) * 0.06, 0.02, z - l, l, CLOTHS[t % CLOTHS.length]) }
  }
  function plants(c: number, o: number, z: number, wide: number, v: number): void {
    kit.box('fine', at(c, o), u, wide, 0.18, z, 0.17, v % 3 ? [0.30, 0.13, 0.07] : WHITE)
    const n = Math.max(2, Math.round(wide / 0.5)), bloom: RGB = [[0.50, 0.05, 0.05], [0.55, 0.20, 0.30], [0.60, 0.58, 0.50], LEAF][v % 4] as RGB
    for (let q = 0; q < n; q++) { const x = c - wide / 2 + (q + 0.5) * (wide / n), t = (v * (q + 5)) % 89; kit.box('fine', at(x, o + 0.02), u, wide / n - 0.04, 0.24, z + 0.15, 0.12 + (t % 4) * 0.05, LEAF); if (t % 3) kit.box('fine', at(x, o + 0.07), u, 0.2, 0.2, z + 0.24 + (t % 4) * 0.04, 0.08, bloom) }
  }
  function ground(c: number, j: number): void {
    if (w.spare) return
    if (shafts.has(j) || shut(c, bay / 2)) return
    const o = openingOf(w.style, false, w.groundM, bay, w.windowM)
    if (!fits(c, o.halfW)) return
    kit.box('fine', at(c, 0.07), u, 2 * o.halfW + 0.24, 0.18, o.sill - 0.09, 0.08, f === 'bloc-es' ? pale : METAL)
    if (f === 'bloc-es') { for (let q = 0; q < 7; q++) kit.box('fine', at(c - o.halfW + (q + 0.5) * (o.halfW / 3.5), 0.1), u, 0.022, 0.03, o.sill, 2 * o.halfH, [0.05, 0.05, 0.05]); for (const z of [0.15, 0.85]) kit.box('fine', at(c, 0.1), u, 2 * o.halfW, 0.03, o.sill + z * 2 * o.halfH, 0.025, [0.05, 0.05, 0.05]) }
  }
  function pipes(xs: ReadonlyArray<number>): void {
    for (const x of xs) if (x > 0.1 && x < len - 0.1 && !shut(x, 0.06)) kit.box('fine', at(x, 0.09), u, 0.1, 0.1, 0, w.wallTopM - 0.7, f === 'blockrand' ? METAL : pale)
  }
}

/** What stands on the roof of a slab with lifts: a head over each of them, tanks, flues. `doors` in metres round the centre. */
export function housingRoof(s: Soup, h: HousingStyle, ring: ReadonlyArray<P2>, doors: ReadonlyArray<P2>, deckM: number, wall: RGB, lid: RGB, near: boolean): void {
  const inside = (p: P2): boolean => { let hit = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if (ring[i].y > p.y !== ring[j].y > p.y && p.x < ((ring[j].x - ring[i].x) * (p.y - ring[i].y)) / (ring[j].y - ring[i].y) + ring[i].x) hit = !hit; return hit }
  const u: P2 = { x: -h.face.y, y: h.face.x }, into = (p: P2, along: number, deep: number): P2 => ({ x: p.x + u.x * along - h.face.x * deep, y: p.y + u.y * along - h.face.y * deep })
  const fits = (c: P2, a: number, b: number): boolean => [[-a, -b], [a, -b], [a, b], [-a, b]].every(([i, j]) => inside(into(c, i, j)))
  const head = (c: P2, a: number, b: number, high: number, t: RGB): boolean => {
    if (!fits(c, a + 0.35, b + 0.35)) return false
    s.box(c, u, a, b, deckM - 0.05, deckM + high, t, lid); s.box(c, u, a + 0.18, b + 0.18, deckM + high, deckM + high + 0.14, t, lid)
    return true
  }
  const danchi = h.family === 'danchi', metal: RGB = [0.50, 0.51, 0.51]
  for (const [i, d] of doors.entries()) {
    const deep = [4.6, 3.6, 5.8].find((q) => fits(into(d, 0, q), 2.1, 1.7))
    if (deep === undefined) continue
    if (!danchi) { const c = into(d, 0, deep); head(c, 1.9, 1.5, h.family === 'bloc-es' ? 2.7 : 1.5, wall); if (near) { const v = into(d, 3.4, deep); if (fits(v, 0.6, 0.6)) { s.box(v, u, 0.5, 0.32, deckM, deckM + 1.5, wall); s.box(v, u, 0.6, 0.42, deckM + 1.5, deckM + 1.6, metal) } } }
    // Water for the block stands on its roof, on legs.
    else if (i === 0 || i === doors.length - 1) {
      const c = into(d, i ? -9 : 9, deep)
      if (!fits(c, 2.2, 1.7)) continue
      for (const [a, b] of [[-1.7, -1.2], [1.7, -1.2], [1.7, 1.2], [-1.7, 1.2]]) s.box(into(c, a, b), u, 0.09, 0.09, deckM, deckM + 1.2, metal)
      s.box(c, u, 1.9, 1.4, deckM + 1.2, deckM + 3.3, [0.60, 0.62, 0.62], [0.66, 0.68, 0.68]); if (near) for (const k of [-0.63, 0.63]) s.box(into(c, k, 0), u, 0.03, 1.43, deckM + 1.2, deckM + 3.33, metal)
    }
  }
}
