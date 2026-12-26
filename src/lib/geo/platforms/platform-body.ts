// ─── platform-body ────────────────────────────────────────────────────────────
// THE PLATFORM ITSELF: floor, edge, the wall under it and the roof over it.
//
// Floor     an edge stone of 30 cm that reaches out over the wall, a strip of
//           studs 80 cm in, tiles between. Darker under the middle of the roof.
// Roof      as such roofs are built: posts every six metres, a beam on each that
//           gets thinner outwards, purlins along, folded sheets on those with a
//           clear one to each bay, gutters where the water goes, lamps in rows.
//
// The outline, the tracks, whether there is a roof and what the floor is of come
// from the map. Post spacing, roof section and lamps are the usual ones, an
// ESTIMATE: `userData.approximate` says so.
//
// PURE but for the soup it writes to.

import type { P3, RGB } from '../street-solids'
import { BAY_M, KIND, type Kind, type PlatformSoup } from './platform-material'
import { coverAt, lengthOf, stripAt, type PlatformStrip, type StripAt } from './platform-strip'

export const EDGE_M = 0.3
/** The studs: from here to here, from the edge. */
export const TACTILE_M: readonly [number, number] = [0.8, 1.1]
const LIP_M = 0.24, RECESS_M = 0.34
const FLOOR: Record<'tiles' | 'asphalt' | 'concrete', RGB> = { tiles: [0.335, 0.318, 0.284], asphalt: [0.105, 0.106, 0.108], concrete: [0.285, 0.278, 0.262] }
const KIND_OF = { tiles: KIND.tiles, asphalt: KIND.asphalt, concrete: KIND.concrete } as const
const STONE: RGB = [0.43, 0.42, 0.395], YELLOW: RGB = [0.70, 0.46, 0.035], WALL: RGB = [0.27, 0.262, 0.245]
/** Steelwork: what one station has is painted in one colour. */
const STEELS: ReadonlyArray<RGB> = [[0.42, 0.45, 0.44], [0.30, 0.36, 0.34], [0.20, 0.215, 0.23], [0.50, 0.49, 0.455], [0.26, 0.205, 0.165]]
const SHEETS: ReadonlyArray<RGB> = [[0.29, 0.305, 0.31], [0.215, 0.25, 0.255], [0.31, 0.295, 0.27]]
const SOFFIT: RGB = [0.56, 0.56, 0.54], CLEAR: RGB = [0.50, 0.58, 0.60], TRAY: RGB = [0.5, 0.51, 0.52], LAMP: RGB = [1, 0.965, 0.88], GUTTER: RGB = [0.25, 0.265, 0.275], ZINC: RGB = [0.36, 0.375, 0.385]

export const steelOf = (p: PlatformStrip): RGB => STEELS[p.family % STEELS.length]

const at3 = (q: StripAt, d: number, z: number, e = 0): P3 => [q.x - q.uy * d + q.ux * e, q.y + q.ux * d + q.uy * e, q.z + z]

/** Every place along the strip where something changes, in order. */
function breaks(p: PlatformStrip, more: ReadonlyArray<number>, step = 0): number[] {
  const L = lengthOf(p), all = [...p.at.map((q) => q.s), ...more.filter((s) => s > 0.02 && s < L - 0.02)]
  if (step) for (let s = step; s < L; s += step) all.push(s)
  return all.sort((a, b) => a - b).filter((s, i, l) => i === 0 || s - l[i - 1] > 0.02)
}

