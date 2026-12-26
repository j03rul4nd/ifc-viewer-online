// ─── street-forms ─────────────────────────────────────────────────────────────
// THE ORDINARY BUILDINGS OF AN EAST ASIAN CITY, each front with what makes it one:
//
//   zakkyo  a narrow building with another business on every floor: tiles, bands of
//           windows, a way in that stands back from the street, and on one in three an
//           open stair cut into the front from the pavement to the roof.
//   office  bigger or taller: spandrels, mullions or piers that stand out of the glass,
//           a belt over the ground floor, a canopy over the doors, a crown on the roof.
//   flats   lived in: those are drawn by housing-front (family `mansion`).
//
// Which one a building is comes from its use, floor area, height and from how much
// trade is mapped round it (mall-kinds, `streetForm`). What it looks like is an ESTIMATE
// from its id. A wall that has a neighbour against it is blank, as it is there.
//
// The windows are the facade shader's; every body is a copy of the box or the balcony of
// house-relief: no draw call of its own. PURE: metres in, copies out.

import type { FacadeTypology } from './building-mesh'
import type { P2, RGB } from './building-soup'
import { hashId, variate } from './feature-variation'
import { GLASS, IRON, SOLID, type Railing, type ReliefKit, type ReliefWall } from './house-relief'
import type { StoreStyle } from './mall-kinds'

export type StreetForm = 'zakkyo' | 'office' | 'flats'
export interface StreetStyle { form: StreetForm; faces: StoreStyle['faces'] }

/** What a wall looks at: the street, open ground, or a neighbour a step away. */
export type StreetSide = 'front' | 'side' | 'gap'

/** Patterns 6 and 7 of the facade shader: small tiles, with a band of glass to a bay or a framed window. */
const TILED_BAND = 6, TILED_SASH = 7
const SHUTTER = [0.42, 0.43, 0.44] as const
const DECK: RGB[] = [[0.50, 0.51, 0.50], [0.44, 0.46, 0.46], [0.40, 0.45, 0.42]]
const ZAKKYO: FacadeTypology = {
  palette: [[0.84, 0.82, 0.77], [0.50, 0.38, 0.31], [0.76, 0.70, 0.60], [0.66, 0.66, 0.64], [0.88, 0.87, 0.84], [0.42, 0.42, 0.42], [0.60, 0.44, 0.36], [0.72, 0.73, 0.72], [0.36, 0.30, 0.27], [0.80, 0.75, 0.66]],
  roofTones: DECK, shutterTone: SHUTTER, groundFloorM: 3.6, storeyM: 3.35, bayM: 2.45, windowWidthM: 1.6, balconyProbability: 0, rhythms: [TILED_BAND, TILED_BAND, TILED_SASH],
}
const OFFICE: FacadeTypology = {
  palette: [[0.74, 0.73, 0.70], [0.60, 0.56, 0.50], [0.82, 0.81, 0.78], [0.52, 0.54, 0.56], [0.70, 0.63, 0.54], [0.40, 0.41, 0.43]],
  roofTones: DECK, shutterTone: SHUTTER, groundFloorM: 4.8, storeyM: 3.8, bayM: 3.2, windowWidthM: 2.6, balconyProbability: 0, curtain: true, rhythms: [0, 1, 2, 3, 0, 2],
}
/** The walls of a form; null for what other modules dress. */
export const streetTypology = (s: StreetStyle): FacadeTypology | null => (s.form === 'zakkyo' ? ZAKKYO : s.form === 'office' ? OFFICE : null)

const mul = (c: RGB, k: number): RGB => [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)]
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
const WHITE: RGB = [0.70, 0.69, 0.66], DARK: RGB = [0.035, 0.04, 0.046], SHADE: RGB = [0.10, 0.10, 0.105], METAL: RGB = [0.40, 0.41, 0.42], STEEL: RGB = [0.16, 0.165, 0.17]
const CONCRETE: RGB = [0.44, 0.43, 0.41], UNIT: RGB = [0.62, 0.62, 0.60], TANK: RGB = [0.60, 0.61, 0.58]
/** Over 1 a box is a fitting: opal by day, lit after dark (house-relief-layer). */
const LAMP: RGB = [1.75, 1.62, 1.38]
/** The plates of the tenants: colours, never a name. */
const PLATES: RGB[] = [[0.62, 0.61, 0.58], [0.10, 0.16, 0.30], [0.62, 0.61, 0.58], [0.42, 0.06, 0.05], [0.07, 0.20, 0.13], [0.55, 0.38, 0.06]]

