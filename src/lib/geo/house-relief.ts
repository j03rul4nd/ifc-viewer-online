// ─── house-relief ─────────────────────────────────────────────────────────────
// What stands out of a house wall: sills, lintels and cornices, balconies with their
// railings, glazed galleries, bay windows, doors with steps and a hood, porches, garages.
//
// The windows themselves are drawn per pixel by the facade shader, on a grid that is
// decided here in the same numbers (`openingOf`), so a sill lies under its window and a
// balcony before its door. Only what has a silhouette or throws a shadow is a body, and
// every body is a copy of one box or one balcony (house-relief-layer): a district is a
// handful of draws, and a square that is too small to see is none.
//
// Nobody mapped any of it. It is an estimate by family, seeded by the building's id.
//
// PURE: metres, no three.

import { hashId, variate } from './feature-variation'
import { dryingPoles, jpDoor, jpWall, jpWindow } from './house-jp'
import type { P2, RGB } from './building-soup'

/** Numbers of one box: middle of the foot (x, y, z), direction (x, y), length, depth, height, colour. */
export const BOX_STRIDE = 11
/** The same, and the kind of railing. */
export const BALCONY_STRIDE = 12
export type Railing = 0 | 1 | 2 | 3
export const IRON: Railing = 0
export const SOLID: Railing = 1
export const GLASS: Railing = 2
export const WOOD: Railing = 3

/** The copies, in metres round the anchor. `fine` is gone sooner than `bold`. */
export class ReliefKit {
  fine: number[] = []
  bold: number[] = []
  balconies: number[] = []
  private ox = 0
  private oy = 0
  private oz = 0
  private up = 0

  /** Where the building's own frame stands. */
  from(x: number, y: number, z: number): void { this.ox = x; this.oy = y; this.oz = z }
  /** Until told otherwise everything stands this much higher: a door where the ground is. */
  lift(up: number): void { this.up = up }
  /** A box whose middle in plan is `c`, `long` along `u`, `deep` across, from `z0` up. */
  box(list: 'fine' | 'bold', c: P2, u: P2, long: number, deep: number, z0: number, high: number, t: RGB): void {
    if (long <= 0 || deep <= 0 || high <= 0) return
    this[list].push(this.ox + c.x, this.oy + c.y, this.oz + this.up + z0, u.x, u.y, long, deep, high, t[0], t[1], t[2])
  }
  balcony(c: P2, u: P2, wide: number, deep: number, floorZ: number, high: number, t: RGB, rail: Railing): void {
    this.balconies.push(this.ox + c.x, this.oy + c.y, this.oz + this.up + floorZ, u.x, u.y, wide, deep, high, t[0], t[1], t[2], rail)
  }
  get empty(): boolean { return this.fine.length + this.bold.length + this.balconies.length === 0 }
}

/** The opening the shader draws in a storey: half width, sill over the floor, half height. */
export function openingOf(style: number, french: boolean, storeyM: number, bayM: number, windowM: number): { halfW: number; sill: number; halfH: number } {
  const H = storeyM
  if (style === 2 || style === 6) return { halfW: Math.max(0.6, bayM * 0.5 - 0.2), sill: french ? 0.12 : 0.95, halfH: (french ? Math.min(H - 0.62, 2.35) : Math.min(H - 1.6, 1.35)) / 2 }
  const plain = style === 3 /* 4 and 5, estates, open like a sash */, halfW = Math.min(plain ? windowM * 1.12 : windowM, bayM * 0.66) / 2
  return { halfW, sill: french ? 0.12 : plain ? 0.45 : 0.88, halfH: (french ? Math.min(H - 0.62, 2.35) : plain ? Math.min(H - 0.95, 2.05) : Math.min(H - 1.45, 1.6)) / 2 }
}

export type ReliefFamily = 'eixample' | 'old-town' | 'street' | 'terrace-gb' | 'canal-nl' | 'house-jp' | 'house-us' | 'row-us' | 'house-north' | 'house-south' | 'haussmann' | 'mansion-jp' | 'alpine'