export function drawFloor(p: PlatformStrip, out: PlatformSoup): void {
  const roofs = [...p.roofs, ...p.under].flatMap(([a, b]) => [a - 1, a + 2.5, b - 2.5, b + 1]), S = breaks(p, [...roofs, ...p.wells.flatMap((w) => [w.from, w.to])])
  const kindOf = p.facts.surface ?? 'tiles', tone = FLOOR[kindOf], kind = KIND_OF[kindOf]
  const wide = (q: StripAt): number => q.left - q.right
  for (let i = 1; i < S.length; i++) {
    const a = stripAt(p, S[i - 1]), b = stripAt(p, S[i]), m = (S[i - 1] + S[i]) / 2, ca = coverAt(p, S[i - 1] + 0.01), cb = coverAt(p, S[i] - 0.01), mid = stripAt(p, m)
    const well = p.wells.find((w) => m > w.from && m < w.to)
    /** A strip of floor between two offsets at each end; the light goes down towards the open side. */
    const band = (a0: number, a1: number, b0: number, b1: number, t: RGB, k: Kind, va: readonly [number, number] | null, up = 0): void => {
      if (a1 - a0 < 0.004 && b1 - b0 < 0.004) return
      const shade = (q: StripAt, c: number, d: number): number => c * (1 - 0.34 * Math.min(1, Math.abs(d) / Math.max(1.5, wide(q) / 2)) ** 2)
      out.quad(at3(a, a0, up), at3(b, b0, up), at3(b, b1, up), at3(a, a1, up), t, k,
        va ? [[a.s, va[0]], [b.s, va[0]], [b.s, va[1]], [a.s, va[1]]] : [[a.s, a0], [b.s, b0], [b.s, b1], [a.s, a1]],
        [shade(a, ca, a0), shade(b, cb, b0), shade(b, cb, b1), shade(a, ca, a1)])
    }
    // What is at an edge: a stone and, by a track, the studs. Narrow tips have the stone alone.
    const slim = Math.min(wide(a), wide(b)), studsR = mid.onRight && slim > (mid.onLeft ? 3 : 1.6), studsL = mid.onLeft && slim > (mid.onRight ? 3 : 1.6), e = Math.min(EDGE_M, slim * 0.3)
    const far = p.low ? 0.32 : TACTILE_M[0], to = far + 0.3
    let r0 = a.right + e, r1 = b.right + e, l0 = a.left - e, l1 = b.left - e
    band(a.right, r0, b.right, r1, STONE, KIND.edge, [0, e]); band(l0, a.left, l1, b.left, STONE, KIND.edge, [e, 0])
    if (studsR) {
      band(r0, a.right + far, r1, b.right + far, tone, kind, null)
      band(a.right + far, a.right + to, b.right + far, b.right + to, YELLOW, KIND.tactile, [0, 0.3], 0.004)
      r0 = a.right + to; r1 = b.right + to
    }
    if (studsL) {
      band(a.left - far, l0, b.left - far, l1, tone, kind, null)
      band(a.left - to, a.left - far, b.left - to, b.left - far, YELLOW, KIND.tactile, [0.3, 0], 0.004)
      l0 = a.left - to; l1 = b.left - to
    }
    if (well) {
      band(r0, Math.max(r0, well.right), r1, Math.max(r1, well.right), tone, kind, null); band(Math.min(l0, well.left), l0, Math.min(l1, well.left), l1, tone, kind, null)
    } else if (l0 - r0 > 4) {
      // Cut in the middle, where the light of the lamps is.
      const c0 = (r0 + l0) / 2, c1 = (r1 + l1) / 2, h0 = (l0 - r0) * 0.27, h1 = (l1 - r1) * 0.27
      band(r0, c0 - h0, r1, c1 - h1, tone, kind, null); band(c0 - h0, c0 + h0, c1 - h1, c1 + h1, tone, kind, null); band(c0 + h0, l0, c1 + h1, l1, tone, kind, null)
    } else band(r0, l0, r1, l1, tone, kind, null)
    // The edge: a lip in the light, and the wall behind it in its shade.
    for (const [da, db, s] of [[a.right, b.right, -1], [a.left, b.left, 1]] as const) {
      const lip = p.low ? 0.18 : LIP_M, q = (d0: number, d1: number, z0: number, z1: number, t: RGB, k: Kind, v0: number, v1: number): void => {
        const c = [at3(a, d0, z0), at3(b, d1, z0), at3(b, d1, z1), at3(a, d0, z1)] as const, uv = [[a.s, v0], [b.s, v0], [b.s, v1], [a.s, v1]] as const
        if (s < 0) out.quad(c[0], c[1], c[2], c[3], t, k, uv); else out.quad(c[1], c[0], c[3], c[2], t, k, [uv[1], uv[0], uv[3], uv[2]])
      }
      q(da, db, -lip, 0, STONE, KIND.edge, 0.29, 0.12)
      if (p.low) { q(da - s * 0.02, db - s * 0.02, Math.min(a.foot - a.z, b.foot - b.z), -lip, WALL, KIND.side, 0.5, 0.2); continue }
      const ia = da - s * RECESS_M, ib = db - s * RECESS_M
      if (s < 0) out.quad(at3(a, ia, -lip), at3(b, ib, -lip), at3(b, db, -lip), at3(a, da, -lip), WALL, KIND.side, [[a.s, 1], [b.s, 1], [b.s, 0.6], [a.s, 0.6]])
      else out.quad(at3(a, da, -lip), at3(b, db, -lip), at3(b, ib, -lip), at3(a, ia, -lip), WALL, KIND.side, [[a.s, 0.6], [b.s, 0.6], [b.s, 1], [a.s, 1]])
      const c = [at3(a, ia, a.foot - a.z), at3(b, ib, b.foot - b.z), at3(b, ib, -lip), at3(a, ia, -lip)] as const, uv = [[a.s, a.z - a.foot], [b.s, b.z - b.foot], [b.s, 0.55], [a.s, 0.55]] as const
      if (s < 0) out.quad(c[0], c[1], c[2], c[3], WALL, KIND.side, uv); else out.quad(c[1], c[0], c[3], c[2], WALL, KIND.side, [uv[1], uv[0], uv[3], uv[2]])
    }
  }
  // Its two ends, down to the ground.
  for (const [q, s] of [[stripAt(p, 0), -1], [stripAt(p, lengthOf(p)), 1]] as const) {
    const c = [at3(q, q.left, q.foot - q.z), at3(q, q.right, q.foot - q.z), at3(q, q.right, 0), at3(q, q.left, 0)] as const, h = q.z - q.foot, uv = [[q.left, h], [q.right, h], [q.right, 0], [q.left, 0]] as const
    if (s < 0) out.quad(c[0], c[1], c[2], c[3], WALL, KIND.side, uv); else out.quad(c[1], c[0], c[3], c[2], WALL, KIND.side, [uv[1], uv[0], uv[3], uv[2]])
  }
}

