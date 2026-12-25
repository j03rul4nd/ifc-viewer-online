// ─── roof-terrace ─────────────────────────────────────────────────────────────
// What is lived on a flat roof: the top floor set back behind its own terrace, as half the
// blocks of a Mediterranean city have it, and the pergolas, planters, air conditioners,
// flues, tanks and aerials that stand on the rest.
//
// The attic is a mass and is always there; the small things are copies of one box
// (house-relief) and go when they are smaller than a pixel. Nobody mapped any of it: an
// ESTIMATE, seeded by the building's id, where `building:levels` leaves room for it
// (an attic is a level mappers leave out, and a measured height already holds it).
//
// PURE: metres round the building's centre, up from its ground.

import type { P2, RGB, Soup } from './building-soup'
import { variate } from './feature-variation'
import type { ReliefKit } from './house-relief'
import { faceTriangles, ringAreaM2, type P3 } from './roof-form'

export const ATTIC_M = 2.85

const inside = (r: ReadonlyArray<P2>, x: number, y: number): boolean => {
  let hit = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i].y > y !== r[j].y > y && x < ((r[j].x - r[i].x) * (y - r[i].y)) / (r[j].y - r[i].y) + r[i].x) hit = !hit
  return hit
}

/**
 * The outline of a floor set back `backM` from every open wall and flush with the shared
 * ones. Null where the plot has no room for it: no wall may turn round or cross another.
 */
export function setBack(ring: ReadonlyArray<P2>, party: ReadonlyArray<boolean>, backM: number): P2[] | null {
  const n = ring.length
  const nor = ring.map((a, i) => { const b = ring[(i + 1) % n], l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: -(b.y - a.y) / l, y: (b.x - a.x) / l } })
  const d = party.map((p) => (p ? 0.02 : backM))
  const out = ring.map((p, i) => {
    const h = (i + n - 1) % n, a = nor[h], b = nor[i], det = a.x * b.y - a.y * b.x
    if (Math.abs(det) < 0.12) { const m = Math.max(d[h], d[i]); return { x: p.x + b.x * m, y: p.y + b.y * m } }
    return { x: p.x + (d[h] * b.y - d[i] * a.y) / det, y: p.y + (a.x * d[i] - b.x * d[h]) / det }
  })
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, e = { x: ring[j].x - ring[i].x, y: ring[j].y - ring[i].y }, f = { x: out[j].x - out[i].x, y: out[j].y - out[i].y }
    if (e.x * f.x + e.y * f.y <= 0 && Math.hypot(e.x, e.y) > 0.05) return null
    if (!inside(ring, out[i].x + (nor[i].x + nor[(i + n - 1) % n].x) * 0.05, out[i].y + (nor[i].y + nor[(i + n - 1) % n].y) * 0.05)) return null
  }
  return ringAreaM2(out) > 34 && ringAreaM2(out) > ringAreaM2(ring) * 0.3 ? out : null
}

/** The set-back top floor: walls, tall glass towards the terrace, a slab over it. Its roof's height. */
export function atticFloor(s: Soup, ring: ReadonlyArray<P2>, party: ReadonlyArray<boolean>, deckM: number, wall: RGB, roof: RGB): number {
  const n = ring.length, top = deckM + ATTIC_M, poly = ring.map((p): P3 => [p.x, p.y, 0])
  const glass: RGB = [0.045, 0.055, 0.065], frame: RGB = [0.20, 0.20, 0.20]
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n], l = Math.hypot(b.x - a.x, b.y - a.y)
    if (l < 0.05) continue
    s.wall(a, b, deckM - 0.1, top + 0.35, wall)
    const u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }, nx = u.y, ny = -u.x
    if (party[i] || l < 2.6) continue
    const q = (x: number, o: number, z: number): P3 => [a.x + u.x * x + nx * o, a.y + u.y * x + ny * o, z]
    const count = Math.max(1, Math.floor((l - 0.6) / 3.1)), step = l / count, w = Math.min(1.15, step * 0.38)
    for (let k = 0; k < count; k++) {
      const c = step * (k + 0.5)
      s.quad(q(c - w - 0.07, 0.02, deckM + 0.05), q(c + w + 0.07, 0.02, deckM + 0.05), q(c + w + 0.07, 0.02, deckM + 2.32), q(c - w - 0.07, 0.02, deckM + 2.32), frame)
      for (const side of [-1, 1]) { const m = c + (side * w) / 2; s.quad(q(m - w / 2 + 0.03, 0.035, deckM + 0.1), q(m + w / 2 - 0.03, 0.035, deckM + 0.1), q(m + w / 2 - 0.03, 0.035, deckM + 2.25), q(m - w / 2 + 0.03, 0.035, deckM + 2.25), glass) }
    }
    // A slab that shades the glass.
    s.quad(q(0, 0, top - 0.05), q(l, 0, top - 0.05), q(l, 0.55, top - 0.05), q(0, 0.55, top - 0.05), [wall[0] * 0.55, wall[1] * 0.55, wall[2] * 0.55])
    s.quad(q(0, 0.55, top - 0.05), q(l, 0.55, top - 0.05), q(l, 0.55, top + 0.13), q(0, 0.55, top + 0.13), wall)
    s.quad(q(0, 0.55, top + 0.13), q(l, 0.55, top + 0.13), q(l, 0, top + 0.13), q(0, 0, top + 0.13), wall)
  }
  s.flat(ring, faceTriangles(poly), top + 0.02, roof)
  return top + 0.02
}