/** What is cut out of a front: the way in, or a stair from the street to the roof. Metres along the wall and over the building's foot. */
export interface StreetCut { kind: 'lobby' | 'stair'; c: number; half: number; z0: number; z1: number; bay: readonly [number, number] }
type Fit = Pick<ReliefWall, 'lengthM' | 'u0' | 'bayM' | 'groundM' | 'storeyM' | 'wallTopM' | 'seed' | 'footM' | 'taken'> & { len: number }

/** The recess of a zakkyo's front, in the bay at one of its ends that no mapped shop has. */
export function streetCut(w: Fit): StreetCut | null {
  const foot = w.footM ?? 0, bays = w.bayM > 0 ? Math.round(w.lengthM / w.bayM) : 0
  if (!bays || w.u0 > 0.05 || w.len < w.lengthM - 0.05 || w.lengthM < 3.4 || foot > 1) return null
  const floors = Math.round((w.wallTopM - w.groundM) / w.storeyM), first = variate(w.seed, 501) < 0.5 ? 0 : bays - 1
  const j = [first, bays - 1 - first].find((q) => !w.taken?.some(([p, r]) => q * w.bayM < r - 0.05 && (q + 1) * w.bayM > p + 0.05))
  if (j === undefined) return null
  const c = (j + 0.5) * w.bayM, bay = [j * w.bayM, (j + 1) * w.bayM] as const, z0 = foot + 0.04
  if (floors >= 3 && bays >= 2 && w.bayM >= 1.95 && variate(w.seed, 502) < 0.36) return { kind: 'stair', c, half: Math.min(1.25, w.bayM / 2 - 0.16), z0, z1: w.wallTopM - 1.25, bay }
  const z1 = Math.min(foot + 2.75, w.groundM - 0.55)
  return z1 - z0 < 2.1 ? null : { kind: 'lobby', c, half: Math.min(1.2, w.bayM / 2 - 0.2), z0, z1, bay }
}

/** How far a zakkyo's front has its ledges, piers or balconies out of the wall, metres: a sign hangs before them. */
export const standsOut = (seed: string): number => (variate(seed, 503) < BALCONIED ? 0.84 : variate(seed, 503) < BANDED ? 0.18 : 0.30)
const BALCONIED = 0.30, BANDED = 0.72