/** A box between two cuts of the strip, or about one: offsets across, heights over the floor. */
export function bar(out: PlatformSoup, a: StripAt, b: StripAt, r0: number, l0: number, r1: number, l1: number, lo0: number, hi0: number, lo1: number, hi1: number, tone: RGB, cover: number, kind: Kind = KIND.steel, faces = 'tbrlse'): void {
  const A = (d: number, z: number): P3 => at3(a, d, z), B = (d: number, z: number): P3 => at3(b, d, z), u = [a.s, b.s] as const
  if (faces.includes('t')) out.quad(A(r0, hi0), B(r1, hi1), B(l1, hi1), A(l0, hi0), tone, kind, [[u[0], r0], [u[1], r1], [u[1], l1], [u[0], l0]], cover)
  if (faces.includes('b')) out.quad(A(l0, lo0), B(l1, lo1), B(r1, lo1), A(r0, lo0), tone, kind, [[u[0], l0], [u[1], l1], [u[1], r1], [u[0], r0]], cover)
  if (faces.includes('r')) out.quad(A(r0, lo0), B(r1, lo1), B(r1, hi1), A(r0, hi0), tone, kind, [[u[0], lo0], [u[1], lo1], [u[1], hi1], [u[0], hi0]], cover)
  if (faces.includes('l')) out.quad(B(l1, lo1), A(l0, lo0), A(l0, hi0), B(l1, hi1), tone, kind, [[u[1], lo1], [u[0], lo0], [u[0], hi0], [u[1], hi1]], cover)
  if (faces.includes('s')) out.quad(A(l0, lo0), A(r0, lo0), A(r0, hi0), A(l0, hi0), tone, kind, [[l0, lo0], [r0, lo0], [r0, hi0], [l0, hi0]], cover)
  if (faces.includes('e')) out.quad(B(r1, lo1), B(l1, lo1), B(l1, hi1), B(r1, hi1), tone, kind, [[r1, lo1], [l1, lo1], [l1, hi1], [r1, hi1]], cover)
}
/** The strip a little further on, as if it were straight there. */
const shifted = (q: StripAt, e: number): StripAt => ({ ...q, s: q.s + e, x: q.x + q.ux * e, y: q.y + q.uy * e })

