// ─── hall-wall ────────────────────────────────────────────────────────────────
// WHAT A LOW HALL OF SHOPS IS CLAD IN, AND WHAT IS ON ITS BACK.
//
// mall-form gives the walls people walk along their shop windows. The rest was one
// grey sheet, the same on every hall of a centre, and from the car park a centre is
// mostly that. A hall is clad: in panels, ribbed metal, slats or a veil of fins, one
// of a few typical ways from its id, with another stuff over the shops than round the
// back; and the back has what a back has: doors for the staff with a lamp over them,
// grilles, gutters, a rail for trolleys, a lit poster box with nothing on it.
//
// ESTIMATES, all of it: the map gives the outline and no more.
// PURE: metres in, skinned triangles out.

import type { P2, RGB } from './building-soup'
import type { MallShape } from './mall-form'
import type { Skin, SkinSoup } from './skin-soup'

const dice = (seed: number, k: number): number => { const v = Math.sin((seed + 1) * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v) }
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
const PLINTH: RGB = [0.27, 0.265, 0.255], STEEL: RGB = [0.20, 0.205, 0.21], ZINC: RGB = [0.42, 0.43, 0.44], DOOR: RGB = [0.25, 0.27, 0.285], LAMP: RGB = [0.80, 0.78, 0.70], LEAF: RGB = [0.10, 0.17, 0.06], RAIL: RGB = [0.50, 0.42, 0.10]
/** Off-white, sand, clay, warm grey, slate, rust: what halls are clad in, and none of it bright. */
const STUFF: ReadonlyArray<RGB> = [[0.60, 0.59, 0.56], [0.56, 0.49, 0.39], [0.43, 0.27, 0.19], [0.42, 0.40, 0.37], [0.21, 0.225, 0.24], [0.33, 0.20, 0.13], [0.36, 0.385, 0.36]]
const POSTER: ReadonlyArray<RGB> = [[0.62, 0.60, 0.55], [0.42, 0.12, 0.08], [0.09, 0.20, 0.26], [0.52, 0.38, 0.10], [0.16, 0.24, 0.15]]

export interface HallCladding { body: Skin; accent: Skin; plinthM: number }

/** One way of cladding a hall, whole: the stuff most of it is in, and a second one. */
export function hallCladding(seed: number): HallCladding {
  const i = Math.floor(dice(seed, 31) * STUFF.length), tone = STUFF[i], other = STUFF[(i + 2 + Math.floor(dice(seed, 32) * 3)) % STUFF.length], way = Math.floor(dice(seed, 33) * 5)
  const skins: Skin[] = [
    { kind: 'panels', tone, p: 3.0, q: 1.4, seed }, { kind: 'panels', tone, p: 1.2, q: 3.6, seed }, { kind: 'louvres', tone, p: 0.24, q: 0.30, seed },
    { kind: 'fins', tone, p: 0.30, q: 0.45, seed }, { kind: 'panels', tone, p: 6.0, q: 2.4, seed },
  ]
  const second: Skin = way === 3 ? { kind: 'panels', tone: other, p: 1.5, q: 1.5, seed } : dice(seed, 34) < 0.5 ? { kind: 'fins', tone: other, p: 0.42, q: 0.4, seed } : { kind: 'panels', tone: other, p: 1.0, q: 2.4, seed }
  return { body: skins[way], accent: second, plinthM: 0.45 + dice(seed, 35) * 0.5 }
}

interface Side { a: P2; b: P2; l: number }

