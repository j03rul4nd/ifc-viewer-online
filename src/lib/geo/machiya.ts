// ─── machiya ──────────────────────────────────────────────────────────────────
// THE TOWN HOUSE OF AN OLD JAPANESE CITY. Narrow to the street and deep behind it: a front
// house whose ridge runs along the street, tiled, with a second roof the width of the front
// over the ground floor; lattice below, a slit window or a row of blinds above; behind it a
// light court and a lower back house. And the house of a warrior: one storey under a hipped
// and gabled roof, boards below, plaster above, a porch.
//
// The frame of japanese-kit: x to the right and y away from whoever stands in front, metres.
// The outline, its front and its size are the map's; everything else is TYPICAL of the kind,
// chosen by the building's own seed, and the building says so (`machiya.estimated`).
//
// PURE: numbers in, triangles out.

import type { P2, RGB } from './building-soup'
import { sacredBox } from './japanese-halls'
import { Kit, place, roof, slopeAt, TONE, type P3 } from './japanese-kit'

export type MachiyaKind = 'home' | 'shop' | 'inn' | 'warrior'
export interface MachiyaStyle {
  /** Compass bearing its front looks to. */
  frontDeg: number
  kind: MachiyaKind
  seed: number
  /** Always: nobody mapped its lattice. */
  estimated: true
}

const mul = (t: RGB, k: number): RGB => [t[0] * k, t[1] * k, t[2] * k]
const pick = <T>(l: readonly T[], seed: number, salt: number): T => l[Math.floor(part(seed, salt + 60) * l.length)]
const part = (seed: number, salt: number): number => (((seed ^ (salt * 0x9e3779b1)) * 0x45d9f3b) >>> 0) / 4294967296

/** Earth plaster: ochre, grey, white, the red-brown of Gion. */
const PLASTER: readonly RGB[] = [[0.52, 0.42, 0.27], [0.60, 0.55, 0.44], [0.70, 0.68, 0.61], [0.40, 0.31, 0.21], [0.56, 0.47, 0.33]]
/** Wood gone dark, wood washed with red iron oxide. */
const WOOD: readonly RGB[] = [[0.090, 0.058, 0.040], [0.120, 0.075, 0.048], [0.150, 0.062, 0.040], [0.070, 0.050, 0.040], [0.185, 0.120, 0.075]]
const TILE: readonly RGB[] = [[0.112, 0.120, 0.132], [0.135, 0.140, 0.148], [0.098, 0.104, 0.114], [0.155, 0.158, 0.162]]
const CLOTH: readonly RGB[] = [[0.030, 0.050, 0.130], [0.34, 0.085, 0.035], [0.075, 0.055, 0.045], [0.60, 0.56, 0.47], [0.060, 0.130, 0.080], [0.20, 0.055, 0.090]]
const BLIND: RGB = [0.36, 0.265, 0.135], BAMBOO: RGB = [0.40, 0.315, 0.165], PAPER: RGB = [0.72, 0.64, 0.47]

/** `k` moved by `y` (and `x`) and added. */
function join(out: Kit, k: Kit, y: number, x = 0): void {
  out.pad(); k.pad()
  for (let i = 0; i < k.pos.length; i += 3) out.pos.push(k.pos[i] + x, k.pos[i + 1] + y, k.pos[i + 2])
  for (const v of k.nor) out.nor.push(v)
  for (const v of k.col) out.col.push(v)
  for (const v of k.uv) out.uv.push(v)
}