/** The section of a roof: its corners from right to left, `d` across and `z` over the floor; which of them carry posts, and where rain runs. */
interface Section { d: number[]; z: number[]; posts: number[]; lamps: number[] }
const HEAD_M = 3.3
export function roofSection(p: PlatformStrip, q: StripAt): Section {
  const w = q.left - q.right, over = p.wired ? -0.05 : 0.3, both = q.onRight === q.onLeft, head = p.low ? 2.7 : HEAD_M
  const R = q.right - (q.onRight ? over : 0.25), L = q.left + (q.onLeft ? over : 0.25)
  if (!both) {
    // One side: it leans up to its track, on a row of posts at the back.
    const s = q.onRight ? 1 : -1, back = q.onRight ? L : R, front = q.onRight ? R : L, post = back - s * Math.min(0.75, w * 0.2), mid = (front + post) / 2, rise = Math.min(0.8, w * 0.12)
    const pts: Array<[number, number]> = [[front, head + rise], [post, head], [back, head + 0.12]]
    if (s < 0) pts.reverse()
    return { d: pts.map((c) => c[0]), z: pts.map((c) => c[1]), posts: [post], lamps: w > 5 ? [mid + s * w * 0.12, mid - s * w * 0.2] : [mid] }
  }
  const rise = Math.min(0.85, w * 0.085), c = (R + L) / 2
  if (w > 8.4) {
    const h = Math.min(3, w * 0.2)
    return { d: [R, c - h, c, c + h, L], z: [head + rise, head, head + 0.22, head, head + rise], posts: [c - h, c + h], lamps: [(R + c - h) / 2 - 0.1, c, (L + c + h) / 2 + 0.1] }
  }
  return { d: [R, c, L], z: [head + rise, head, head + rise], posts: [c], lamps: w > 4 ? [(R + c) / 2, (L + c) / 2] : [c + 0.55] }
}
const heightAt = (x: Section, d: number): number => {
  let i = 1
  while (i < x.d.length - 1 && x.d[i] < d) i++
  const t = (d - x.d[i - 1]) / (x.d[i] - x.d[i - 1] || 1)
  return x.z[i - 1] + (x.z[i] - x.z[i - 1]) * t
}

/** Where the posts of its roofs stand: along, and across. */
export function postRow(p: PlatformStrip): Array<{ s: number; d: number }> {
  return p.roofs.flatMap(([a, b]) => bays(a, b).flatMap((s) => roofSection(p, stripAt(p, s)).posts.filter((d) => clearOfWells(p, s, d)).map((d) => ({ s, d }))))
}
const clearOfWells = (p: PlatformStrip, s: number, d: number): boolean => ![...p.wells, ...(p.stairs ?? []), ...(p.lifts ?? [])].some((w) => s > w.from - 0.4 && s < w.to + 0.4 && d > w.right - 0.3 && d < w.left + 0.3)
/** Posts at the middle of bays, so that a lamp hangs between two. */
export function bays(a: number, b: number): number[] {
  const out: number[] = []
  for (let k = Math.ceil((a + 0.4) / BAY_M); k * BAY_M <= b - 0.4; k++) out.push(k * BAY_M)
  if (!out.length) out.push((a + b) / 2)
  return out
}