/** Clad every free wall of a hall. `shops` tells the walls that have shop windows already. */
export function hallWalls(out: SkinSoup, m: MallShape, shops: (s: Side) => boolean, ways: ReadonlyArray<{ a: P2 }>): void {
  const seed = m.seed ?? 0, c = hallCladding(seed)
  m.ring.forEach((a, i) => {
    const b = m.ring[(i + 1) % m.ring.length], l = Math.hypot(b.x - a.x, b.y - a.y)
    if (l < 1.2) return
    const shared = m.blocked(a, b), over = shared ? m.blockedTo?.(a, b) ?? Infinity : 0
    if (shared && m.topM - over < 1.2) return
    const u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }, n = { x: u.y, y: -u.x }, at = (t: number, d: number): P2 => ({ x: a.x + u.x * t + n.x * d, y: a.y + u.y * t + n.y * d })
    if (shared) {
      // Over a lower neighbour: the same cladding, and nothing one could walk up to.
      out.face(at(0, 0.06), at(l, 0.06), Math.max(0, over - 0.2), m.topM - 0.02, { ...c.body, seed: seed + i })
      out.box(at(l / 2, 0.06), u, l / 2, 0.07, m.topM - 0.18, m.topM + 0.01, mix(c.body.tone, STEEL, 0.6))
      return
    }
    const g = [0, l / 2, l].map((t) => m.groundM(at(t, 0.8))), low = Math.min(...g) - 0.25, foot = Math.max(...g) + c.plinthM, trade = shops({ a, b, l })
    if (m.topM - foot < 1.6) return
    const top = m.topM - 0.02
    if (trade && m.topM > 7.4) {
      // Over the shops the wall is the centre's face: the second stuff, set a hand's breadth out, with a line of shade under it.
      out.face(at(0, 0.05), at(l, 0.05), low, foot + 4.2, { ...c.body, seed: seed + i })
      const z = foot + 4.2, k = l > 40 ? Math.max(2, Math.round(l / 26)) : 1
      for (let q = 0; q < k; q++) { const t0 = (l * q) / k, t1 = (l * (q + 1)) / k, skin = q % 2 && k > 2 ? c.body : c.accent; out.face(at(t0, 0.24), at(t1, 0.24), z, top, { ...skin, seed: seed + i }) }
      out.quad([at(0, 0.05).x, at(0, 0.05).y, z], [at(l, 0.05).x, at(l, 0.05).y, z], [at(l, 0.24).x, at(l, 0.24).y, z], [at(0, 0.24).x, at(0, 0.24).y, z], STEEL)
      for (const [p, q] of [[at(l, 0.24), at(l, 0)], [at(0, 0), at(0, 0.24)]]) out.wall(p, q, z, top, c.accent.tone)
      out.box(at(l / 2, 0.13), u, l / 2, 0.13, top - 0.12, top + 0.03, STEEL)
      return
    }
    out.wall(at(0, 0.10), at(l, 0.10), low, foot, PLINTH)
    out.face(at(0, 0.06), at(l, 0.06), foot, top, { ...c.body, seed: seed + i })
    out.box(at(l / 2, 0.06), u, l / 2, 0.07, top - 0.16, top + 0.03, mix(c.body.tone, STEEL, 0.6))
    if (l < 7 || !m.fine || trade || ways.some((w) => w.a === a)) return
    back(out, m, at, u, l, foot, top, seed * 7 + i)
  })
}

/** What grows on a wall: wires, and tufts of leaves that thin out as they go up and to the sides. */
function climbers(out: SkinSoup, at: (t: number, d: number) => P2, u: P2, t: number, half: number, foot: number, top: number, seed: number): void {
  const tall = (top - foot) * 0.88, wires = Math.max(3, Math.round(half / 0.45))
  for (let j = 0; j <= wires; j++) out.box(at(t - half + (2 * half * j) / wires, 0.10), u, 0.008, 0.008, foot, foot + tall, STEEL)
  for (let j = 0; j < 290; j++) {
    const a = dice(seed, 200 + j), b = dice(seed, 1300 + j), h = b * Math.sqrt(b), x = (a * 2 - 1) * half
    // Each plant has its own height: some have reached the top, others have not.
    const plant = (a * 6) % 1, reach = 0.35 + 0.65 * dice(seed, 400 + Math.floor(a * 6))
    if (h > reach * (0.55 + 0.45 * Math.sin(Math.PI * plant))) continue
    // A tuft: a leaf shape of five corners that hangs, turned a little each way.
    const r = 0.10 + 0.13 * dice(seed, 500 + j), turn = dice(seed, 600 + j) * 6.28, d = 0.13 + 0.14 * dice(seed, 700 + j) * (1 - 0.5 * h), z = foot + 0.05 + h * tall
    const leaf = mix(LEAF, [0.19, 0.25, 0.08], dice(seed, 800 + j)), lean = (dice(seed, 900 + j) - 0.5) * 0.16
    const v = [0, 1, 2, 3, 4].map((q) => { const w = turn + (q * 6.28) / 5, e = r * (q === 0 ? 1.45 : 1), s = Math.cos(w) * e, t0 = Math.sin(w) * e, g = at(t + x + s, d + (s / r) * lean * 0.5 + 0.03 * Math.cos(w * 2)); return [g.x, g.y, z + t0] as const })
    out.quad(v[0], v[1], v[2], v[3], leaf); out.tri(v[0], v[3], v[4], [out.nor[out.nor.length - 3], out.nor[out.nor.length - 2], out.nor[out.nor.length - 1]], mix(leaf, LEAF, 0.4))
  }
}