/** A pane that looks to the visitor, `out` metres in front of the plane `y`. */
const face = (k: Kit, x0: number, x1: number, z0: number, z1: number, y: number, t: RGB, top = t): void => k.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], t, top)
/** The same as a board a few centimetres thick. */
function board(k: Kit, x0: number, x1: number, z0: number, z1: number, y: number, thick: number, t: RGB): void {
  face(k, x0, x1, z0, z1, y - thick, t)
  k.quad([x0, y, z0], [x0, y - thick, z0], [x0, y - thick, z1], [x0, y, z1], mul(t, 0.8)); k.quad([x1, y - thick, z0], [x1, y, z0], [x1, y, z1], [x1, y - thick, z1], mul(t, 0.8))
  k.quad([x0, y - thick, z1], [x1, y - thick, z1], [x1, y, z1], [x0, y, z1], mul(t, 1.15))
}
/** Upright bars before the dark of a room; from afar the one tone they make together. */
function lattice(k: Kit, x0: number, x1: number, z0: number, z1: number, y: number, t: RGB, fine: boolean, step = 0.13): void {
  if (x1 - x0 < 0.2) return
  if (!fine) { face(k, x0, x1, z0, z1, y - 0.03, mul(t, 0.72)); return }
  face(k, x0, x1, z0, z1, y - 0.01, TONE.inside)
  const n = Math.max(2, Math.round((x1 - x0) / step)), w = step * 0.46
  for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; face(k, x - w / 2, x + w / 2, z0, z1, y - 0.06, t) }
  for (const z of [z0 + 0.04, (z0 + z1) / 2, z1 - 0.04]) face(k, x0, x1, z - 0.035, z + 0.035, y - 0.07, mul(t, 1.12))
}

/** The roof over the ground floor: tiles on rafters, along the whole front. */
function pent(k: Kit, x0: number, x1: number, y: number, z: number, out: number, tile: RGB, wood: RGB, fine: boolean): void {
  const drop = out * 0.36, a: P3 = [x0, y - out, z - drop], b: P3 = [x1, y - out, z - drop], c: P3 = [x1, y, z], d: P3 = [x0, y, z], l = Math.hypot(1, 0.36), n: P3 = [0, -0.36 / l, 1 / l], s = Math.hypot(out, drop)
  k.cover([a, b, c], [n, n, n], tile, [x0, 0, x1, 0, x1, s]); k.cover([a, c, d], [n, n, n], tile, [x0, 0, x1, s, x0, s])
  k.quad([x0, y - out, z - drop - 0.11], [x1, y - out, z - drop - 0.11], b, a, mul(tile, 0.75))
  k.quad([x1, y - out, z - drop - 0.11], [x0, y - out, z - drop - 0.11], [x0, y, z - 0.13], [x1, y, z - 0.13], mul(wood, 0.8))
  for (const [x, e] of [[x0, -1], [x1, 1]] as const) { const p: P3 = [x, y - out, z - drop - 0.11], q: P3 = [x, y, z - 0.13]; if (e < 0) k.quad(q, p, [x, y - out, z - drop], [x, y, z], mul(tile, 0.8)); else k.quad(p, q, [x, y, z], [x, y - out, z - drop], mul(tile, 0.8)) }
  if (fine) for (let i = 0, m = Math.max(3, Math.round((x1 - x0) / 0.45)); i <= m; i++) { const x = x0 + 0.05 + ((x1 - x0 - 0.1) * i) / m; face(k, x - 0.03, x + 0.03, z - drop - 0.19, z - drop - 0.11, y - out + 0.05, mul(wood, 1.2)) }
}

/** Walls of one of its houses: plaster on boards, with its corner posts. */
function body(k: Kit, a: number, b: number, skirt: number, top: number, plaster: RGB, wood: RGB, boardsM: number): void {
  const r: P2[] = [{ x: -a, y: -b }, { x: a, y: -b }, { x: a, y: b }, { x: -a, y: b }]
  for (let i = 0; i < 4; i++) {
    const p = r[i], q = r[(i + 1) % 4]
    k.wall(p, q, -skirt, boardsM, wood, mul(wood, 1.15)); k.wall(p, q, boardsM, top, plaster)
  }
}

/** What stands behind the lattice front: windows of a back wall, few and small. */
function backWindows(k: Kit, a: number, y: number, floors: ReadonlyArray<number>, wood: RGB): void {
  for (const z of floors) for (let x = -a + 0.7; x + 1.5 < a; x += 2.4) { k.quad([x + 1.5, y + 0.03, z], [x, y + 0.03, z], [x, y + 0.03, z + 1], [x + 1.5, y + 0.03, z + 1], TONE.inside); k.quad([x + 1.58, y + 0.02, z - 0.08], [x - 0.08, y + 0.02, z - 0.08], [x - 0.08, y + 0.02, z + 1.08], [x + 1.58, y + 0.02, z + 1.08], mul(wood, 1.3)) }
}