/** One straight wall of a zakkyo or an office. `lead`: the front with the doors, and what was cut out of it for them. `near`: worth its small parts. */
export function streetWall(kit: ReliefKit, w: ReliefWall, form: 'zakkyo' | 'office', side: StreetSide, lead: boolean | StreetCut, near: boolean): void {
  const dx = w.b.x - w.a.x, dy = w.b.y - w.a.y, len = Math.hypot(dx, dy)
  if (len < 1.2) return
  const u: P2 = { x: dx / len, y: dy / len }, n: P2 = { x: u.y, y: -u.x }
  const at = (along: number, out: number): P2 => ({ x: w.a.x + u.x * along + n.x * out, y: w.a.y + u.y * along + n.y * out })
  const h = hashId(`${w.seed}#str`), dice = (c: number): number => variate(w.seed, c)
  const storeys = Math.max(0, Math.round((w.topM - 0.98 - w.groundM) / w.storeyM)), floorZ = (k: number): number => w.groundM + k * w.storeyM
  const pale = mix(mul(w.wall, 1.12), WHITE, 0.25), bays = w.bayM > 0 ? Math.max(1, Math.round(w.lengthM / w.bayM)) : 0, edge = (j: number): number => j * w.bayM - w.u0
  if (form === 'office') office(); else if (side === 'gap') blind(); else if (side === 'side') rear(); else front()

  /** A blank wall is blank for a reason, and what serves the floors runs down it. */
  function blind(): void {
    if (w.wallTopM < 8 || len < 4) return
    const x = len * (0.25 + 0.5 * dice(520)), deep = 0.34
    kit.box('bold', at(x, deep / 2 + 0.05), u, 0.42, deep, w.groundM * 0.8, w.wallTopM - w.groundM * 0.8 + 0.9, METAL)
    kit.box('fine', at(Math.min(len - 0.3, x + 1.1), 0.09), u, 0.11, 0.11, 0, w.wallTopM - 0.6, mul(w.wall, 0.85))
    if (near) for (let k = 0; k < storeys; k += 2) kit.box('fine', at(x > len / 2 ? x - 1.5 : x + 2.2, 0.08), u, 0.3, 0.16, floorZ(k) + 2.3, 0.3, UNIT)
  }

  /** The back: units under the windows, a duct from the kitchens, a steel stair where nothing else is the way out. */
  function rear(): void {
    blind()
    if (bays && near) for (let k = 0; k < storeys; k++) {
      const c = edge((k * 3 + (h >>> 3)) % bays) + w.bayM / 2
      if (c > 0.6 && c < len - 0.6 && ((h >>> (k % 16)) & 1)) { kit.box('bold', at(c, 0.24), u, 0.82, 0.32, floorZ(k) + 0.14, 0.62, UNIT); kit.box('fine', at(c, 0.2), u, 0.95, 0.4, floorZ(k) + 0.08, 0.06, STEEL) }
    }
    if (dice(502) < 0.36 || storeys < 3 || len < 6.5) return
    const wide = 2.7, c = dice(521) < 0.5 ? wide / 2 + 0.4 : len - wide / 2 - 0.4
    for (let k = 0; k < storeys; k++) { kit.balcony(at(c, 0), u, wide, 1.3, floorZ(k), 1.1, METAL, IRON); kit.box('bold', at(c, 0.95), u, wide - 0.5, 0.6, floorZ(k) - w.storeyM / 2, 0.09, METAL) }
    for (const q of [-1, 1]) kit.box('bold', at(c + q * (wide / 2 - 0.1), 1.22), u, 0.13, 0.13, 0, floorZ(storeys - 1) + 1.1, METAL)
  }

  function front(): void {
    const cut = typeof lead === 'object' ? lead : null, way = dice(503), end = w.wallTopM
    /** From the cut stair on, the front is what is beside it. */
    const from = cut?.kind === 'stair' && cut.c < len / 2 ? cut.bay[1] : 0, to = cut?.kind === 'stair' && cut.c > len / 2 ? cut.bay[0] : len, mid = (from + to) / 2, wide = to - from
    // The foot: a course of dark stone, broken where people go in or a shop opens.
    let x = -0.03
    for (const [p, q] of [...(w.taken ?? [])].sort((a, b) => a[0] - b[0]).concat([[len + 0.03, len + 0.03]])) { if (p - x > 0.12) kit.box('fine', at((x + p) / 2, 0.02), u, p - x, 0.08, -1, 1.32, SHADE); x = Math.max(x, q) }
    // A lip over the ground floor, where shutters roll up behind it.
    kit.box('bold', at(len / 2, 0.11), u, len + 0.02, 0.24, w.groundM - 0.24, 0.3, way < 0.5 ? pale : SHADE)
    if (wide > 1.5) {
      if (way < BALCONIED) {
        // A narrow balcony on every floor, for the machines and for a way out.
        const rail: Railing = dice(504) < 0.45 ? SOLID : dice(504) < 0.8 ? IRON : GLASS
        for (let k = 0; k < storeys; k++) {
          const z = floorZ(k)
          if (z + 2 > end) break
          kit.balcony(at(mid, 0), u, wide - 0.24, 0.82, z, 1.1, pale, rail)
          for (let j = 0; j < bays; j++) { const c = edge(j) + w.bayM * 0.3; if (c > from + 0.6 && c < to - 0.6 && (h >>> ((j * 5 + k * 3) % 24)) & 1) kit.box('bold', at(c, 0.4), u, 0.8, 0.3, z + 0.02, 0.6, UNIT) }
        }
        for (const q of [from + 0.09, to - 0.09]) kit.box('bold', at(q, 0.42), u, 0.16, 0.84, w.groundM, end - w.groundM - 0.1, pale)
      } else if (way < BANDED) {
        // Bands: a ledge under the glass and one over it, that drip and throw a shade.
        for (let k = 0; k < storeys; k++) {
          const z = floorZ(k)
          if (z + 2.2 > end) break
          kit.box('fine', at(mid, 0.09), u, wide - 0.1, 0.2, z + 0.84, 0.09, METAL)
          kit.box('fine', at(mid, 0.07), u, wide - 0.1, 0.16, z + 2.34, 0.08, pale)
        }
        if (dice(505) < 0.6) for (const q of [from + 0.17, to - 0.17]) kit.box('bold', at(q, 0.1), u, 0.34, 0.22, w.groundM, end - w.groundM, pale)
      } else {
        // Piers from the first floor to the roof, and the slab edges set between them.
        for (let j = 0; j <= bays; j++) { const c = Math.max(from + 0.16, Math.min(to - 0.16, edge(j))); if (edge(j) > from - 0.1 && edge(j) < to + 0.1) kit.box('bold', at(c, 0.15), u, 0.32, 0.32, w.groundM, end - w.groundM, pale) }
        for (let k = 1; k < storeys; k++) kit.box('fine', at(mid, 0.05), u, wide - 0.2, 0.12, floorZ(k) - 0.18, 0.32, mul(w.wall, 0.86))
      }
    }
    if (cut) { kit.lift(0); if (cut.kind === 'stair') stair(cut); else lobby(cut) }
    if (near) kit.box('fine', at(cut && cut.c < len / 2 ? len - 0.14 : 0.14, 0.09), u, 0.1, 0.1, 0, end - 0.5, mul(w.wall, 0.8))
  }

  /** Five sides of a hole in the wall. */
  function shell(c: StreetCut, deep: number, tone: RGB, floor: RGB): void {
    const tall = c.z1 - c.z0
    kit.box('bold', at(c.c, -deep), u, 2 * c.half + 0.1, 0.08, c.z0, tall, tone)
    for (const q of [-1, 1]) kit.box('bold', at(c.c + q * (c.half + 0.03), -deep / 2), u, 0.06, deep, c.z0, tall, mul(tone, 0.92))
    kit.box('bold', at(c.c, -deep / 2), u, 2 * c.half + 0.1, deep, c.z1, 0.08, mul(tone, 0.8))
    kit.box('bold', at(c.c, -deep / 2 + 0.04), u, 2 * c.half, deep + 0.08, c.z0 - 0.4, 0.4, floor)
  }
  function plates(x: number, out: number, z: number): void {
    // One plate a floor, by the way in: who is on which.
    if (near) for (let k = 0; k < Math.min(9, storeys + 1); k++) kit.box('fine', at(x, out), u, 0.4, 0.05, z + k * 0.17, 0.145, PLATES[(h >>> (k % 12)) % PLATES.length])
  }

  function lobby(c: StreetCut): void {
    const deep = 1.45, tone = mix(w.wall, [0.40, 0.38, 0.35], 0.5), s = c.c < len / 2 ? 1 : -1, wide = Math.min(1.5, 2 * c.half - 0.5)
    shell(c, deep, tone, CONCRETE)
    // Glass doors at the back, the letter boxes beside them, a lamp in the ceiling.
    const x = c.c - s * (c.half - wide / 2 - 0.08), high = Math.min(2.2, c.z1 - c.z0 - 0.12)
    kit.box('bold', at(x, -deep + 0.07), u, wide + 0.12, 0.08, c.z0, high + 0.08, METAL); kit.box('bold', at(x, -deep + 0.1), u, wide, 0.08, c.z0 + 0.06, high - 0.06, DARK)
    kit.box('fine', at(x, -deep + 0.15), u, 0.05, 0.04, c.z0, high, METAL); kit.box('fine', at(x + 0.1, -deep + 0.18), u, 0.035, 0.05, c.z0 + 0.8, 0.6, METAL)
    kit.box('fine', at(c.c, -deep * 0.45), u, 2 * c.half - 0.5, 0.22, c.z1 - 0.05, 0.05, LAMP)
    const side = c.c + s * (c.half - 0.05)
    kit.box('fine', at(side, -deep * 0.55), n, 0.8, 0.1, c.z0 + 0.7, 1.0, METAL)
    if (near) for (let k = 0; k < 4; k++) kit.box('fine', at(side - s * 0.055, -deep * 0.55), n, 0.74, 0.02, c.z0 + 0.86 + k * 0.23, 0.03, STEEL)
    plates(c.c + s * (c.half + 0.24), 0.05, c.z0 + 1.0)
    for (const q of [-1, 1]) kit.box('fine', at(c.c + q * (c.half + 0.04), 0.03), u, 0.1, 0.12, c.z0, c.z1 - c.z0 + 0.1, METAL)
    kit.box('fine', at(c.c, 0.03), u, 2 * c.half + 0.18, 0.12, c.z1, 0.1, METAL)
  }

  /** Half landings at the street with a rail before them, the flights behind in the shade, a lamp over each. */
  function stair(c: StreetCut): void {
    const deep = 1.5, tone = mix(w.wall, CONCRETE, 0.45), rail: Railing = dice(506) < 0.6 ? SOLID : IRON, wide = 2 * c.half
    shell(c, deep, tone, CONCRETE)
    for (let k = 0; k < storeys; k++) {
      const z = floorZ(k) - w.storeyM * 0.42
      if (z < c.z0 + 2.15 || z + 1.2 > c.z1) continue
      kit.balcony(at(c.c, -0.96), u, wide + 0.08, 0.98, z, 1.12, rail === SOLID ? pale : METAL, rail)
      // Two flights as one sees them from the pavement: undersides, one going each way.
      kit.box('bold', at(c.c - wide * 0.25, -1.2), u, wide * 0.46, 0.5, z - 0.62, 0.16, mul(tone, 0.8)); kit.box('bold', at(c.c + wide * 0.25, -1.2), u, wide * 0.46, 0.5, z + 0.66, 0.16, mul(tone, 0.8))
      kit.box('fine', at(c.c, -0.5), u, 0.62, 0.14, z - 0.2, 0.06, LAMP)
    }
    kit.box('fine', at(c.c, -0.6), u, 0.62, 0.14, Math.min(c.z1 - 0.06, w.groundM + 0.4), 0.06, LAMP)
    // At its foot: the letter boxes, and the plates of the tenants.
    kit.box('fine', at(c.c + wide * 0.22, -deep + 0.12), u, wide * 0.4, 0.14, c.z0 + 0.7, 1.0, METAL)
    plates(c.c + (c.c < len / 2 ? 1 : -1) * (c.half + 0.24) * (w.bayM / 2 > c.half + 0.45 ? 1 : 0.62), w.bayM / 2 > c.half + 0.45 ? 0.05 : -deep + 0.1, c.z0 + 1.0)
  }

  // ── Offices ──────────────────────────────────────────────────────────────────
  function office(): void {
    if (side === 'gap' || !bays) { blind(); return }
    const p = w.style, S = w.storeyM, top = w.topM - 1.1, tone = p === 1 ? METAL : pale, tall = storeys >= 10
    const fits = (x: number): boolean => x > -0.05 && x < len + 0.05
    for (let k = 0; k <= storeys; k++) {
      const z = floorZ(k)
      if (z > top) break
      // Where the glass stops, the slab and what hides it come out to the line of the piers.
      if (p === 0) kit.box('bold', at(len / 2, 0.10), u, len + 0.2, 0.22, z - 0.78, 1.6, pale)
      else if (p === 1) kit.box(tall ? 'bold' : 'fine', at(len / 2, 0.045), u, len + 0.08, 0.11, z - 0.12, 0.40, STEEL)
      else if (p === 3) kit.box('bold', at(len / 2, 0.15), u, len + 0.3, 0.32, z - 0.54, 1.2, pale)
    }
    for (let j = 0; j <= bays; j++) {
      const x = edge(j)
      if (!fits(x) || (p === 0 && !near)) continue
      if (p === 0) kit.box('fine', at(x, 0.05), u, 0.07, 0.12, w.groundM, top - w.groundM, METAL)
      else if (p === 1) kit.box('fine', at(x, 0.09), u, 0.07, 0.2, 0, top, METAL)
      else if (p === 2) kit.box('bold', at(x, 0.2), u, 0.62, 0.42, 0, top + 0.2, pale)
      else kit.box('bold', at(x, 0.17), u, 0.78, 0.38, 0, top + 0.2, pale)
    }
    // The base: a belt over the ground floor, and on a tower one more where its podium would end.
    kit.box('bold', at(len / 2, 0.24), u, len + 0.4, 0.5, w.groundM - 0.42, 0.5, tone)
    if (tall) kit.box('bold', at(len / 2, 0.30), u, len + 0.6, 0.62, floorZ(2) - 0.5, 0.95, tone)
    // The crown: a frame that goes on over the roof and hides the machines.
    if (storeys >= 6) {
      const over = tall ? 3.4 : 2.1, way = dice(511)
      kit.box('bold', at(len / 2, 0.16), u, len + 0.3, 0.4, w.wallTopM - 0.5, 0.5, tone)
      if (way < 0.6) {
        kit.box('bold', at(len / 2, -0.5), u, len - 0.9, 0.24, w.wallTopM + over - 0.45, 0.45, tone)
        for (let j = 0; j <= bays; j++) { const x = Math.max(0.55, Math.min(len - 0.55, edge(j))); if (fits(edge(j))) kit.box('bold', at(x, -0.5), u, 0.16, 0.24, w.wallTopM - 0.6, over + 0.2, tone) }
        for (let k = 0; k < (near ? 5 : 0); k++) kit.box('fine', at(len / 2, -0.52), u, len - 1, 0.1, w.wallTopM + 0.2 + (k * (over - 0.8)) / 5, 0.12, METAL)
      } else kit.box('bold', at(len / 2, -0.9), u, Math.max(1, len - 1.7), 0.2, w.wallTopM - 0.6, over, mul(pale, 0.85))
    }
    if (lead && len > 7) {
      // The doors, under a roof with its lamps, between two glass cheeks.
      const wide = Math.min(8, len * 0.36), c = len * (0.36 + 0.28 * dice(512)), foot = w.footM ?? 0, deep = 2.1
      if (w.taken?.some(([a, b]) => c + wide / 2 > a && c - wide / 2 < b)) return
      kit.lift(foot)
      kit.box('bold', at(c, deep / 2 + 0.2), u, wide, deep, 3.05, 0.22, p === 1 ? METAL : pale); kit.box('fine', at(c, deep + 0.26), u, wide + 0.06, 0.05, 3.0, 0.32, STEEL)
      for (let q = -1; q <= 1; q++) kit.box('fine', at(c + (q * wide) / 3, deep * 0.6), u, wide * 0.2, 0.14, 3.0, 0.05, LAMP)
      kit.box('bold', at(c, 0.35), u, wide * 0.7, 0.62, 0.04, 2.9, DARK)
      for (let q = -2; q <= 2; q++) kit.box('fine', at(c + (q * wide * 0.7) / 4, 0.67), u, 0.07, 0.05, 0.04, 2.9, METAL)
      kit.box('fine', at(c, 0.67), u, wide * 0.7, 0.05, 2.2, 0.08, METAL)
      kit.lift(0)
    }
  }
}