/** One stretch of wall between two corners, as the shader is told of it. */
export interface ReliefWall {
  /** Corners, counter-clockwise round the house; metres from its centre. */
  a: P2; b: P2
  /** Where `a` lies along the whole front, and the length of that front. */
  u0: number; lengthM: number
  bayM: number; windowM: number
  groundM: number; storeyM: number
  /** Height the shader stops its windows under (it leaves 1.1 m). */
  topM: number
  /** Where the wall itself ends. */
  wallTopM: number
  style: number
  balconies: boolean
  flatRoof: boolean
  wall: RGB
  seed: string
  /** Air conditioners under some windows: not in the north. */
  coolers?: boolean
  family: ReliefFamily
  /** The wall that looks at the street. */
  front: boolean
  /** Ground at its foot over the building's own: a house on a slope has its door up there. */
  footM?: number
  /** So far from the middle of the map that it goes without its smallest parts. */
  spare?: boolean
  /** Stretches of its foot where something else opens (wall-openings): no door there. */
  taken?: ReadonlyArray<readonly [number, number]>
  /** Up to here a lower volume of the same house stands before it. */
  hidM?: number
  /** Not the house itself but its garage or its turret (villas): no front door. */
  volume?: 'low' | 'top'
}

const mul = (c: RGB, k: number): RGB => [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)]
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
const STONE: RGB = [0.56, 0.52, 0.45], WHITE: RGB = [0.70, 0.69, 0.66], DARK: RGB = [0.035, 0.04, 0.046]
const DOORS: RGB[] = [[0.045, 0.07, 0.05], [0.16, 0.028, 0.026], [0.03, 0.045, 0.09], [0.065, 0.065, 0.07], [0.19, 0.11, 0.06], [0.30, 0.29, 0.27]]

/** Whether a wall of this family gets real balconies: then the shader must not draw its own. */
export function realBalconies(w: Pick<ReliefWall, 'balconies' | 'lengthM' | 'bayM'>): boolean {
  return w.balconies && w.bayM > 0 && w.lengthM >= 2.2
}

