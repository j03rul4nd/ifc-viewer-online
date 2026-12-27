// ─── store-flank ──────────────────────────────────────────────────────────────
// THE SIDE OF A DEPARTMENT STORE: the wall no shop window looks out of. It is where
// the building does its work: the stairs people never take, each with a slit of
// windows, the grilles of the plant floors, kitchen ducts on their way to the roof,
// the doors the goods come in by, and high up a sign for those who come from the side.
//
// Which walls those are is the map's (mall-kinds). All that stands on them is an
// ESTIMATE from the building's id; signs say nothing.
//
// PURE: metres in, skinned triangles out.

import type { P2, RGB } from './building-soup'
import type { SkinSoup } from './skin-soup'

export interface Flank {
  a: P2; b: P2
  /** Seen from a street, if a lesser one: 0 is open ground, a yard or a car park. */
  street: number
  /** Top of the ground floor, roof deck and top of the wall. */
  groundM: number; deckM: number; topM: number
  /** How far the walls over the ground floor stand out. */
  outM: number
  storeyM: number
  tone: RGB; sign: RGB
  seed: number
  fine: boolean
}

const METAL: RGB = [0.40, 0.41, 0.42], STEEL: RGB = [0.17, 0.175, 0.18], DARK: RGB = [0.05, 0.053, 0.058], PALE: RGB = [0.66, 0.65, 0.62], CONCRETE: RGB = [0.40, 0.395, 0.38], RUBBER: RGB = [0.05, 0.05, 0.052]
const LIGHT: RGB = [1.0, 0.86, 0.64]
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
const dice = (seed: number, k: number): number => { const v = Math.sin((seed + 1) * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v) }