/** Machines on a flat roof: what a zakkyo has up there beside its stair head. `c`, `r`: middle and radius of the free deck. */
export function streetRoof(kit: ReliefKit, seed: string, c: P2, u: P2, r: number, deckM: number, near: boolean): void {
  if (r < 1.9) return
  const v: P2 = { x: -u.y, y: u.x }, at = (i: number, j: number): P2 => ({ x: c.x + u.x * i + v.x * j, y: c.y + u.y * i + v.y * j }), q = r * 0.62
  const count = Math.min(near ? 5 : 3, 1 + Math.floor(r * 0.8)), s = variate(seed, 530) < 0.5 ? 1 : -1
  for (let k = 0; k < count; k++) { kit.box('bold', at(-q + 0.5 + (k * 2 * q) / count, s * q), u, 0.95, 0.42, deckM + 0.12, 1.25, UNIT); if (near) kit.box('fine', at(-q + 0.5 + (k * 2 * q) / count, s * (q + 0.215)), u, 0.62, 0.02, deckM + 0.55, 0.62, SHADE) }
  // The transformer in its cabinet; on old ones the water on legs.
  if (variate(seed, 531) < 0.5) kit.box('bold', at(-q * 0.6, -s * q * 0.9), u, 1.9, 1.0, deckM + 0.1, 2.0, [0.52, 0.53, 0.50])
  else if (r > 2.6) { kit.box('bold', at(q * 0.7, -s * q * 0.8), u, 1.4, 1.4, deckM + 1.0, 1.7, TANK); kit.box('bold', at(q * 0.7, -s * q * 0.8), u, 1.1, 1.1, deckM, 1.0, STEEL) }
}
