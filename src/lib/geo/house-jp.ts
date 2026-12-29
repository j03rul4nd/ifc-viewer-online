// ─── house-jp ─────────────────────────────────────────────────────────────────
// WHAT TELLS A SMALL JAPANESE HOUSE from any other small house once one stands before
// it: a plain wide leaf with a slit of glass and a long bar to pull, a lamp under the
// little roof, windows in grey aluminium with the box their steel shutters roll into,
// the outdoor half of an air conditioner on the ground, the water heater on the side
// wall, poles over the balcony with the washing on them, a belt between the floors.
//
// All of it typical, from the building's id: an ESTIMATE like the rest of the front.
//
// PURE: copies of house-relief's box, metres.

import type { P2, RGB } from './building-soup'
import type { ReliefKit, ReliefWall } from './house-relief'

type At = (along: number, out: number) => P2

const ALU: RGB = [0.44, 0.45, 0.46], BLACK: RGB = [0.045, 0.045, 0.048], UNIT: RGB = [0.62, 0.62, 0.60], GRILLE: RGB = [0.12, 0.12, 0.125], GLASS: RGB = [0.036, 0.04, 0.044], PIPE: RGB = [0.56, 0.55, 0.52]
const LEAVES: RGB[] = [[0.17, 0.095, 0.05], [0.07, 0.062, 0.055], [0.24, 0.15, 0.085], [0.34, 0.34, 0.33], [0.10, 0.055, 0.032]]
const CLOTHS: RGB[] = [[0.72, 0.72, 0.70], [0.14, 0.22, 0.38], [0.70, 0.70, 0.67], [0.52, 0.16, 0.14], [0.62, 0.58, 0.46], [0.46, 0.58, 0.64]]
/** Over 1: a fitting, lit after dark (house-relief-layer). */
const LAMP: RGB = [1.75, 1.62, 1.38]

/** The way in, its middle at `c`, `up` over the pavement. */
export function jpDoor(kit: ReliefKit, at: At, u: P2, c: number, up: number, h: number): void {
  const leaf = LEAVES[(h >>> 11) % LEAVES.length], s = h & 1 ? 1 : -1, high = 2.25
  kit.box('bold', at(c, 0.02), u, 1.44, 0.12, up, high + 0.06, ALU)
  kit.box('bold', at(c - s * 0.2, 0.07), u, 0.94, 0.06, up + 0.03, high - 0.03, leaf)
  // Fixed glass beside the leaf, and the slit in it.
  kit.box('fine', at(c + s * 0.5, 0.07), u, 0.32, 0.05, up + 0.1, high - 0.18, GLASS)
  kit.box('fine', at(c - s * 0.02, 0.102), u, 0.09, 0.012, up + 0.35, 1.6, GLASS)
  kit.box('fine', at(c + s * 0.16, 0.14), u, 0.035, 0.05, up + 0.62, 0.95, ALU)
  // A little roof with a lamp under it, the step, the letter box with its bell.
  kit.box('bold', at(c, 0.5), u, 1.9, 1.0, up + high + 0.22, 0.12, BLACK)
  kit.box('fine', at(c, 0.42), u, 0.3, 0.2, up + high + 0.17, 0.05, LAMP)
  kit.box('bold', at(c, 0.5), u, 1.7, 1.0, up - 0.15, 0.15, [0.40, 0.39, 0.37])
  kit.box('fine', at(c + s * 0.95, 0.1), u, 0.3, 0.16, up + 1.05, 0.34, h & 2 ? BLACK : ALU)
}