function back(out: SkinSoup, m: MallShape, at: (t: number, d: number) => P2, u: P2, l: number, foot: number, top: number, seed: number): void {
  const free = (t: number, r: number): boolean => t > r && t < l - r && !(m.doors ?? []).some((d) => Math.hypot(at(t, 0).x - d.x, at(t, 0).y - d.y) < d.r + r)
  const bay = 5.5 + dice(seed, 1) * 3, count = Math.max(1, Math.floor(l / bay)), w = l / count
  // A gutter pipe at every second bay, down into a shoe.
  for (let k = 1; k < count; k += 2) if (free(k * w, 0.2)) out.box(at(k * w, 0.16), u, 0.06, 0.06, foot - 0.4, top - 0.2, ZINC)
  for (let k = 0; k < count; k++) {
    const t = (k + 0.5) * w, z = m.groundM(at(t, 0.8)) + 0.04, r = dice(seed, 10 + k)
    if (!free(t, 1.6)) continue
    if (r < 0.26) {
      // Staff: a pair of steel doors with a small roof and a lamp.
      out.box(at(t, 0.12), u, 0.98, 0.07, z, z + 2.25, DOOR); for (const e of [-0.98, 0, 0.98]) out.box(at(t + e, 0.19), u, 0.035, 0.03, z, z + 2.28, STEEL)
      out.box(at(t, 0.6), u, 1.3, 0.5, z + 2.62, z + 2.72, STEEL); out.box(at(t, 0.18), u, 0.2, 0.06, z + 2.40, z + 2.52, LAMP)
    } else if (r < 0.48) {
      // A grille for the machines behind.
      const h = Math.min(top - foot - 1.4, 1.7)
      if (h > 0.6) { out.box(at(t, 0.10), u, 1.32, 0.06, foot + 0.55, foot + 0.67 + h, STEEL); out.face(at(t - 1.25, 0.18), at(t + 1.25, 0.18), foot + 0.6, foot + 0.62 + h, { kind: 'louvres', tone: ZINC, p: 0.16, q: 0.5, seed }) }
    } else if (r < 0.62 && top - foot > 3.6) {
      // A box for a poster, lit, and nothing on it.
      const tone = POSTER[Math.floor(dice(seed, 40 + k) * POSTER.length)], hw = Math.min(1.9, w * 0.32), h = Math.min(3.2, top - foot - 1.6)
      out.box(at(t, 0.14), u, hw + 0.08, 0.09, foot + 0.72, foot + 0.88 + h, STEEL); out.wall(at(t - hw, 0.24), at(t + hw, 0.24), foot + 0.8, foot + 0.8 + h, tone, mix(tone, [0.8, 0.8, 0.78], 0.25))
    } else if (r < 0.72) {
      // Climbers on wires.
      climbers(out, at, u, t, w * 0.36, foot, top, seed * 3 + k)
    }
  }
  if (l > 14 && dice(seed, 3) < 0.4) for (let t = 1; t < l - 1; t += 2.4) if (free(t, 0.5) && free(t + 2.4, 0.5)) { const z = m.groundM(at(t, 1)); out.box(at(t, 0.55), u, 0.04, 0.04, z, z + 0.5, RAIL); out.box(at(t + 1.2, 0.55), u, 1.2, 0.035, z + 0.38, z + 0.5, RAIL) }
}