/** `fine`: what is too thin to be seen from across the district goes there. */
export function drawRoof(p: PlatformStrip, out: PlatformSoup, fine: PlatformSoup = out): void {
  const steel = steelOf(p), sheet = SHEETS[(p.family >>> 5) % SHEETS.length], pipe = (p.family >>> 9) % 3 === 0
  for (const [from, to] of p.roofs) {
    const posts = bays(from, to), S: number[] = [from]
    // Each bay: sheets, a clear one, sheets.
    for (let k = Math.floor(from / BAY_M); k * BAY_M < to; k++) for (const e of [0, 2.62, 3.38]) { const s = k * BAY_M + e; if (s > from + 0.05 && s < to - 0.05) S.push(s) }
    S.push(to)
    for (let i = 1; i < S.length; i++) {
      const a = stripAt(p, S[i - 1]), b = stripAt(p, S[i]), x = roofSection(p, a), y = roofSection(p, b)
      if (x.d.length !== y.d.length) continue
      const m = (((S[i - 1] + S[i]) / 2) % BAY_M + BAY_M) % BAY_M, light = m > 2.6 && m < 3.4
      for (let k = 1; k < x.d.length; k++) {
        // The clear sheet goes over the middle of a wing, not to its eaves.
        const cut = (f: number): [number, number, number, number] => [x.d[k - 1] + (x.d[k] - x.d[k - 1]) * f, x.z[k - 1] + (x.z[k] - x.z[k - 1]) * f, y.d[k - 1] + (y.d[k] - y.d[k - 1]) * f, y.z[k - 1] + (y.z[k] - y.z[k - 1]) * f]
        const parts: Array<[number, number, boolean]> = light && x.d[k] - x.d[k - 1] > 1.8 ? [[0, 0.24, false], [0.24, 0.78, true], [0.78, 1, false]] : [[0, 1, false]]
        for (const [f, g, clear] of parts) {
          const [d0, z0, e0, w0] = cut(f), [d1, z1, e1, w1] = cut(g), uv = [[a.s, d0], [b.s, e0], [b.s, e1], [a.s, d1]] as const
          out.quad(at3(a, d0, z0), at3(b, e0, w0), at3(b, e1, w1), at3(a, d1, z1), clear ? CLEAR : sheet, clear ? KIND.skylight : KIND.sheet, uv)
          out.quad(at3(a, d1, z1 - 0.07), at3(b, e1, w1 - 0.07), at3(b, e0, w0 - 0.07), at3(a, d0, z0 - 0.07), clear ? CLEAR : SOFFIT, clear ? KIND.skylight : KIND.soffit, [uv[3], uv[2], uv[1], uv[0]], 0.92)
        }
        // Purlins under the sheets, a metre and a bit apart.
        {
          const n = Math.max(1, Math.round((x.d[k] - x.d[k - 1]) / 1.15))
          for (let j = 0; j < n; j++) { const [d, z, e, w] = cut((j + 0.5) / n); bar(fine, a, b, d - 0.03, d + 0.03, e - 0.03, e + 0.03, z - 0.19, z - 0.07, w - 0.19, w - 0.07, steel, 0.8, KIND.steel, 'brl') }
        }
      }
      // Gutters: at the eaves, and in the valley over the posts.
      const last = x.d.length - 1
      for (const [k, s] of [[0, -1], [last, 1]] as const) {
        const d = x.d[k], e = y.d[k]
        bar(out, a, b, Math.min(d, d + s * 0.13), Math.max(d, d + s * 0.13), Math.min(e, e + s * 0.13), Math.max(e, e + s * 0.13), x.z[k] - 0.17, x.z[k] + 0.03, y.z[k] - 0.17, y.z[k] + 0.03, ZINC, 0.15, KIND.steel, 'tbrl')
      }
      for (let k = 1; k < last; k++) if (x.z[k] < x.z[k - 1] && x.z[k] < x.z[k + 1]) bar(out, a, b, x.d[k] - 0.16, x.d[k] + 0.16, y.d[k] - 0.16, y.d[k] + 0.16, x.z[k] - 0.2, x.z[k] - 0.05, y.z[k] - 0.2, y.z[k] - 0.05, GUTTER, 0.9, KIND.steel, 'brl')
    }
    // The two ends of the sheets.
    for (const s of [from, to]) {
      const q = stripAt(p, s), x = roofSection(p, q)
      for (let k = 1; k < x.d.length; k++) {
        const c = [at3(q, x.d[k], x.z[k] - 0.2), at3(q, x.d[k - 1], x.z[k - 1] - 0.2), at3(q, x.d[k - 1], x.z[k - 1] + 0.03), at3(q, x.d[k], x.z[k] + 0.03)] as const
        out.quad(c[0], c[1], c[2], c[3], ZINC, KIND.steel, undefined, 0.1); out.quad(c[1], c[0], c[3], c[2], ZINC, KIND.steel, undefined, 0.6)
      }
    }
    // Beams, and what carries them.
    for (const s of posts) {
      const q = stripAt(p, s), x = roofSection(p, q), c = shifted(q, -0.075), e = shifted(q, 0.075), web0 = shifted(q, -0.011), web1 = shifted(q, 0.011)
      const depth = (d: number): number => { const near = Math.min(...x.posts.map((v) => Math.abs(v - d))), reach = Math.max(1, x.d[x.d.length - 1] - x.posts[x.posts.length - 1], x.posts[0] - x.d[0]); return 0.34 - 0.18 * Math.min(1, near / reach) }
      const cuts = [...new Set([...x.d, ...x.posts])].sort((m, n) => m - n)
      for (let k = 1; k < cuts.length; k++) {
        const d0 = cuts[k - 1], d1 = cuts[k], t0 = heightAt(x, d0) - 0.19, t1 = heightAt(x, d1) - 0.19, b0 = t0 - depth(d0), b1 = t1 - depth(d1)
        const face = (m: StripAt, n: StripAt, hi0: number, hi1: number, lo0: number, lo1: number, cover: number): void => {
          out.quad(at3(m, d1, lo1), at3(m, d0, lo0), at3(m, d0, hi0), at3(m, d1, hi1), steel, KIND.steel, undefined, cover)
          out.quad(at3(n, d0, lo0), at3(n, d1, lo1), at3(n, d1, hi1), at3(n, d0, hi0), steel, KIND.steel, undefined, cover)
        }
        face(web0, web1, t0, t1, b0, b1, 0.8)
        face(c, e, b0 + 0.014, b1 + 0.014, b0, b1, 0.8)
        // The lower flange from below and from above, and the upper one from below.
        out.quad(at3(c, d1, b1), at3(e, d1, b1), at3(e, d0, b0), at3(c, d0, b0), steel, KIND.steel, undefined, 0.8)
        fine.quad(at3(c, d0, b0 + 0.014), at3(e, d0, b0 + 0.014), at3(e, d1, b1 + 0.014), at3(c, d1, b1 + 0.014), steel, KIND.steel, undefined, 0.8)
        fine.quad(at3(c, d1, t1), at3(e, d1, t1), at3(e, d0, t0), at3(c, d0, t0), steel, KIND.steel, undefined, 0.8)
      }
      for (const d of x.posts) {
        if (!clearOfWells(p, s, d)) continue
        const top = heightAt(x, d) - 0.19 - depth(d) + 0.02
        if (pipe) round(out, q, d, 0.115, -0.05, top, steel, 0.85)
        else {
          // A rolled column: two flanges and the web between.
          for (const k of [-1, 1]) bar(out, shifted(q, -0.1), shifted(q, 0.1), d + k * 0.1 - 0.009, d + k * 0.1 + 0.009, d + k * 0.1 - 0.009, d + k * 0.1 + 0.009, -0.05, top, -0.05, top, steel, 0.85, KIND.steel, 'rlse')
          bar(out, shifted(q, -0.007), shifted(q, 0.007), d - 0.095, d + 0.095, d - 0.095, d + 0.095, -0.05, top, -0.05, top, steel, 0.85, KIND.steel, 'se')
        }
        // The rain of the valley comes down behind it.
        round(fine, shifted(q, 0.2), d, 0.05, -0.05, heightAt(x, d) - 0.12, ZINC, 0.8, 8)
        // Gussets under the beam.
        for (const k of [-1, 1]) {
          const w = Math.min(0.42, Math.abs((k < 0 ? x.d[0] : x.d[x.d.length - 1]) - d) * 0.6), o = d + k * 0.1, f = d + k * (0.1 + w), zf = heightAt(x, f) - 0.19 - depth(f) + 0.012
          const g: P3[] = [at3(web1, o, top - 0.4), at3(web1, f, zf), at3(web1, o, top)], h: P3[] = [at3(web0, o, top - 0.4), at3(web0, f, zf), at3(web0, o, top)]
          if (k > 0) { fine.quad(g[0], g[1], g[1], g[2], steel, KIND.steel, undefined, 0.8); fine.quad(h[1], h[0], h[2], h[1], steel, KIND.steel, undefined, 0.8) } else { fine.quad(g[1], g[0], g[2], g[1], steel, KIND.steel, undefined, 0.8); fine.quad(h[0], h[1], h[1], h[2], steel, KIND.steel, undefined, 0.8) }
        }
      }
    }
    // Lamps: one to a bay and row, on two hangers.
    for (let k = Math.floor(from / BAY_M); k * BAY_M < to; k++) {
      const s0 = k * BAY_M + 0.55, s1 = (k + 1) * BAY_M - 0.55
      if (s0 < from || s1 > to) continue
      const a = stripAt(p, s0), b = stripAt(p, s1), x = roofSection(p, a), y = roofSection(p, b), n = Math.min(x.lamps.length, y.lamps.length)
      for (let j = 0; j < n; j++) {
        const d = x.lamps[j], e = y.lamps[j], z = Math.min(heightAt(x, d), heightAt(y, e)) - 0.52
        bar(out, a, b, d - 0.085, d + 0.085, e - 0.085, e + 0.085, z + 0.045, z + 0.1, z + 0.045, z + 0.1, TRAY, 0.7, KIND.steel, 'trlse')
        // The opal: flat below, turned up at its sides.
        bar(out, a, b, d - 0.045, d + 0.045, e - 0.045, e + 0.045, z, z + 0.05, z, z + 0.05, LAMP, 1, KIND.lamp, 'bse')
        for (const g of [-1, 1]) {
          const c = [at3(a, d + g * 0.045, z), at3(b, e + g * 0.045, z), at3(b, e + g * 0.075, z + 0.046), at3(a, d + g * 0.075, z + 0.046)] as const
          if (g < 0) out.quad(c[0], c[1], c[2], c[3], LAMP, KIND.lamp, undefined, 1); else out.quad(c[1], c[0], c[3], c[2], LAMP, KIND.lamp, undefined, 1)
        }
        for (const f of [0.22, 0.78]) {
          const h = stripAt(p, s0 + (s1 - s0) * f), dd = d + (e - d) * f, top = heightAt(roofSection(p, h), dd) - 0.08
          bar(fine, shifted(h, -0.008), shifted(h, 0.008), dd - 0.008, dd + 0.008, dd - 0.008, dd + 0.008, z + 0.1, top, z + 0.1, top, TRAY, 0.8, KIND.steel, 'rlse')
        }
      }
    }
  }
}