/** Round one window: a thin metal frame, over the lower ones the box of the shutter. */
export function jpWindow(kit: ReliefKit, at: At, u: P2, w: ReliefWall, c: number, z: number, o: { halfW: number; sill: number; halfH: number }, dice: number, low: boolean): void {
  const wide = 2 * o.halfW + 0.12, foot = z + o.sill, head = foot + 2 * o.halfH
  kit.box('fine', at(c, 0.05), u, wide + 0.04, 0.14, foot - 0.07, 0.07, ALU)
  if (w.spare) return
  if (dice < 0.62) kit.box('fine', at(c, 0.09), u, wide + 0.12, 0.2, head, 0.24, mixed(w.wall)); else kit.box('fine', at(c, 0.04), u, wide, 0.1, head, 0.06, ALU)
  for (const s of [-1, 1]) kit.box('fine', at(c + s * (o.halfW + 0.03), 0.035), u, 0.06, 0.08, foot, 2 * o.halfH, ALU)
  // The machine stands on the ground under its window, or hangs under one upstairs.
  if (low ? dice > 0.45 && dice < 0.80 : dice > 0.86) {
    const g = low ? 0.08 : foot - 0.78
    kit.box('bold', at(c, 0.3), u, 0.8, 0.3, g, 0.6, UNIT); kit.box('fine', at(c - 0.1, 0.455), u, 0.46, 0.012, g + 0.08, 0.44, GRILLE)
    kit.box('fine', at(c + 0.52, 0.05), u, 0.08, 0.08, g + 0.3, low ? 1.9 : 0.9, PIPE)
  }
}
const mixed = (c: RGB): RGB => [c[0] * 0.8 + 0.08, c[1] * 0.8 + 0.08, c[2] * 0.8 + 0.08]

/** Over a balcony floor at `z`: two poles on their arms, and on some the washing. */
export function dryingPoles(kit: ReliefKit, at: At, u: P2, c: number, wide: number, deep: number, z: number, dice: number): void {
  if (wide < 1.6) return
  kit.box('fine', at(c, deep - 0.22), u, wide - 0.3, 0.035, z + 1.62, 0.035, ALU)
  for (const s of [-1, 1]) kit.box('fine', at(c + s * (wide / 2 - 0.35), deep / 2 - 0.05), u, 0.04, deep, z + 1.58, 0.045, ALU)
  if (dice > 0.5) return
  // Two or three things on it: sheets are wide, shirts are not.
  let x = c - wide / 2 + 0.45
  for (let k = 0; k < 3; k++) {
    const t = Math.floor(dice * 997 * (k + 3)) % 97, l = t % 4 === 0 ? 1.1 : 0.45
    if (x + l > c + wide / 2 - 0.35) break
    kit.box('fine', at(x + l / 2, deep - 0.22), u, l, 0.02, z + 1.62 - (l > 1 ? 0.95 : 0.62), l > 1 ? 0.95 : 0.62, CLOTHS[t % CLOTHS.length])
    x += l + 0.12 + (t % 3) * 0.1
  }
}

/** What runs along a wall of it: the belt between the floors, the rain pipe, and on a side wall the heater and the meters. */
export function jpWall(kit: ReliefKit, at: At, u: P2, w: ReliefWall, len: number, storeys: number, h: number): void {
  if (len < 2.4) return
  if (storeys > 0 && (h >>> 6) % 3 > 0) kit.box('fine', at(len / 2, 0.025), u, len + 0.04, 0.07, w.groundM - 0.12, 0.16, (h >>> 6) % 3 === 1 ? ALU : mixed(w.wall))
  kit.box('fine', at(len / 2, 0.02), u, len + 0.04, 0.06, -0.8, 1.12, [0.40, 0.39, 0.38])
  if (w.spare) return
  kit.box('fine', at(len - 0.16, 0.08), u, 0.075, 0.075, 0.1, w.wallTopM - 0.5, PIPE)
  if (!w.front && len > 4 && (h >>> 9) % 5 < 2) {
    const x = 1.1 + ((h >>> 12) % 5) * 0.12
    if (w.bayM / 2 - w.windowM / 2 > 0.3 || x < w.bayM / 2 - w.windowM / 2) kit.box('bold', at(Math.min(0.42, len / 2), 0.13), u, 0.46, 0.24, 1.0, 0.75, UNIT)
  }
}