/** Everything that stands out of one stretch of wall. */
export function reliefOf(kit: ReliefKit, w: ReliefWall): void {
  const dx = w.b.x - w.a.x, dy = w.b.y - w.a.y, len = Math.hypot(dx, dy)
  if (len < 0.3 || w.bayM <= 0) return
  const u: P2 = { x: dx / len, y: dy / len }, n: P2 = { x: u.y, y: -u.x }
  /** A point `along` from the corner and `out` from the wall. */
  const at = (along: number, out: number): P2 => ({ x: w.a.x + u.x * along + n.x * out, y: w.a.y + u.y * along + n.y * out })
  const bays = Math.max(1, Math.round(w.lengthM / w.bayM)), pale = mix(mul(w.wall, 1.16), STONE, 0.25)
  const h = hashId(`${w.seed}#rel`), windowsTop = w.topM - 1.1
  const storeys = Math.max(0, Math.round((w.topM - 0.98 - w.groundM) / w.storeyM))
  const row = w.family === 'row-us', jp = w.family === 'house-jp', us = w.family === 'house-us', gb = w.family === 'terrace-gb', nl = w.family === 'canal-nl'
  const eix = w.family === 'eixample', haus = w.family === 'haussmann', alpine = w.family === 'alpine'
  /** Inside the old walls: shallow iron balconies, one to a window, blinds hung over them. */
  const old = w.family === 'old-town'
  const house = jp || us || row || gb || nl || w.family === 'house-north' || w.family === 'house-south'

  // ── Lines that run the length of the front ──────────────────────────────────
  const mansion = w.family === 'mansion-jp'
  if (w.flatRoof && !jp && !us && !mansion) {
    const deep = eix || haus || row ? 0.42 : old ? 0.34 : 0.24, top = w.wallTopM - 0.78
    kit.box('bold', at(len / 2, deep / 2), u, len + deep * 1.6, deep, top - 0.16, 0.16, pale)
    kit.box('fine', at(len / 2, deep * 0.3), u, len + deep, deep * 0.6, top - 0.34, 0.18, pale)
    kit.box('fine', at(len / 2, 0.03), u, len + 0.12, 0.14, w.wallTopM - 0.09, 0.11, pale)
    if ((eix || row) && len > 4) for (let x = 0.6; x < len - 0.4; x += 1.2) kit.box('fine', at(x, deep * 0.4), u, 0.16, deep * 0.8, top - 0.42, 0.26, pale)
  }
  if (jp) jpWall(kit, at, u, w, len, storeys, h)
  if (old && w.front && !w.taken) oldDoor(kit, at, u, len, w, h, pale)
  if ((eix || haus || (w.family === 'street' && h % 3 > 0)) && w.groundM > 3.3) kit.box('fine', at(len / 2, 0.09), u, len + 0.18, 0.18, w.groundM - 0.24, 0.2, pale)
  if (haus && storeys > 2) kit.box('fine', at(len / 2, 0.08), u, len + 0.16, 0.16, w.groundM + w.storeyM - 0.16, 0.16, pale)

  // ── The door, on the wall that looks at the street ──────────────────────────
  const doorBay = house && w.front && !w.volume ? (bays <= 2 ? (h >>> 4) % bays : (h >>> 4) % 2 ? 0 : bays - 1) : -1
  const canted = (gb || row) && w.front && bays >= 2 && ((h >>> 7) % 100) < (row ? 88 : 55), foot = w.footM ?? 0
  const gallery = eix && w.front && bays >= 3 && storeys >= 3 && ((h >>> 7) % 100) < 34 ? 1 : 0
  const mid = Math.floor((bays - 1) / 2), garage = w.volume === 'low' && w.front && !w.taken && len > 2.7 && len < 9 && w.u0 < 0.1 && (w.footM ?? 0) < 1
  if (garage) {
    // One wide leaf in ribs, in the tone of the shutters or white.
    const wide = Math.min(len - 0.7, len > 6 ? 4.6 : 2.7), t: RGB = h % 3 === 0 ? [0.60, 0.59, 0.56] : h % 3 === 1 ? [0.20, 0.13, 0.08] : [0.33, 0.34, 0.35]
    kit.lift(foot)
    kit.box('bold', at(len / 2, 0.03), u, wide + 0.26, 0.1, 0, 2.34, pale)
    for (let k = 0; k < 5; k++) kit.box('bold', at(len / 2, 0.06), u, wide, 0.12, 0.02 + k * 0.44, 0.42, mul(t, k % 2 ? 0.94 : 1))
    kit.lift(0)
  }

  for (let j = 0; j < bays; j++) {
    const c = (j + 0.5) * w.bayM - w.u0
    if (c < 0 || c >= len) continue
    const free = !w.taken?.some(([p, q]) => c + 1.2 > p && c - 1.2 < q), door = j === doorBay && free
    if (door && jp) { kit.lift(foot); jpDoor(kit, at, u, c, 0.15, h); kit.lift(0) } else if (door) {
      kit.lift(foot)
      const up = row ? 0.96 : gb ? 0.45 : us || alpine ? 0.36 : 0.16, tone = DOORS[(h >>> 11) % DOORS.length]
      const wide = 0.98, high = 2.12
      kit.box('bold', at(c, 0.03), u, wide + 0.34, 0.16, 0, up + high + (gb ? 0.55 : 0.18), gb || nl || row ? WHITE : pale)
      kit.box('bold', at(c, 0.08), u, wide, 0.12, up, high, tone)
      // Its panels and its handle.
      const leaf = mul(tone, tone[0] + tone[1] + tone[2] > 0.5 ? 0.86 : 1.35)
      for (const s of [-1, 1]) for (const [z, tall] of [[0.2, 0.62], [1.04, 0.84]] as const) kit.box('fine', at(c + s * wide * 0.225, 0.143), u, wide * 0.33, 0.014, up + z, tall, leaf)
      kit.box('fine', at(c + (h & 1 ? 1 : -1) * wide * 0.42, 0.17), u, 0.05, 0.06, up + 0.98, 0.14, [0.42, 0.36, 0.22])
      if (gb || nl || row) kit.box('bold', at(c, 0.08), u, wide, 0.12, up + high + 0.05, 0.36, DARK)
      for (let k = 0, steps = Math.max(1, Math.round(up / 0.16)); k < steps; k++) {
        const deep = 0.85 + 0.3 * k
        kit.box('bold', at(c, deep / 2), u, wide + 0.5, deep, k === 0 ? up - 0.16 : up - 0.16 * (k + 1), 0.16, STONE)
      }
      if (us) {
        // A porch: posts, a roof over them.
        const pw = Math.min(3.4, w.lengthM - 0.4), x0 = Math.min(Math.max(c, pw / 2), len - pw / 2), deep = 1.7, roofZ = 2.62
        kit.box('bold', at(x0, deep / 2), u, pw, deep, 0, up - 0.02, mul(STONE, 0.85))
        kit.box('bold', at(x0, deep / 2 + 0.1), u, pw + 0.3, deep + 0.2, roofZ, 0.16, WHITE)
        kit.box('bold', at(x0, deep / 2 + 0.08), u, pw + 0.4, deep + 0.28, roofZ + 0.16, 0.06, [0.10, 0.095, 0.09])
        for (const s of [-1, 1]) kit.box('bold', at(x0 + s * (pw / 2 - 0.12), deep - 0.1), u, 0.13, 0.13, up - 0.02, roofZ - up + 0.02, WHITE)
      } else if ((gb || row) && (h >>> 13) % 2) {
        kit.box('bold', at(c, 0.3), u, wide + 0.7, 0.6, up + high + 0.55, 0.14, WHITE)
        for (const s of [-1, 1]) kit.box('fine', at(c + s * (wide / 2 + 0.2), 0.24), u, 0.14, 0.4, up + high + 0.2, 0.35, WHITE)
      } else if (!gb && !nl && !row) {
        kit.box('bold', at(c, 0.45), u, wide + 0.7, 0.9, up + high + 0.2, 0.09, mul(w.wall, 0.7))
      }
      kit.lift(0)
    }
    // A bay window on the ground floor, and up through the first on some.
    if (canted && !door && j === (doorBay === 0 ? 1 : doorBay - 1)) {
      if (row) {
        // Up through every floor to the cornice, over a garage or from the ground.
        const over = w.groundM, top = Math.min(w.groundM + storeys * w.storeyM - 0.2, w.wallTopM - 0.55), wide = Math.min(2.6, w.bayM * 1.02)
        if (storeys >= 1) cantedBay(kit, at, u, n, c, wide, top, Array.from({ length: storeys }, (_, k) => over + k * w.storeyM), w.wall, over - 0.35, w.storeyM)
        kit.lift(foot)
        kit.box('bold', at(c, 0.02), u, wide - 0.1, 0.12, 0, 2.58, WHITE)
        for (let k = 0; k < 4; k++) kit.box('bold', at(c, 0.05), u, wide - 0.4, 0.12, 0.03 + k * 0.55, 0.52, [0.52, 0.50, 0.46])
        kit.lift(0)
        continue
      }
      const two = (h >>> 15) % 3 === 0 && storeys >= 1
      kit.lift(two ? 0 : Math.min(foot, 0.5))
      cantedBay(kit, at, u, n, c, Math.min(2.3, w.bayM * 0.86), two ? w.groundM + w.storeyM - 0.45 : w.groundM - 0.12, two ? [0, w.groundM] : [0], w.wall)
      kit.lift(0)
      if (two) continue
    }
    // A garage takes the bay at the other end.
    if ((us || jp) && w.front && free && !door && bays >= 3 && j === (doorBay === 0 ? bays - 1 : 0) && (h >>> 17) % 100 < (us ? 55 : 30)) {
      const wide = Math.min(w.bayM - 0.5, 2.7)
      kit.lift(foot)
      kit.box('bold', at(c, 0.02), u, wide + 0.3, 0.12, 0, 2.58, WHITE)
      for (let k = 0; k < 4; k++) kit.box('bold', at(c, 0.05), u, wide, 0.12, 0.03 + k * 0.55, 0.52, jp ? [0.42, 0.43, 0.44] : [0.60, 0.59, 0.56])
      kit.lift(0)
    }
    const g0 = openingOf(w.style, false, w.groundM, w.bayM, w.windowM)
    // The ground floor of a house has windows like the rest; a taller one has shops, drawn.
    if (house && !door && !garage && !(w.hidM! > 0.5) && w.groundM <= 3.3 && c - g0.halfW > 0 && c + g0.halfW < len && !(canted && w.front)) sill(0, g0, c)

    for (let k = 0; k < storeys; k++) {
      const z = w.groundM + k * w.storeyM, o = openingOf(w.style, w.balconies, w.storeyM, w.bayM, w.windowM)
      if (z + o.sill + o.halfH > windowsTop) break
      if (c + w.u0 - o.halfW < 0.3 || c + w.u0 + o.halfW > w.lengthM - 0.3) continue
      if (gallery && w.balconies && k < 1 + (h >>> 9) % 2 && (j === mid || (bays % 2 === 0 && j === mid + 1))) {
        if (j === mid) glazedGallery(kit, at, u, c + (bays % 2 === 0 ? w.bayM / 2 : 0), Math.min(w.bayM * (bays % 2 === 0 ? 1.9 : 1.3), w.lengthM - 1.2), z - 0.06, w.storeyM, k === (h >>> 9) % 2, pale)
        continue
      }
      if (!w.balconies) { sill(z, o, c); continue }
      if (z + 1.3 > w.topM - 2) continue
      const wide = 2 * (o.halfW + 0.32)
      if (alpine) {
        // One timber balcony along the floor, not a row of baskets.
        if (j === 0 || c - w.bayM < 0) {
          const run = Math.min(len - 0.7, w.lengthM - 0.9)
          if (run > 1.5) kit.balcony(at(0.35 + run / 2, 0), u, run, 0.95, z, 1.0, [0.085, 0.045, 0.024], WOOD)
        }
        continue
      }
      if (eix) {
        // The first floor is the best one: its balcony is deep, and often runs along the front.
        const deep = [0.95, 0.72, 0.6, 0.46, 0.34, 0.26][Math.min(k, 5)]
        if (k === 0 && !gallery && (h >>> 19) % 100 < 45) {
          if (j === 0 || c - w.bayM < 0) { const run = Math.min(len - 0.9, w.lengthM - 1.1); if (run > 1.5) kit.balcony(at(0.45 + run / 2, 0), u, run, deep, z, 1.02, pale, IRON) }
        } else kit.balcony(at(c, 0), u, wide + (k === 0 ? 0.3 : 0), deep, z, 1.02, pale, IRON)
        // What carries it.
        if (k < 3) for (const s of [-1, 1]) kit.box('fine', at(c + s * (o.halfW + 0.05), deep * 0.38), u, 0.14, deep * 0.76, z - 0.36, 0.24, pale)
        if (k < 4) kit.box('fine', at(c, 0.09), u, 2 * o.halfW + 0.5, 0.18, z + o.sill + 2 * o.halfH + 0.16, 0.12, pale)
        continue
      }
      if (old) {
        // Hardly a step deep: the street is three metres wide. Each floor a little shallower than the one under it.
        const deep = [0.5, 0.44, 0.38, 0.32, 0.26][Math.min(k, 4)], v = Math.floor(variate(w.seed, 300 + j * 17 + k * 31) * 1000)
        kit.balcony(at(c, 0), u, wide, deep, z, 1.0, pale, IRON)
        if (k < 2) kit.box('fine', at(c, 0.05), u, 2 * o.halfW + 0.34, 0.1, z + o.sill + 2 * o.halfH + 0.04, 0.16, pale)
        // The rolled blind of green slats: up under the lintel, half way, or thrown over the rail.
        const blind: RGB = v % 5 === 0 ? [0.42, 0.34, 0.22] : v % 7 === 0 ? [0.55, 0.53, 0.47] : [0.075, 0.16, 0.09], head = z + o.sill + 2 * o.halfH, how = v % 100
        if (how < 30) kit.box('fine', at(c, 0.09), u, 2 * o.halfW, 0.16, head - 0.17, 0.16, blind)
        else if (how < 52) { const drop = 0.7 + (v % 9) * 0.1; kit.box('fine', at(c, 0.05), u, 2 * o.halfW, 0.035, head - drop, drop, blind) }
        else if (how < 66) {
          kit.box('fine', at(c, deep + 0.05), u, 2 * o.halfW + 0.06, 0.03, z + 0.3, 0.74, blind)
          kit.box('fine', at(c, deep / 2 + 0.02), u, 2 * o.halfW + 0.02, deep + 0.03, z + 1.03, 0.025, blind)
        } else if (how < 78 && k > 0) {
          // Washing on the line outside the rail.
          for (let q = 0; q < 4; q++) { const t = (v * (q + 3)) % 97; kit.box('fine', at(c - o.halfW + 0.16 + q * (2 * o.halfW / 3.6), deep + 0.12), u, 0.2 + (t % 3) * 0.05, 0.015, z + 0.5 - (t % 4) * 0.08, 0.42 + (t % 4) * 0.08, CLOTHS[t % CLOTHS.length]) }
        } else if (how < 90) for (let q = 0; q < 3; q++) kit.box('fine', at(c - o.halfW + 0.1 + q * o.halfW * 0.85, deep - 0.1), u, 0.24, 0.2, z + 0.12, 0.34 + ((v >> q) % 4) * 0.12, [0.07, 0.135, 0.045])
        continue
      }
      if (haus) {
        // An iron rail before the window; the second and the fifth floor have the long one.
        if (k === 1 || k === 4) {
          if (j === 0 || c - w.bayM < 0) { const run = Math.min(len - 0.6, w.lengthM - 0.8); if (run > 1.5) kit.balcony(at(0.3 + run / 2, 0), u, run, 0.7, z, 0.98, pale, IRON) }
        } else kit.balcony(at(c, 0), u, 2 * o.halfW + 0.2, 0.16, z, 0.95, pale, IRON)
        continue
      }
      const kind = (h >>> 21) % 100
      if (mansion) {
        // Balconies the whole length of the front, one flat's screened from the next.
        if (j === 0 || c - w.bayM < 0) {
          const run = Math.min(len - 0.5, w.lengthM - 0.7), rail: Railing = kind < 58 ? SOLID : kind < 80 ? GLASS : IRON
          if (run > 1.6) {
            kit.balcony(at(0.25 + run / 2, 0), u, run, 1.15, z, 1.08, mix(w.wall, WHITE, 0.45), rail)
            for (let x = 2 * w.bayM; x < run - 1; x += 2 * w.bayM) kit.box('bold', at(0.25 + x, 0.55), u, 0.05, 1.05, z, 1.9, WHITE)
          }
        }
        continue
      }
      const rail: Railing = jp ? (kind < 70 ? SOLID : IRON) : w.wallTopM > 16 ? (kind < 30 ? SOLID : kind < 48 ? GLASS : IRON) : kind < 14 ? SOLID : IRON
      // A block with solid or glass fronts has terraces that run past two windows.
      if (rail !== IRON && w.bayM * 2 < w.lengthM) {
        if (j % 2 || c + w.bayM > len) { if (!(j % 2)) kit.balcony(at(c, 0), u, wide, 0.9, z, 1.02, pale, rail); continue }
        kit.balcony(at(c + w.bayM / 2, 0), u, w.bayM + wide - 0.2, 1.15, z, 1.02, pale, rail)
        if (jp && !w.spare) dryingPoles(kit, at, u, c + w.bayM / 2, w.bayM + wide - 0.2, 1.15, z, variate(w.seed, 740 + j + k * 9))
      } else {
        kit.balcony(at(c, 0), u, wide, jp ? 0.9 : 0.62, z, 1.02, pale, rail)
        if (jp && !w.spare) dryingPoles(kit, at, u, c, wide, 0.9, z, variate(w.seed, 740 + j + k * 9))
      }
    }
  }

  function sill(z: number, o: { halfW: number; sill: number; halfH: number }, c: number): void {
    const wide = 2 * o.halfW + 0.3, head = z + o.sill + 2 * o.halfH
    if (c - o.halfW < 0.1 || c + o.halfW > len - 0.1) return
    if (jp) { jpWindow(kit, at, u, w, c, z, o, variate(w.seed, 700 + Math.round(c * 7 + z * 13)), z === 0); return }
    const trim = us || row || gb ? WHITE : pale
    kit.box('fine', at(c, 0.07), u, wide, 0.18, z + o.sill - 0.11, 0.1, trim)
    if (us || row) {
      // Wooden trim all round.
      kit.box('fine', at(c, 0.03), u, wide - 0.06, 0.09, head, 0.13, trim)
      for (const s of [-1, 1]) kit.box('fine', at(c + s * (o.halfW + 0.055), 0.025), u, 0.11, 0.08, z + o.sill, 2 * o.halfH, trim)
    } else if (gb || nl || haus) kit.box('fine', at(c, 0.03), u, wide + 0.06, 0.1, head + 0.02, 0.2, trim)
    // Leaves folded back against the wall.
    else if (w.family === 'house-south' && w.style === 0) {
      const t = DOORS[[0, 4, 2][(h >>> 5) % 3]]
      for (const s of [-1, 1]) if (c + s * (1.5 * o.halfW + 0.06) - o.halfW * 0.5 > 0 && c + s * (1.5 * o.halfW + 0.06) + o.halfW * 0.5 < len) kit.box('fine', at(c + s * (1.5 * o.halfW + 0.06), 0.035), u, o.halfW * 0.96, 0.05, z + o.sill, 2 * o.halfH, mul(t, 1.6))
    }
    // The outdoor half of an air conditioner hangs under some windows.
    if ((mansion || (w.family === 'street' && w.coolers && !w.front)) && variate(w.seed, 700 + Math.round(c * 7 + z * 13)) < 0.16) kit.box('bold', at(c, 0.24), u, 0.8, 0.3, z + o.sill - 0.75, 0.56, [0.60, 0.60, 0.58])
  }
}