const METAL: RGB = [0.52, 0.53, 0.53], WOOD: RGB = [0.24, 0.145, 0.085], LEAF: RGB = [0.075, 0.13, 0.045], CLAY: RGB = [0.40, 0.19, 0.10]

/** The small things along the edges of a deck. `keep`: an outline nothing may stand in (the attic). */
export function terraceKit(kit: ReliefKit, id: string, ring: ReadonlyArray<P2>, party: ReadonlyArray<boolean>, keep: ReadonlyArray<P2> | null, deckM: number, wall: RGB, south: boolean): void {
  const n = ring.length, dice = (c: number): number => variate(id, c)
  let pergola = dice(81) < (south ? 0.5 : 0.12)
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n], l = Math.hypot(b.x - a.x, b.y - a.y)
    if (l < 3.2) continue
    const u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }, m = { x: -u.y, y: u.x }
    const at = (x: number, d: number): P2 => ({ x: a.x + u.x * x + m.x * d, y: a.y + u.y * x + m.y * d })
    const free = (x: number, d: number, r: number): boolean => [[-r, -0.2], [r, -0.2], [r, 0.4], [-r, 0.4]].every(([p, q]) => { const c = at(x + p, d + q); return inside(ring, c.x, c.y) && !(keep && inside(keep, c.x, c.y)) })
    const k = 90 + i * 6, x = l * (0.22 + 0.56 * dice(k))
    if (party[i]) {
      // Against the wall of the neighbour: the machines and the flues.
      const units = Math.floor(dice(k + 1) * 3.4)
      for (let j = 0; j < units; j++) if (free(x + j * 1.15, 0.5, 0.5)) {
        const c = at(x + j * 1.15, 0.45)
        kit.box('bold', c, u, 0.86, 0.36, deckM + 0.12, 0.68, [0.60, 0.60, 0.58])
        kit.box('fine', { x: c.x + m.x * 0.14, y: c.y + m.y * 0.14 }, u, 0.46, 0.12, deckM + 0.24, 0.44, [0.10, 0.10, 0.10])
      }
      const f = l - x
      if (dice(k + 2) < 0.6 && free(f, 0.4, 0.4)) {
        kit.box('bold', at(f, 0.36), u, 0.9, 0.46, deckM, 1.75, wall)
        kit.box('fine', at(f, 0.36), u, 1.04, 0.6, deckM + 1.75, 0.09, CLAY)
        for (const s of [-0.24, 0.24]) kit.box('fine', at(f + s, 0.36), u, 0.2, 0.2, deckM + 1.84, 0.32, CLAY)
      }
      if (dice(k + 3) < 0.4 && free(l * 0.5, 0.35, 0.3)) {
        const c = at(l * 0.5, 0.35)
        kit.box('fine', c, u, 0.05, 0.05, deckM, 3.6, METAL)
        for (const [z, w] of [[3.5, 0.9], [3.25, 1.2], [3.0, 0.7]]) kit.box('fine', c, u, w, 0.03, deckM + z, 0.03, METAL)
      }
      continue
    }
    // Towards the air: planters, and one pergola.
    if (pergola && l > 5 && free(x, 2.6, 1.9) && free(x, 0.6, 1.9)) {
      pergola = false
      const white = dice(82) < 0.4, t: RGB = white ? [0.62, 0.61, 0.57] : WOOD
      for (const p of [-1.7, 1.7]) for (const d of [0.55, 2.95]) kit.box('bold', at(x + p, d), u, 0.12, 0.12, deckM, 2.25, t)
      for (const d of [0.55, 2.95]) kit.box('bold', at(x, d), u, 3.8, 0.1, deckM + 2.25, 0.16, t)
      for (let j = 0; j < 9; j++) kit.box('bold', at(x - 1.72 + j * 0.43, 1.75), u, white ? 0.4 : 0.09, 2.9, deckM + 2.41, 0.07, t)
      kit.box('bold', at(x, 1.7), u, 1.5, 0.8, deckM + 0.68, 0.06, t); kit.box('fine', at(x, 1.7), u, 0.2, 0.2, deckM, 0.68, t)
      continue
    }
    const pots = Math.floor(dice(k + 1) * (south ? 4 : 2))
    for (let j = 0; j < pots; j++) {
      const p = 0.9 + (l - 1.8) * dice(k + 2 + j * 0.37), w = 0.5 + 0.7 * dice(k + 3 + j * 0.61)
      if (!free(p, 0.55, w / 2)) continue
      kit.box('bold', at(p, 0.5), u, w, 0.38, deckM, 0.42, j % 2 ? CLAY : [0.42, 0.41, 0.39])
      kit.box('bold', at(p, 0.5), u, w * 0.94, 0.5, deckM + 0.42, 0.35 + 0.8 * dice(k + 4 + j * 0.53), LEAF)
    }
  }
}