export function storeFlank(out: SkinSoup, w: Flank): void {
  const l = Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y), tall = w.topM - w.groundM
  if (l < 7 || tall < 5) return
  const u: P2 = { x: (w.b.x - w.a.x) / l, y: (w.b.y - w.a.y) / l }, n: P2 = { x: u.y, y: -u.x }, s = w.seed
  const at = (t: number, o: number): P2 => ({ x: w.a.x + u.x * t + n.x * o, y: w.a.y + u.y * t + n.y * o })
  const G = w.groundM, face = w.outM, floors = Math.max(1, Math.round(tall / w.storeyM)), S = tall / floors, taken: Array<[number, number]> = []
  const room = (t: number, half: number): boolean => t - half > 0.5 && t + half < l - 0.5 && !taken.some(([c, r]) => Math.abs(c - t) < r + half + 0.5)
  const place = (half: number, k: number): number | null => {
    for (let i = 0; i < 9; i++) { const t = half + 0.6 + (l - 2 * half - 1.2) * dice(s + i * 7, k); if (room(t, half)) { taken.push([t, half]); return t } }
    return null
  }
  const pale = mix(w.tone, PALE, 0.4)

  // THE STAIR: a shaft that stands out a little and goes on over the roof, a slit of glass up its middle.
  const many = l > 46 ? 2 : 1
  for (let i = 0; i < many; i++) {
    const half = 1.9 + dice(s, 201 + i) * 0.7, end = i ? l - half - 1 : half + 1
    const t = l < 16 ? place(half, 203 + i) : room(end, half) ? (taken.push([end, half]), end) : null
    if (t === null) continue
    const o = face + 0.55, up = w.topM + 2.2
    for (const [p, q] of [[at(t - half, 0), at(t - half, o)], [at(t + half, o), at(t + half, 0)]] as const) out.wall(p, q, 0, up, mix(pale, STEEL, 0.25))
    for (const k of [-1, 1]) out.face(at(t + (k < 0 ? -half : 0.5), o), at(t + (k < 0 ? -0.5 : half), o), 0, up, { kind: 'panels', tone: pale, p: 1.4, q: S / 2, seed: s })
    out.face(at(t - 0.5, o - 0.22), at(t + 0.5, o - 0.22), G * 0.55, up - 1.2, { kind: 'windows', tone: pale, storeyM: S, bayM: 1, windowM: 0.9, ink: STEEL, code: 10 + 0.3 + dice(s, 205) * 0.4 })
    out.wall(at(t - 0.5, o), at(t - 0.5, o - 0.22), G * 0.55, up - 1.2, STEEL); out.wall(at(t + 0.5, o - 0.22), at(t + 0.5, o), G * 0.55, up - 1.2, STEEL)
    for (const [z0, z1] of [[0, G * 0.55], [up - 1.2, up]] as const) out.wall(at(t - 0.5, o), at(t + 0.5, o), z0, z1, pale)
    for (let k = 1; k <= floors; k++) out.box(at(t, o - 0.1), u, 0.5, 0.1, G + (k - 1) * S - 0.2, G + (k - 1) * S + 0.12, pale)
    out.flat([at(t - half, 0), at(t - half, o), at(t + half, o), at(t + half, 0)], [[0, 1, 2], [0, 2, 3]], up, METAL, false)
    out.wall(at(t + half, 0), at(t - half, 0), w.deckM, up, mix(pale, STEEL, 0.3))
    // The door it lets out by, with its lamp.
    out.box(at(t, o + 0.02), u, 0.62, 0.05, 0, 2.25, STEEL); out.face(at(t - 0.4, o + 0.09), at(t + 0.4, o + 0.09), 2.42, 2.56, { kind: 'band', tone: PALE, ink: LIGHT })
    out.box(at(t, o + 0.3), u, 0.9, 0.34, 2.62, 2.72, METAL)
  }

  // THE GOODS COME IN: shutters over a dock, a roof over them, a lamp between.
  if (l > 15) {
    const doors = l > 34 ? 3 : 2, half = doors * 2.1, t = place(half, 210)
    if (t !== null) {
      const high = Math.min(3.9, G - 0.7)
      for (let i = 0; i < doors; i++) {
        const c = t - half + 2.1 + i * 4.2
        out.box(at(c, 0.06), u, 1.85, 0.06, 0, high + 0.12, STEEL)
        out.face(at(c - 1.7, 0.14), at(c + 1.7, 0.14), 0.95, high, { kind: 'panels', tone: METAL, p: 9, q: 0.12, seed: s })
        out.box(at(c, 0.2), u, 1.7, 0.2, 0, 0.95, CONCRETE)
        for (const k of [-1, 1]) out.box(at(c + k * 1.15, 0.46), u, 0.14, 0.07, 0.35, 0.92, RUBBER)
      }
      out.box(at(t, 0.95), u, half + 0.3, 0.95, high + 0.35, high + 0.55, STEEL)
      out.face(at(t - half - 0.3, 1.91), at(t + half + 0.3, 1.91), high + 0.36, high + 0.54, { kind: 'panels', tone: [0.62, 0.42, 0.03], p: 0.5, q: 2, seed: s })
      for (let i = 1; i < doors; i++) out.face(at(t - half + i * 4.2 - 0.35, 0.16), at(t - half + i * 4.2 + 0.35, 0.16), high - 0.3, high - 0.12, { kind: 'band', tone: PALE, ink: LIGHT })
    }
  }

  // GRILLES where a floor is full of machines: the first over the shops, and the last.
  if (l > 11) for (const [i, k] of [[0, 0], [1, floors - 1]] as const) {
    if (i && floors < 4) continue
    const half = Math.min(5.5, l * 0.15) * (0.7 + 0.5 * dice(s, 220 + i)), t = place(half, 221 + i), z = G + k * S + S * 0.22, z1 = z + S * 0.56
    if (t === null) continue
    out.box(at(t, face + 0.04), u, half + 0.12, 0.05, z - 0.12, z1 + 0.12, STEEL)
    out.face(at(t - half, face + 0.1), at(t + half, face + 0.1), z, z1, { kind: 'louvres', tone: METAL, p: 0.22, q: 0.45, seed: s })
    taken.pop()
    taken.push([t, 0.3])
  }

  // DUCTS from the kitchens up over the edge of the roof, held every floor.
  const run = place(0.95, 230)
  if (run !== null) for (const [k, r] of dice(s, 231) < 0.5 ? [[-0.48, 0.4], [0.5, 0.32]] : [[0, 0.5]]) {
    const o = face + r * 0.8 + 0.12, z0 = G * 0.7
    out.box(at(run + k, o), u, r, r * 0.8, z0, w.topM + 1.1, METAL)
    if (w.fine) for (let f = 0; f < floors; f++) out.box(at(run + k, o), u, r + 0.05, r * 0.8 + 0.05, G + f * S + 0.3, G + f * S + 0.38, STEEL)
    out.box(at(run + k, face - 0.35), u, r, 0.9, w.topM + 0.35, w.topM + 1.12, METAL)
  }

  // A SIGN high up for the side street, blank; and what is left of a long wall gets its joints.
  if (tall > 14 && l > 12 && dice(s, 240) < 0.75) {
    const h = Math.min(12, tall * 0.42), t = place(1.35, 241), z1 = w.topM - 1.6
    if (t !== null) {
      out.board(at(t, face + 0.22), u, 1.2, 0.26, z1 - h, z1, { kind: 'sign', tone: w.sign, seed: s + 11 }, STEEL, null)
      if (w.fine) for (const k of [-0.7, 0.7]) out.box(at(t + k, face + 0.75), n, 0.45, 0.03, z1 + 0.12, z1 + 0.18, DARK)
    }
  }
  if (l > 20) for (let i = 1, c = Math.round(l / 8.5); i < c; i++) { const t = (l * i) / c; if (room(t, 0.2)) out.box(at(t, face + 0.05), u, 0.17, 0.09, G, w.topM - 0.4, mix(w.tone, STEEL, 0.25)) }
}
