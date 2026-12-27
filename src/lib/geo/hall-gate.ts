// ─── hall-gate ────────────────────────────────────────────────────────────────
// THE WAY INTO A SHOPPING CENTRE is the one thing its owner spends on: from the
// street it is how one centre is told from the next. Four of them, by the centre's
// number: a glass box (mall-form's own), a frame of stone with the glass far back
// in it, a round glass drum under a disc, and a roof on thin columns.
//
// PURE: metres in, triangles out.

import type { P2, RGB } from './building-soup'
import type { SkinSoup } from './skin-soup'

const STONE: RGB = [0.56, 0.545, 0.51], STEEL: RGB = [0.13, 0.135, 0.145], LIGHT: RGB = [0.92, 0.88, 0.78], SOFFIT: RGB = [0.40, 0.31, 0.21], SIGN: RGB = [0.66, 0.66, 0.63], METAL: RGB = [0.45, 0.46, 0.47]
const dice = (seed: number, k: number): number => { const v = Math.sin((seed + 1) * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v) }

export interface Gate {
  at(t: number, d: number): P2
  u: P2
  /** Width and height to fill, and the level of its floor and of the ground under it. */
  w: number; h: number; z0: number; foot: number
  seed: number
  fine: boolean
  /** What it looks at, 0 to 3 (mall-kinds): a lane has no room for what stands out far. */
  street: number
}

/** A street this wide has room for a drum or a porch. */
const ROOM = 0.9

/** Draw the centre's own way in; false leaves it to the glass box. */
export function hallGate(out: SkinSoup, g: Gate): boolean {
  const pick = Math.floor(dice(g.seed, 21) * 4), kind = pick > 1 && g.street < ROOM ? pick - 2 : pick
  if (kind === 0 || g.h < 5 || g.w < 8) return false
  if (kind === 1) portal(out, g); else if (kind === 2) drum(out, g); else porch(out, g)
  return true
}

/** A box one also sees from under. */
const beam = (out: SkinSoup, c: P2, u: P2, hu: number, hv: number, z0: number, z1: number, t: RGB): void => {
  out.box(c, u, hu, hv, z0, z1, t)
  const p = (i: number, j: number): [number, number, number] => [c.x + u.x * hu * i - u.y * hv * j, c.y + u.y * hu * i + u.x * hv * j, z0]
  out.quad(p(-1, 1), p(1, 1), p(1, -1), p(-1, -1), t)
}
const glass = (out: SkinSoup, a: P2, b: P2, z0: number, z1: number): void => out.face(a, b, z0, z1, { kind: 'windows', tone: STEEL, storeyM: (z1 - z0) / Math.max(1, Math.round((z1 - z0) / 3.2)), bayM: 2.2, windowM: 2.05, ink: STEEL, code: 10.5 })

/** The hall one sees through the doors, the leaves before it. */
function doors(out: SkinSoup, g: Gate, d: number, half: number): void {
  out.face(g.at(-half, d), g.at(half, d), g.z0, g.z0 + 2.55, { kind: 'display', tone: METAL, p: 9, seed: g.seed })
  const n = Math.max(2, Math.round(half / 0.65))
  for (let i = 0; i <= n; i++) out.box(g.at(-half + (2 * half * i) / n, d + 0.05), g.u, 0.035, 0.045, g.z0, g.z0 + 2.55, METAL)
  out.box(g.at(0, d + 0.05), g.u, half, 0.06, g.z0 + 2.5, g.z0 + 2.62, METAL)
}

function portal(out: SkinSoup, g: Gate): void {
  const { at, u, w, h, z0, foot } = g, deep = 2.2, f = 0.9, top = z0 + h + 1.1
  for (const k of [-1, 1]) out.box(at(k * (w / 2 - f / 2), deep / 2), u, f / 2, deep / 2, foot, top, STONE)
  beam(out, at(0, deep / 2), u, w / 2, deep / 2, top - 1.5, top, STONE)
  glass(out, at(-w / 2 + f, 0.32), at(w / 2 - f, 0.32), z0 + 2.7, top - 1.5)
  glass(out, at(-w / 2 + f, 0.30), at(w / 2 - f, 0.30), z0, z0 + 2.7)
  doors(out, g, 0.42, Math.min(3, w * 0.24))
  out.box(at(0, 0.9), u, w / 2 - f, 0.62, z0 + 2.75, z0 + 2.95, STEEL)
  // Light round the inside of the frame, which is what draws one in at night.
  out.face(at(-w / 2 + f, deep - 0.12), at(w / 2 - f, deep - 0.12), top - 1.6, top - 1.5, { kind: 'band', tone: LIGHT, ink: LIGHT })
  out.box(at(-w / 2 + f + Math.min(2.4, w * 0.2), deep + 0.06), u, Math.min(2.2, w * 0.18), 0.05, top - 1.05, top - 0.45, STEEL)
  out.wall(at(-w / 2, deep + 0.02), at(w / 2, deep + 0.02), foot, z0, STEEL)
}

