// ─── shop-signs ───────────────────────────────────────────────────────────────
// THE SIGNS OF A NARROW COMMERCIAL BUILDING with another business on every
// floor: a column of lit boxes that sticks out at the corner, one box a floor, a
// board over the shop, panels in some of the windows, now and then a frame with
// a board on the roof. The building behind them is the street's own (facade
// typologies): this only hangs things on it.
//
// How many, how big and what colour are ESTIMATES from the building's id. They
// carry flat shapes, never a letter or the mark of a firm (store-skin-shader).
//
// PURE: metres round the building's centre in, skinned triangles out.

import type { P2, RGB } from './building-soup'
import { SIGN_TONES } from './mall-block'
import { SkinSoup, type Skin } from './skin-soup'

export interface SlimShape {
  /** Counter-clockwise. */
  ring: ReadonlyArray<P2>
  /** Top of the wall, and the deck of the roof behind it. */
  topM: number; deckM: number
  seed: number
  /** What a wall looks at: 0 nothing, 3 an avenue. */
  street(a: P2, b: P2): number
  blocked(a: P2, b: P2): boolean
  /** Near enough for brackets, window panels and the frame on the roof. */
  fine: boolean
  /** How far the front's own ledges or balconies stand out: a panel hangs before them. */
  outM?: number
  /** An old centre with rules for its signs: few, small and dull. */
  quiet?: boolean
}

const QUIET_TONES: ReadonlyArray<RGB> = [[0.66, 0.63, 0.56], [0.58, 0.54, 0.46], [0.20, 0.135, 0.09], [0.13, 0.13, 0.135], [0.10, 0.12, 0.17], [0.26, 0.09, 0.07]]
const FRAME: RGB = [0.16, 0.165, 0.17], POLE: RGB = [0.36, 0.37, 0.38]
/** Under this nobody could walk; a lane's lorries pass under the signs. */
const CLEAR_M = 3.4
const dice = (seed: number, k: number): number => { const v = Math.sin((seed + 1) * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v) }

interface Wall { a: P2; b: P2; l: number; u: P2; n: P2; street: number }

export function shopSigns(m: SlimShape): SkinSoup {
  const out = new SkinSoup(), s = m.seed
  const walls = m.ring.map((a, i): Wall => {
    const b = m.ring[(i + 1) % m.ring.length], l = Math.hypot(b.x - a.x, b.y - a.y) || 1e-3, u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }
    return { a, b, l, u, n: { x: u.y, y: -u.x }, street: l < 2.4 || m.blocked(a, b) ? 0 : m.street(a, b) }
  }).filter((w) => w.street > 0.7).sort((p, q) => q.street * Math.min(q.l, 14) - p.street * Math.min(p.l, 14))
  // A quiet lane keeps some of its houses without any.
  if (!walls.length || (walls[0].street < 1.2 && dice(s, 1) < 0.35) || (m.quiet && dice(s, 4) < 0.72)) return out
  const floors = Math.max(1, Math.round((m.topM - CLEAR_M - 0.9) / 3.4))
  walls.slice(0, dice(s, 2) < 0.6 ? 2 : 1).forEach((w, k) => front(out, m, w, s + k * 57, floors, k === 0))
  if (m.fine && !m.quiet && m.topM > 16 && dice(s, 3) < 0.22) billboard(out, m, walls[0], s)
  out.pad()
  return out
}