export function round(out: PlatformSoup, q: StripAt, d: number, r: number, lo: number, hi: number, tone: RGB, cover: number, sides = 16, kind: Kind = KIND.steel): void {
  const c = at3(q, d, 0)
  for (let k = 0; k < sides; k++) {
    const a = (k / sides) * Math.PI * 2, b = ((k + 1) / sides) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), na: P3 = [ca, sa, 0], nb: P3 = [cb, sb, 0]
    out.quad([c[0] + ca * r, c[1] + sa * r, c[2] + lo], [c[0] + cb * r, c[1] + sb * r, c[2] + lo], [c[0] + cb * r, c[1] + sb * r, c[2] + hi], [c[0] + ca * r, c[1] + sa * r, c[2] + hi], tone, kind, undefined, cover, [na, nb, nb, na])
  }
}

const RAIL: RGB = [0.42, 0.44, 0.45], POLE: RGB = [0.3, 0.32, 0.33]
/** The fence at an end, and along a side no train stops at; lamp posts where there is no roof. */
export function drawOpen(p: PlatformStrip, out: PlatformSoup, fine: PlatformSoup = out): void {
  const L = lengthOf(p)
  if (p.low) return
  const fence = (pts: ReadonlyArray<{ q: StripAt; d: number }>): void => {
    for (let i = 0; i < pts.length; i++) {
      const { q, d } = pts[i], cover = coverAt(p, q.s) * 0.7
      bar(fine, shifted(q, -0.025), shifted(q, 0.025), d - 0.025, d + 0.025, d - 0.025, d + 0.025, 0, 1.1, 0, 1.1, RAIL, cover, KIND.steel, 'trlse')
      const n = pts[i + 1]
      if (!n) continue
      for (const z of [0.18, 0.62, 1.06]) {
        if (Math.abs(n.q.s - q.s) > 0.1) bar(fine, q, n.q, d - 0.016, d + 0.016, n.d - 0.016, n.d + 0.016, z, z + 0.04, z, z + 0.04, RAIL, cover, KIND.steel, 'tbrl')
        else bar(fine, shifted(q, -0.016), shifted(q, 0.016), Math.min(d, n.d), Math.max(d, n.d), Math.min(d, n.d), Math.max(d, n.d), z, z + 0.04, z, z + 0.04, RAIL, cover, KIND.steel, 'tbse')
      }
    }
  }
  for (const s of [0.15, L - 0.15]) {
    const q = stripAt(p, s), a = q.right + 0.35, b = q.left - 0.35, n = Math.max(1, Math.round((b - a) / 1.6))
    if (b - a > 0.8) fence(Array.from({ length: n + 1 }, (_, i) => ({ q, d: a + ((b - a) * i) / n })))
  }
  // A back without a track. On a deck the deck has its own parapet.
  if (!p.raised) for (const side of [-1, 1] as const) {
    let run: Array<{ q: StripAt; d: number }> = []
    const N = Math.round(L / 2)
    for (let i = 0; i <= N; i++) {
      const q = stripAt(p, 0.15 + ((L - 0.3) * i) / N), on = side < 0 ? q.onRight : q.onLeft
      if (!on && (q.onLeft || q.onRight) && q.left - q.right > 1.6) run.push({ q, d: (side < 0 ? q.right : q.left) - side * 0.12 })
      else { if (run.length > 4) fence(run); run = [] }
    }
    if (run.length > 4) fence(run)
  }
  // Lamps on posts where there is only sky.
  for (let s = 9; s < L - 4; s += 18) {
    if (coverAt(p, s) > 0.05) continue
    const q = stripAt(p, s), one = q.onRight !== q.onLeft, d = one ? (q.onRight ? q.left - 0.5 : q.right + 0.5) : 0, arms = one ? [q.onRight ? -1 : 1] : [-1, 1]
    if (q.left - q.right < 1.8) continue
    round(out, q, d, 0.055, 0, 4.3, POLE, 0.12, 12)
    for (const k of arms) {
      bar(out, shifted(q, -0.03), shifted(q, 0.03), Math.min(d, d + k * 0.95), Math.max(d, d + k * 0.95), Math.min(d, d + k * 0.95), Math.max(d, d + k * 0.95), 4.22, 4.28, 4.22, 4.28, POLE, 0.1, KIND.steel, 'tbrlse')
      bar(out, shifted(q, -0.13), shifted(q, 0.13), d + k * 0.95 - 0.3, d + k * 0.95 + 0.3, d + k * 0.95 - 0.3, d + k * 0.95 + 0.3, 4.2, 4.29, 4.2, 4.29, POLE, 0, KIND.steel, 'trlse')
      bar(out, shifted(q, -0.1), shifted(q, 0.1), d + k * 0.95 - 0.26, d + k * 0.95 + 0.26, d + k * 0.95 - 0.26, d + k * 0.95 + 0.26, 4.19, 4.2, 4.19, 4.2, LAMP, 1, KIND.lamp, 'b')
    }
  }
}