function townHouse(s: MachiyaStyle, w: number, d: number, skirt: number, fine: boolean): Kit {
  const out = new Kit(), r = (salt: number): number => part(s.seed, salt), a = w / 2
  const wood = pick(WOOD, s.seed, 3), plaster = pick(PLASTER, s.seed, 7), tile = pick(TILE, s.seed, 11), under = mul(wood, 1.2)
  // The front house, and what is left of the plot behind it.
  const court = d > 15 ? 2.4 + 1.6 * r(1) : 0, front = d > 15 ? Math.min(10.5, Math.max(6.5, d * 0.45)) : d, back = d - front - court
  const low = s.kind !== 'inn' && r(2) < 0.42, G = 2.78 + 0.2 * r(3), eave = low ? G + 1.95 : G + 2.75 + 0.2 * r(4)
  const b = front / 2, y0 = -d / 2, yc = y0 + b, F = new Kit()
  body(F, a - 0.02, b, skirt, eave, plaster, wood, 0.35)
  const spec = { kind: 'gable' as const, a: a + 0.10, b: b + 0.62, z: eave - 0.18, rise: (b + 0.62) * (0.40 + 0.07 * r(5)), lift: 0, s: 0, wa: a - 0.02, wb: b, tone: tile, edge: mul(wood, 1.1), under, gable: plaster, ridge: mul(tile, 1.1), fine: fine && w > 3 }
  roof(F, spec)
  // The little roof over the hearth that lets the smoke out.
  if (fine && r(6) < 0.3 && b > 3.5) { const top = slopeAt(spec, 1), v = new Kit(); v.box({ x: 0, y: 0 }, { x: 1, y: 0 }, 0.8, 0.5, top - 0.6, top + 0.45, wood); roof(v, { ...spec, a: 1.15, b: 0.95, z: top + 0.42, rise: 0.4, wa: 0.8, wb: 0.5, fine: false }); join(F, v, 0) }
  const y = -b, door = Math.min(1.7, w * 0.32), left = r(8) < 0.5, dx0 = left ? -a + 0.16 : a - 0.16 - door, dx1 = dx0 + door, lx0 = left ? dx1 + 0.12 : -a + 0.16, lx1 = left ? a - 0.16 : dx0 - 0.12
  // The ground floor: posts, the sliding door, the lattice.
  face(F, -a, a, -skirt, 0.22, y - 0.05, TONE.stoneDark)
  for (const x of [-a + 0.07, left ? dx1 + 0.06 : dx0 - 0.06, a - 0.07]) board(F, x - 0.07, x + 0.07, 0, G, y, 0.10, wood)
  board(F, -a, a, G - 0.42, G - 0.2, y, 0.09, wood)
  face(F, dx0, dx1, 0.02, 2.08, y - 0.02, TONE.inside); lattice(F, dx0, dx1, 0.75, 2.05, y - 0.01, mul(wood, 1.5), fine, 0.2); face(F, dx0, dx1, 0.05, 0.72, y - 0.06, mul(wood, 1.35))
  if (s.kind === 'shop' && r(9) < 0.62) {
    // Open to the street by day: goods on a bench under the awning of the roof.
    face(F, lx0, lx1, 0.55, G - 0.45, y - 0.02, [0.115, 0.080, 0.045]); board(F, lx0, lx1, 0.2, 0.68, y, 0.45, mul(wood, 1.7))
    for (let i = 0, m = Math.max(2, Math.round((lx1 - lx0) / 0.55)); i < m; i++) { const x = lx0 + ((lx1 - lx0) * (i + 0.5)) / m, t = CLOTH[(s.seed + i * 5) % CLOTH.length]; F.box({ x, y: y - 0.24 }, { x: 1, y: 0 }, 0.2, 0.14, 0.68, 0.76 + 0.16 * part(s.seed, 30 + i), [t[0] * 0.7 + 0.16, t[1] * 0.7 + 0.13, t[2] * 0.7 + 0.09]) }
  } else {
    lattice(F, lx0, lx1, 0.62, G - 0.45, y, wood, fine)
    face(F, lx0, lx1, 0.22, 0.62, y - 0.04, mul(wood, 1.2))
    // A fence of bent bamboo keeps feet and wheels off the wall.
    if (s.kind !== 'shop' && r(10) < 0.6 && lx1 - lx0 > 1) {
      const n = 4, arc = Array.from({ length: n + 1 }, (_, i): [number, number] => { const t = (i / n) * (Math.PI / 2); return [y - 0.08 - 0.44 * Math.cos(t), 0.92 * Math.sin(t)] })
      for (let i = 0; i < n; i++) F.quad([lx0, arc[i][0], arc[i][1]], [lx1, arc[i][0], arc[i][1]], [lx1, arc[i + 1][0], arc[i + 1][1]], [lx0, arc[i + 1][0], arc[i + 1][1]], mul(BAMBOO, i % 2 ? 0.92 : 1))
      if (fine) for (let i = 0, m = Math.round((lx1 - lx0) / 0.22); i <= m; i++) { const x = lx0 + ((lx1 - lx0) * i) / m; for (let j = 0; j < n; j++) F.quad([x - 0.012, arc[j][0] - 0.012, arc[j][1]], [x + 0.012, arc[j][0] - 0.012, arc[j][1]], [x + 0.012, arc[j + 1][0] - 0.012, arc[j + 1][1] + 0.01], [x - 0.012, arc[j + 1][0] - 0.012, arc[j + 1][1] + 0.01], mul(BAMBOO, 0.45)) }
    }
  }
  const eaveOut = 0.95 + 0.2 * r(12)
  pent(F, -a, a, y, G + 0.12, eaveOut, tile, wood, fine)
  // Over it: a slit window in the plaster of a low attic, or lattice and blinds along a full floor.
  const z0 = G + 0.42, z1 = eave - 0.42
  if (low) {
    const n = Math.max(1, Math.round(w / 3.2)), ww = Math.min(1.9, (w / n) * 0.62)
    for (let i = 0; i < n; i++) {
      const x = -a + (w * (i + 0.5)) / n
      board(F, x - ww / 2 - 0.07, x + ww / 2 + 0.07, z0 + 0.12, z1 - 0.02, y, 0.05, mul(plaster, 1.06))
      if (fine) for (let j = 0, m = Math.round(ww / 0.17); j < m; j++) { const q = x - ww / 2 + (ww * (j + 0.5)) / m; face(F, q - 0.035, q + 0.035, z0 + 0.22, z1 - 0.12, y - 0.056, TONE.inside) }
      else face(F, x - ww / 2, x + ww / 2, z0 + 0.22, z1 - 0.12, y - 0.056, mul(plaster, 0.55))
    }
  } else {
    lattice(F, -a + 0.2, a - 0.2, z0, z1, y, mul(wood, 1.15), fine, 0.24)
    board(F, -a + 0.1, a - 0.1, z0 - 0.12, z0, y, 0.16, wood); board(F, -a, a, z1, z1 + 0.14, y, 0.09, wood)
    const n = Math.max(1, Math.round(w / 1.9)), ww = (w - 0.4) / n
    if (r(13) < 0.66) for (let i = 0; i < n; i++) { const x = -a + 0.2 + ww * i, drop = (z1 - z0) * (0.45 + 0.5 * part(s.seed, 40 + i)); face(F, x + 0.06, x + ww - 0.06, z1 - drop, z1, y - 0.13, BLIND, mul(BLIND, 0.85)); if (fine) face(F, x + 0.04, x + ww - 0.04, z1 - drop - 0.05, z1 - drop + 0.02, y - 0.14, mul(BLIND, 0.5)) }
  }
  if (s.kind !== 'home' || r(14) < 0.12) {
    // A cloth over the door, in as many lengths as fit, a lamp of paper beside it, a board over the roof.
    const cloth = pick(CLOTH, s.seed, 5), n = 3, z = 2.12
    for (let i = 0; i < n; i++) { const x = dx0 + (door * i) / n; face(F, x + 0.015, x + door / n - 0.015, z - (s.kind === 'inn' ? 1.05 : 0.7), z, y - 0.2, cloth, mul(cloth, 1.1)); if (fine && i === 1) face(F, x + door / n / 2 - 0.09, x + door / n / 2 + 0.09, z - 0.45, z - 0.24, y - 0.206, cloth[0] > 0.5 ? CLOTH[2] : TONE.plaster) }
    const lx = left ? dx1 + 0.3 : dx0 - 0.3
    F.drum(lx, y - 0.34, 0.10, 0.17, 1.55, 1.68, 8, PAPER, true, false); F.drum(lx, y - 0.34, 0.17, 0.17, 1.68, 2.0, 8, s.kind === 'inn' ? [0.62, 0.13, 0.055] : PAPER, true, false); F.drum(lx, y - 0.34, 0.17, 0.10, 2.0, 2.13, 8, mul(wood, 1.2))
    if (s.kind === 'shop' && w > 3.4) {
      const hw = Math.min(1.3, w * 0.26), zs = G + 0.42, ys = y - 0.42
      F.box({ x: left ? a * 0.2 : -a * 0.2, y: ys }, { x: 1, y: 0 }, hw, 0.05, zs - 0.15, zs + 0.5, r(15) < 0.5 ? mul(wood, 1.6) : [0.30, 0.20, 0.11])
      if (fine) for (let i = 0; i < 4; i++) { const x = (left ? a * 0.2 : -a * 0.2) + hw * (-0.72 + 0.48 * i); face(F, x - hw * 0.14, x + hw * 0.14, zs + 0.03, zs + 0.09, ys - 0.056, TONE.gold); face(F, x - 0.025, x + 0.025, zs - 0.06, zs + 0.36, ys - 0.056, TONE.gold); face(F, x - hw * 0.1, x + hw * 0.1, zs + 0.24, zs + 0.29, ys - 0.056, TONE.gold) }
    }
  }
  backWindows(F, a, b, low ? [0.9] : [0.9, G + 0.6], wood)
  join(out, F, yc)
  if (back > 2) {
    // The back house, lower, and the wing along one side that joins the two past the court.
    const B = new Kit(), hb = back / 2, e2 = back > 7 ? eave - 0.25 : 3.1
    body(B, a - 0.05, hb, skirt, e2, plaster, wood, 0.35)
    roof(B, { ...spec, a: a + 0.05, b: hb + 0.5, z: e2 - 0.18, rise: (hb + 0.5) * 0.44, wa: a - 0.05, wb: hb, fine: false })
    backWindows(B, a, hb, e2 > 4 ? [0.9, G + 0.6] : [0.9], wood)
    join(out, B, d / 2 - hb)
    if (court > 0) {
      const C = new Kit(), cw = Math.min(1.25, w * 0.2), side = left ? 1 : -1, x = side * (a - cw - 0.05)
      C.box({ x, y: 0 }, { x: 1, y: 0 }, cw, court / 2 + 0.05, -skirt, 2.6, plaster, tile)
      // Moss, a stone lantern and one tree's worth of green in the court.
      C.quad([-a, -court / 2, 0.05], [a, -court / 2, 0.05], [a, court / 2, 0.05], [-a, court / 2, 0.05], [0.095, 0.120, 0.045])
      const gx = -side * a * 0.35
      C.box({ x: gx, y: 0.2 }, { x: 1, y: 0 }, 0.16, 0.16, 0.05, 0.8, TONE.stone); C.box({ x: gx, y: 0.2 }, { x: 1, y: 0 }, 0.28, 0.28, 0.8, 1.05, TONE.stoneDark)
      C.drum(gx + 0.9, -0.2, 0.7, 0.05, 1.5, 2.9, 7, [0.070, 0.125, 0.040]); C.drum(gx + 0.9, -0.2, 0.25, 0.7, 1.05, 1.5, 7, [0.055, 0.100, 0.034], true, false); C.drum(gx + 0.9, -0.2, 0.06, 0.05, 0, 1.2, 5, wood, true, false)
      for (const q of [-1, 1]) C.wall({ x: q * a, y: q * (-court / 2) }, { x: q * a, y: q * (court / 2) }, -skirt, 2.3, wood)
      join(out, C, y0 + front + court / 2)
    }
  }
  return out
}