function front(out: SkinSoup, m: SlimShape, w: Wall, s: number, floors: number, lead: boolean): void {
  const at = (t: number, o: number): P2 => ({ x: w.a.x + w.u.x * t + w.n.x * o, y: w.a.y + w.u.y * t + w.n.y * o })
  const tones = m.quiet ? QUIET_TONES : SIGN_TONES, tone = (k: number): RGB => tones[Math.floor(dice(s, k) * tones.length)]
  const sign = (k: number): Skin => ({ kind: 'sign', tone: tone(k), seed: s + k * 7 })
  const step = (m.topM - CLEAR_M - 0.9) / floors
  // THE COLUMN: at the end of the wall, square to it, read from along the street.
  const end = dice(s, 10) < 0.5, half = 0.38 + dice(s, 11) * 0.22 + (w.street > 2 ? 0.12 : 0), c = at(end ? 0.42 : w.l - 0.42, 0.22 + half), used = Math.max(1, Math.round(floors * (0.55 + 0.45 * dice(s, 12)))), z0 = CLEAR_M, H = used * step
  const v = w.u, side = (j: number): [P2, P2] => { const p = { x: c.x - w.n.x * half + v.x * 0.16 * j, y: c.y - w.n.y * half + v.y * 0.16 * j }, q = { x: c.x + w.n.x * half + v.x * 0.16 * j, y: c.y + w.n.y * half + v.y * 0.16 * j }; return j > 0 ? [p, q] : [q, p] }
  // `n` to the right of `u`: seen from ahead of the street's run the near end is on the left.
  const [pa, pb] = side(1), [qa, qb] = side(-1), cross = (pb.x - pa.x) * v.y - (pb.y - pa.y) * v.x
  const [fa, fb, ba, bb] = cross < 0 ? [pa, pb, qa, qb] : [pb, pa, qb, qa]
  if (m.topM > CLEAR_M + 2.5) {
    for (const [p, q] of [[fa, fb], [fb, ba], [ba, bb], [bb, fa]]) out.wall(p, q, z0 - 0.08, z0 + H + 0.08, FRAME)
    out.flat([fa, fb, ba, bb], [[0, 1, 2], [0, 2, 3]], z0 + H + 0.08, FRAME); out.flat([fa, fb, ba, bb], [[0, 1, 2], [0, 2, 3]], z0 - 0.08, FRAME, true)
    // One tenant sometimes takes two or three floors of it.
    for (let i = 0; i < used;) {
      const n = Math.min(used - i, dice(s + i, 13) < 0.22 ? 2 : 1), a = z0 + i * step + 0.05, b = z0 + (i + n) * step - 0.05, skin = { ...sign(20 + i), seed: s + i * 11 }
      for (const [p, q] of [[fa, fb], [ba, bb]]) { const o = 0.012, d = { x: ((q.y - p.y) / (2 * half)) * o, y: (-(q.x - p.x) / (2 * half)) * o }; out.face({ x: p.x + d.x, y: p.y + d.y }, { x: q.x + d.x, y: q.y + d.y }, a, b, skin) }
      i += n
    }
    if (m.fine) for (let i = 0; i <= used; i += 2) out.box({ x: c.x - w.n.x * (half + 0.12), y: c.y - w.n.y * (half + 0.12) }, w.n, 0.14, 0.05, z0 + i * step - 0.04, z0 + i * step + 0.04, POLE)
  }
  // The board over the shop, the width of the front.
  if (w.l > 3 && dice(s, 14) < 0.8) {
    const inset = 0.35 + dice(s, 15) * w.l * 0.12, half2 = (w.l - 2 * inset) / 2, h = 0.75 + dice(s, 16) * 0.5
    if (half2 > 0.9) out.board(at(w.l / 2 + (end ? 0.2 : -0.2), 0.14), w.u, half2 - 0.2, 0.24, 2.95, 2.95 + h, sign(17), FRAME, null)
  }
  if (!m.fine) return
  // Upper floors that sell: a panel across part of the window band.
  for (let i = 1; i < floors; i++) {
    if (dice(s + i, 18) > (lead ? 0.34 : 0.2) || w.l < 4) continue
    const wide = w.l * (0.28 + 0.4 * dice(s + i, 19)), t = 1.1 + wide / 2 + dice(s + i, 21) * Math.max(0, w.l - wide - 2.2), z = CLEAR_M + i * step
    if (t + wide / 2 < w.l - 0.9) out.board(at(t, 0.1 + (m.outM ?? 0)), w.u, wide / 2, 0.12, z + 0.1, z + Math.min(step * 0.42, 1.5), sign(30 + i), FRAME, null)
  }
  // A tall banner down the free side of the wall.
  if (w.l > 6 && floors > 3 && dice(s, 22) < 0.35) out.board(at(end ? w.l - 1.1 : 1.1, 0.14 + (m.outM ?? 0)), w.u, 0.55, 0.16, CLEAR_M + step * 0.9, CLEAR_M + step * (floors - 0.6), sign(23), FRAME, null)
}

/** A board on a frame on the roof, along the street. */
function billboard(out: SkinSoup, m: SlimShape, w: Wall, s: number): void {
  if (w.l < 5) return
  const c = { x: (w.a.x + w.b.x) / 2 - w.n.x * 0.9, y: (w.a.y + w.b.y) / 2 - w.n.y * 0.9 }, half = Math.min(6.5, w.l * 0.42), h = 2.4 + dice(s, 40) * 2.4, z = m.topM + 0.7
  out.board(c, w.u, half, 0.3, z, z + h, dice(s, 41) < 0.35 ? { kind: 'screen', tone: FRAME, seed: s } : { kind: 'sign', tone: SIGN_TONES[Math.floor(dice(s, 42) * SIGN_TONES.length)], seed: s + 3 }, FRAME, null)
  const n = Math.max(2, Math.round(half / 1.6))
  for (let i = 0; i <= n; i++) { const t = -half + (2 * half * i) / n, p = { x: c.x + w.u.x * t - w.n.x * 0.4, y: c.y + w.u.y * t - w.n.y * 0.4 }; out.box(p, w.u, 0.05, 0.2, m.deckM, z + h * 0.9, POLE) }
}