const CONCRETE: RGB = [0.46, 0.45, 0.42]
/** Under a building over the tracks: its columns, a beam on each, and lamps that hang from it. */
export function drawHall(p: PlatformStrip, out: PlatformSoup): void {
  for (const { from, to, clearM } of p.halls ?? []) {
    if (clearM < 3) continue
    for (let s = Math.ceil((from + 1) / (BAY_M * 1.5)) * BAY_M * 1.5; s < to - 1; s += BAY_M * 1.5) {
      const q = stripAt(p, s), w = q.left - q.right, at = w > 8 ? [-w * 0.21, w * 0.21] : [0]
      for (const d of at) {
        round(out, q, d, 0.36, 0, clearM, CONCRETE, 0.9, 20, KIND.concrete)
        // A band for the eyes, and a foot that takes the trolleys.
        round(out, q, d, 0.366, 1.36, 1.5, YELLOW, 0.9, 20, KIND.plain); round(out, q, d, 0.385, 0, 0.16, WALL, 0.9, 20, KIND.concrete)
      }
      bar(out, shifted(q, -0.3), shifted(q, 0.3), q.right + 0.2, q.left - 0.2, q.right + 0.2, q.left - 0.2, clearM - 0.75, clearM, clearM - 0.75, clearM, CONCRETE, 0.9, KIND.concrete, 'brlse')
    }
    const rows = (q: StripAt): number[] => { const w = q.left - q.right; return w > 6 ? [-w * 0.33, w * 0.33] : [w * 0.25] }, z = Math.min(3.3, clearM - 0.5)
    for (let s = from + 1; s + 3 < to; s += 4) {
      const a = stripAt(p, s), b = stripAt(p, s + 2.4), x = rows(a), y = rows(b)
      if (x.length !== y.length) continue
      x.forEach((d, j) => {
        bar(out, a, b, d - 0.09, d + 0.09, y[j] - 0.09, y[j] + 0.09, z + 0.05, z + 0.11, z + 0.05, z + 0.11, TRAY, 0.9, KIND.steel, 'trlse')
        bar(out, a, b, d - 0.06, d + 0.06, y[j] - 0.06, y[j] + 0.06, z, z + 0.05, z, z + 0.05, LAMP, 1, KIND.lamp, 'brlse')
        for (const h of [shifted(a, 0.4), shifted(b, -0.4)]) bar(out, shifted(h, -0.008), shifted(h, 0.008), d - 0.008, d + 0.008, d - 0.008, d + 0.008, z + 0.11, clearM, z + 0.11, clearM, TRAY, 0.9, KIND.steel, 'rlse')
      })
    }
  }
}

/** A column on the ground between two tracks. */
export function drawPier(x: number, y: number, yaw: number, lo: number, hi: number, out: PlatformSoup): void {
  const q: StripAt = { s: 0, x, y, ux: Math.cos(yaw), uy: Math.sin(yaw), z: lo, foot: lo, right: 0, left: 0, onRight: false, onLeft: false }
  round(out, q, 0, 0.45, -0.4, hi - lo, CONCRETE, 0.8, 20, KIND.concrete)
  bar(out, shifted(q, -0.7), shifted(q, 0.7), -0.7, 0.7, -0.7, 0.7, -0.4, 0.5, -0.4, 0.5, CONCRETE, 0.6, KIND.concrete, 'trlse')
}