const CLOTHS: RGB[] = [[0.72, 0.72, 0.70], [0.12, 0.2, 0.36], [0.55, 0.14, 0.12], [0.62, 0.58, 0.46], [0.2, 0.22, 0.24]]

type At = (along: number, out: number) => P2

/** The street door of an old house: a tall pair of leaves in a stone frame, sometimes under an arch, at one end of the front. */
function oldDoor(kit: ReliefKit, at: At, u: P2, len: number, w: ReliefWall, h: number, stone: RGB): void {
  if (w.lengthM < 3.2 || w.u0 > 0.1 || len < 2.4) return
  const wide = 1.15 + (h % 4) * 0.12, high = Math.min(w.groundM - 0.75, 2.5 + (h % 5) * 0.12), c = (h >>> 6) % 2 ? wide / 2 + 0.55 : len - wide / 2 - 0.55
  if (high < 2) return
  const tone = DOORS[[4, 0, 4, 3][(h >>> 12) % 4]], leaf = mul(tone, 1.35)
  kit.lift(w.footM ?? 0)
  for (const s of [-1, 1]) kit.box('bold', at(c + s * (wide / 2 + 0.13), 0.04), u, 0.26, 0.14, 0, high, stone)
  if ((h >>> 8) % 3 === 0) {
    // Long stones set round a half circle.
    const r = wide / 2 + 0.3
    for (let k = 0; k <= 8; k++) { const a = (Math.PI * k) / 8; kit.box('fine', at(c + Math.cos(a) * r * 0.96, 0.05), u, k % 8 === 0 ? 0.3 : 0.24, 0.12, high + Math.sin(a) * r * 0.72 - 0.05, 0.3, k % 2 ? stone : mul(stone, 0.92)) }
    kit.box('fine', at(c, 0.03), u, wide, 0.06, high, r * 0.6, DARK)
  } else kit.box('bold', at(c, 0.05), u, wide + 0.62, 0.16, high, 0.28, stone)
  kit.box('bold', at(c, 0.03), u, wide, 0.07, 0.02, high - 0.02, tone)
  for (const s of [-1, 1]) for (const [z, tall] of [[0.18, 0.55], [0.85, high - 1.1]] as const) kit.box('fine', at(c + s * wide * 0.24, 0.07), u, wide * 0.36, 0.02, z, tall, leaf)
  kit.box('fine', at(c, 0.072), u, 0.03, 0.02, 0.05, high - 0.1, mul(tone, 0.5))
  kit.lift(0)
}