/** The house of a warrior: low, wide, a porch with a gable of its own. */
function warrior(s: MachiyaStyle, w: number, d: number, skirt: number, fine: boolean): Kit {
  const k = new Kit(), r = (n: number): number => part(s.seed, n), wood = WOOD[3], white: RGB = [0.70, 0.68, 0.62], tile = pick(TILE, s.seed, 11)
  const wide = w >= d, A = Math.max(w, d) / 2, B = Math.min(w, d) / 2, e = Math.min(0.95, B * 0.2), H = 3.35 + 0.3 * r(1), K = new Kit()
  K.box({ x: 0, y: 0 }, { x: 1, y: 0 }, A - e + 0.3, B - e + 0.3, -skirt, 0.32, TONE.stone)
  const a = A - e, b = B - e, ring: P2[] = [{ x: -a, y: -b }, { x: a, y: -b }, { x: a, y: b }, { x: -a, y: b }]
  for (let i = 0; i < 4; i++) {
    const p = ring[i], q = ring[(i + 1) % 4], l = Math.hypot(q.x - p.x, q.y - p.y), u = { x: (q.x - p.x) / l, y: (q.y - p.y) / l }, n = Math.max(2, Math.round(l / 1.95))
    K.wall(p, q, 0.32, 1.25, wood, mul(wood, 1.2)); K.wall(p, q, 1.25, H, white)
    for (let j = 0; j <= n; j++) { const c = { x: p.x + u.x * l * (j / n) + u.y * 0.02, y: p.y + u.y * l * (j / n) - u.x * 0.02 }; K.box(c, u, 0.075, 0.05, 0.3, H, wood) }
    // Paper screens between every other pair of posts, behind their bars.
    for (let j = 0; j < n; j++) if ((j + i + s.seed) % 3 !== 0) { const g = (m: number, z: number): P3 => [p.x + u.x * l * m + u.y * 0.03, p.y + u.y * l * m - u.x * 0.03, z], m0 = (j + 0.08) / n, m1 = (j + 0.92) / n; K.quad(g(m0, 0.5), g(m1, 0.5), g(m1, 2.3), g(m0, 2.3), fine ? PAPER : mul(PAPER, 0.8)); if (fine) for (let q2 = 1; q2 < 5; q2++) { const m2 = m0 + ((m1 - m0) * q2) / 5, o = 0.018 / l; const h = (mm: number, z: number): P3 => { const v = g(mm, z); return [v[0] + u.y * 0.01, v[1] - u.x * 0.01, z] }; K.quad(h(m2 - o, 0.5), h(m2 + o, 0.5), h(m2 + o, 2.3), h(m2 - o, 2.3), wood) } }
  }
  roof(K, { kind: 'irimoya', a: A, b: B, z: H - 0.1, rise: B * 0.72, lift: 0.12, s: B * 0.42, wa: a, wb: b, tone: tile, edge: wood, under: mul(wood, 1.3), gable: white, ridge: mul(tile, 1.1), fine })
  join(k, wide ? K : place(K, { x: 0, y: 0 }, { x: 1, y: 0 }), 0)
  // The porch, before the front.
  const P = new Kit(), pw = Math.min(2.3, w * 0.16), hw = d / 2
  if (w > 7) {
    P.box({ x: 0, y: 0 }, { x: 1, y: 0 }, pw, 1.2, -skirt, 0.28, TONE.stone)
    for (const x of [-1, 1]) P.box({ x: x * (pw - 0.15), y: -1.0 }, { x: 1, y: 0 }, 0.09, 0.09, 0.28, 2.75, wood)
    const g = new Kit(); roof(g, { kind: 'gable', a: 1.75, b: pw + 0.45, z: 2.7, rise: (pw + 0.45) * 0.6, lift: 0, s: 0, wa: 1.35, wb: pw, tone: tile, edge: wood, under: mul(wood, 1.3), gable: white, ridge: mul(tile, 1.1), fine: false }); join(P, place(g, { x: 0, y: 0 }, { x: 1, y: 0 }), 0)
    face(P, -pw + 0.3, pw - 0.3, 0.3, 2.3, 0.9, TONE.inside)
    join(k, P, -hw - 0.15 + e, r(2) < 0.5 ? -w * 0.18 : w * 0.18)
  }
  return k
}

/** Its eaves over the street, metres: what a tagged or guessed height is replaced by. */
export const MACHIYA_TOP_M = 8

/** One house where its outline is. `ring` runs counter-clockwise, metres. */
export function machiyaBuilding(s: MachiyaStyle, ring: ReadonlyArray<P2>, skirtM: number, fine: boolean): Kit {
  const f = (s.frontDeg * Math.PI) / 180, box = sacredBox(ring, { x: Math.sin(f), y: Math.cos(f) })
  const k = s.kind === 'warrior' ? warrior(s, box.w, box.d, skirtM, fine) : townHouse(s, box.w, box.d, skirtM, fine)
  k.pad()
  return place(k, box.c, box.front)
}