function drum(out: SkinSoup, g: Gate): void {
  const { at, w, h, z0, foot } = g, R = Math.min(w / 2, 5.6), n = g.fine ? 24 : 12, top = z0 + h
  const p = (i: number, r: number): P2 => { const a = Math.PI * (1 - i / n); return at(Math.cos(a) * r, Math.sin(a) * r * 0.62) }
  const ring = (r: number, za: number, zb: number, t: RGB): void => { for (let i = 0; i < n; i++) out.wall(p(i, r), p(i + 1, r), za, zb, t) }
  const lid = (r: number, z: number, t: RGB, down: boolean): void => { const c = at(0, 0); for (let i = 0; i < n; i++) { const a = p(i, r), b = p(i + 1, r); if (down) out.tri([c.x, c.y, z], [b.x, b.y, z], [a.x, a.y, z], [0, 0, -1], t); else out.tri([c.x, c.y, z], [a.x, a.y, z], [b.x, b.y, z], [0, 0, 1], t) } }
  const doorsAt = (i: number): boolean => Math.abs(i + 0.5 - n / 2) < n * 0.17
  for (let i = 0; i < n; i++) {
    const a = p(i, R), b = p(i + 1, R)
    if (doorsAt(i)) out.face(a, b, z0, z0 + 2.7, { kind: 'display', tone: METAL, p: 9, seed: g.seed }); else glass(out, a, b, z0, z0 + 2.7)
    glass(out, a, b, z0 + 2.7, top)
  }
  ring(R + 0.12, foot, z0, STEEL)
  for (const z of [z0 + 2.7, top - 0.1]) ring(R + 0.05, z - 0.12, z, METAL)
  for (let i = 0; i <= n; i += g.fine ? 2 : 1) out.box(p(i, R + 0.05), g.u, 0.045, 0.045, z0, top, METAL)
  // The disc, wider than the drum, lit along its edge.
  const D = R + 1.7
  ring(D, top, top + 0.42, STONE); lid(D, top + 0.42, METAL, false); lid(D, top, SOFFIT, true)
  for (let i = 0; i < n; i++) out.face(p(i, D + 0.02), p(i + 1, D + 0.02), top + 0.04, top + 0.13, { kind: 'band', tone: LIGHT, ink: LIGHT })
  ring(R + 1.2, z0 + 2.9, z0 + 3.05, STEEL); lid(R + 1.2, z0 + 3.05, STEEL, false); lid(R + 1.2, z0 + 2.9, SOFFIT, true)
}

function porch(out: SkinSoup, g: Gate): void {
  const { at, u, w, h, z0, foot } = g, deep = 5.2, top = z0 + h + 0.5, wide = w / 2 + 1.6
  glass(out, at(-w / 2, 0.3), at(w / 2, 0.3), z0 + 2.7, top)
  glass(out, at(-w / 2, 0.28), at(w / 2, 0.28), z0, z0 + 2.7)
  for (let i = 0, n = Math.max(3, Math.round(w / 2.2)); i <= n; i++) out.box(at(-w / 2 + (w * i) / n, 0.45), u, 0.05, 0.16, z0, top, METAL)
  doors(out, g, 0.55, Math.min(3, w * 0.24))
  // The roof: thin at its edge, boards under it, held by columns in pairs.
  beam(out, at(0, deep / 2), u, wide, deep / 2, top, top + 0.4, STONE)
  const s = [at(-wide + 0.1, 0.1), at(wide - 0.1, 0.1), at(wide - 0.1, deep - 0.1), at(-wide + 0.1, deep - 0.1)]
  out.quad([s[0].x, s[0].y, top - 0.02], [s[1].x, s[1].y, top - 0.02], [s[2].x, s[2].y, top - 0.02], [s[3].x, s[3].y, top - 0.02], SOFFIT)
  out.face(at(-wide, deep + 0.02), at(wide, deep + 0.02), top + 0.03, top + 0.12, { kind: 'band', tone: LIGHT, ink: LIGHT })
  for (const k of [-1, -0.36, 0.36, 1]) {
    const c = at(k * (wide - 0.8), deep - 0.7), n = g.fine ? 16 : 8, q = (i: number): P2 => ({ x: c.x + Math.cos((i * 2 * Math.PI) / n) * 0.15, y: c.y + Math.sin((i * 2 * Math.PI) / n) * 0.15 })
    for (let i = 0; i < n; i++) out.wall(q(i), q(i + 1), foot, top, STEEL)
  }
  if (h > 5.4) out.box(at(-wide + 3, deep + 0.05), u, 2.2, 0.05, top + 0.42, top + 1.12, SIGN)
}