/** Three windows in a canted bay, storey over storey, under a lid. */
function cantedBay(kit: ReliefKit, at: At, u: P2, n: P2, c: number, wide: number, top: number, floors: ReadonlyArray<number>, wall: RGB, from = 0, storey = 0): void {
  const deep = 0.72, front = wide - 2 * deep * 0.75
  const sides: Array<[P2, P2, number]> = []
  for (const s of [-1, 1]) {
    const p = at(c + s * wide / 2, 0), q = at(c + s * front / 2, deep), l = Math.hypot(q.x - p.x, q.y - p.y)
    sides.push([{ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, { x: (q.x - p.x) / l, y: (q.y - p.y) / l }, l])
  }
  kit.box('bold', at(c, deep / 2 - 0.05), u, front, deep - 0.1, from, top - from, wall)
  for (const [m, d, l] of sides) kit.box('bold', { x: m.x - n.x * 0.12, y: m.y - n.y * 0.12 }, d, l, 0.24, from, top - from, wall)
  for (const f of floors) {
    const z = f + 0.78, high = Math.min(1.75, top - z - 0.28)
    if (high < 0.7) continue
    // Each floor of a tall one has its own lip.
    if (storey && f > from + 1) kit.box('bold', at(c, deep / 2), u, front + 0.2, deep + 0.1, f - 0.12, 0.12, WHITE)
    const pane = (m: P2, d: P2, l: number): void => {
      if (l < 0.3) return
      kit.box('bold', m, d, l, 0.12, z, high, WHITE)
      kit.box('bold', m, d, l - 0.16, 0.16, z + 0.08, high / 2 - 0.1, DARK)
      kit.box('bold', m, d, l - 0.16, 0.16, z + high / 2 + 0.02, high / 2 - 0.1, DARK)
    }
    pane(at(c, deep - 0.05), u, front - 0.12)
    for (const [m, d, l] of sides) pane({ x: m.x - n.x * 0.05, y: m.y - n.y * 0.05 }, d, l - 0.2)
    kit.box('bold', at(c, deep / 2), u, wide - 0.35, deep + 0.12, z - 0.1, 0.1, WHITE)
  }
  kit.box('bold', at(c, deep / 2), u, front + 0.5, deep + 0.16, top, 0.14, WHITE)
}

/** The glazed gallery of a first floor: a wooden cage of panes on brackets, with a balcony for a roof. */
function glazedGallery(kit: ReliefKit, at: At, u: P2, c: number, wide: number, z: number, storey: number, last: boolean, stone: RGB): void {
  const deep = 1.05, wood: RGB = [0.50, 0.48, 0.43], high = storey - 0.1
  kit.box('bold', at(c, deep / 2), u, wide + 0.16, deep + 0.08, z - 0.1, 0.2, stone)
  kit.box('bold', at(c, deep / 2), u, wide, deep, z + 0.1, 0.72, wood)
  kit.box('bold', at(c, deep / 2), u, wide - 0.1, deep - 0.05, z + 0.82, high - 1.12, DARK)
  kit.box('bold', at(c, deep / 2), u, wide, deep, z + high - 0.32, 0.32, wood)
  const posts = Math.max(2, Math.round(wide / 0.75))
  for (let k = 0; k <= posts; k++) kit.box('bold', at(c - wide / 2 + 0.05 + ((wide - 0.1) * k) / posts, deep - 0.02), u, 0.08, 0.1, z + 0.82, high - 1.12, wood)
  kit.box('fine', at(c, deep - 0.01), u, wide, 0.08, z + 0.82 + (high - 1.12) * 0.7, 0.07, wood)
  for (const s of [-1, 1]) kit.box('fine', at(c + s * (wide / 2 - 0.02), deep / 2), u, 0.09, 0.08, z + 0.82, high - 1.12, wood)
  if (last) kit.balcony(at(c, 0), u, wide + 0.1, deep, z + storey, 1.0, stone, IRON)
}
