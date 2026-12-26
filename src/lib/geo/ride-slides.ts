// ─── ride-slides ──────────────────────────────────────────────────────────────
// Water slides: how high each starts, how it falls, and the chute or the tube itself.
//
// The map gives the line, often its colour, whether it is a tube, and the footprint of the
// tower it starts from. The height comes from the tower's own tags when it has them; else from
// how long the slide is and what kind: a winding one falls a tenth of its length, a straight
// one a fifth. Water never runs up: a slide only goes down, except the waves of a race.
//
// PURE geometry: metres in a local plane.

import { bends, type P, type RidePlan } from './ride-line'
import { crossV, type V3 } from './ride-circuit'
import { RideSolid, roundSection, type Section, type Tone } from './ride-solid'
import type { RideTags } from './ride-tags'

export type SlideKind = NonNullable<RideTags['slide']>

export interface SlideLine {
  plan: RidePlan
  kind: SlideKind
  tone: Tone
  /** Per point: a closed tube there. */
  tube: boolean[]
  /** Fall from start to end, metres; `tagged` when somebody measured it. */
  fallM: number
}

/** What it is when only its shape says: a straight one is for speed. */
export function slideKind(tag: SlideKind | undefined, plan: RidePlan): SlideKind {
  const a = plan.pts[0], b = plan.pts[plan.pts.length - 1], straight = Math.hypot(b.x - a.x, b.y - a.y) > plan.lengthM * 0.97
  return tag === undefined || tag === 'body' ? (straight ? 'racer' : 'body') : tag
}

const FALL: Record<SlideKind, number> = { body: 0.105, raft: 0.085, racer: 0.17, speed: 0.225 }

export function slideFallM(kind: SlideKind, lengthM: number, layer = 0): number {
  return Math.max(1.5, Math.min(22, Math.max(FALL[kind] * lengthM, Math.min(lengthM * 0.2, layer * 2.6))))
}

/** Height over the end, 1 at the start and 0 where it lets go. `t` along it. */
export function slideShape(kind: SlideKind, t: number, lengthM: number): number {
  const out = Math.min(0.24, (kind === 'speed' || kind === 'racer' ? 13 : 5) / lengthM), into = Math.min(0.1, 1.6 / lengthM)
  if (t <= into) return 1
  if (t >= 1 - out) return 0
  const u = (t - into) / (1 - out - into)
  // Rounded at both ends, and steepest where that kind is.
  const ease = (v: number): number => v * v * (3 - 2 * v)
  if (kind === 'speed') return 1 - ease(Math.pow(u, 0.8))
  const line = 1 - u, soft = 1 - ease(u)
  if (kind === 'racer') return Math.max(0, line * 0.55 + soft * 0.45 + 0.045 * Math.sin(u * Math.PI * 6) * Math.sin(u * Math.PI))
  return line * 0.72 + soft * 0.28
}

export interface SlideTrack { pos: V3[]; tan: V3[]; up: V3[] }

export function slideTrack(s: SlideLine, startZ: number, endZ: number): SlideTrack {
  const { pts, s: at, lengthM } = s.plan, k = bends(s.plan, 4), n = pts.length
  const pos = pts.map((p, i): V3 => [p.x, p.y, endZ + (startZ - endZ) * slideShape(s.kind, at[i] / lengthM, lengthM)])
  const tan = pos.map((_, i): V3 => { const a = pos[Math.max(0, i - 1)], b = pos[Math.min(n - 1, i + 1)], d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1; return [d[0] / l, d[1] / l, d[2] / l] })
  let lean = k.map((v) => Math.max(-0.5, Math.min(0.5, v * (s.kind === 'raft' ? 2.4 : 3.2))))
  for (let pass = 0; pass < 4; pass++) lean = lean.map((v, i) => (lean[Math.max(0, i - 1)] + v * 2 + lean[Math.min(n - 1, i + 1)]) / 4)
  const up = pos.map((_, i): V3 => {
    const t = tan[i], f = Math.hypot(t[0], t[1]) || 1, a: V3 = [-t[1] / f, t[0] / f, 0], c = Math.cos(lean[i]), q = Math.sin(lean[i])
    const u: V3 = [a[0] * q, a[1] * q, c], d = u[0] * t[0] + u[1] * t[1] + u[2] * t[2], v: V3 = [u[0] - t[0] * d, u[1] - t[1] * d, u[2] - t[2] * d], l = Math.hypot(...v) || 1
    return [v[0] / l, v[1] / l, v[2] / l]
  })
  return { pos, tan, up }
}

/** Inner radius, and how far round the wall of a chute comes up, radians from its bottom. */
export const SLIDE_SIZE: Record<SlideKind, { r: number; wall: number }> = { body: { r: 0.48, wall: 1.75 }, raft: { r: 1.45, wall: 1.15 }, racer: { r: 0.42, wall: 1.25 }, speed: { r: 0.42, wall: 1.75 } }

/** Half a pipe with walls of its own thickness; the inside paler, where it is wet. */
function chute(r: number, wall: number, n: number): { out: Section; in_: Section; lips: Section[] } {
  const R = r + 0.055, arc = (q: number, flip: boolean): Section => {
    const s = Array.from({ length: n + 1 }, (_, i) => { const a = -Math.PI / 2 - wall + (2 * wall * i) / n, c = Math.cos(a), v = Math.sin(a); return [c * q, r + v * q, flip ? -c : c, flip ? -v : v] as const })
    return flip ? s.reverse() : s
  }
  const lip = (side: 1 | -1): Section => {
    const a = -Math.PI / 2 + wall * side, c = Math.cos(a), v = Math.sin(a), nx = -v * side, ny = c * side, i = [c * r, r + v * r, nx, ny] as const, o = [c * (R + 0.05), r + v * (R + 0.05), nx, ny] as const
    return side > 0 ? [o, i] : [i, o]
  }
  return { out: arc(R, false), in_: arc(r, true), lips: [lip(1), lip(-1)] }
}

export function buildSlide(s: SlideLine, t: SlideTrack, solid: RideSolid, near: (x: number, y: number) => RideSolid): void {
  const { r, wall } = SLIDE_SIZE[s.kind], wet: Tone = [s.tone[0] * 0.55 + 0.12, s.tone[1] * 0.55 + 0.2, s.tone[2] * 0.55 + 0.22], n = t.pos.length
  let a = 0
  while (a < n - 1) {
    let b = a
    while (b < n - 1 && s.tube[b + 1] === s.tube[a]) b++
    const end = Math.min(n - 1, b + 1), idx: number[] = []
    // Points as close as the bends ask.
    let last = -1
    for (let i = a; i <= end; i++) { const T = t.tan[i], L = last < 0 ? T : t.tan[last]; if (last < 0 || i === end || i - last >= 5 || T[0] * L[0] + T[1] * L[1] + T[2] * L[2] < 0.988) { idx.push(i); last = i } }
    const p = idx.map((i) => t.pos[i]), T = idx.map((i) => t.tan[i]), u = idx.map((i) => t.up[i])
    if (s.tube[a]) {
      const R = Math.max(0.56, r * 1.12), ring = roundSection(R, 14, 0, r)
      solid.sweep(p, T, u, ring, s.tone)
      solid.sweep(p, T, u, [...roundSection(R - 0.05, 14, 0, r)].reverse().map(([x, y, nx, ny]) => [x, y, -nx, -ny] as const), [s.tone[0] * 0.35, s.tone[1] * 0.35, s.tone[2] * 0.35])
      // The flanges its lengths are bolted by.
      for (let i = a + 2; i < end; i += 3) { const q = t.pos[i], d = t.tan[i], h = 0.05; near(q[0], q[1]).sweep([[q[0] - d[0] * h, q[1] - d[1] * h, q[2] - d[2] * h], [q[0] + d[0] * h, q[1] + d[1] * h, q[2] + d[2] * h]], [d, d], [t.up[i], t.up[i]], roundSection(R + 0.06, 14, 0, r), [s.tone[0] * 0.75, s.tone[1] * 0.75, s.tone[2] * 0.75]) }
    } else {
      const c = chute(r, wall, s.kind === 'raft' ? 12 : 10)
      solid.sweep(p, T, u, c.out, s.tone); solid.sweep(p, T, u, c.in_, wet)
      for (const l of c.lips) solid.sweep(p, T, u, l, s.tone)
      for (let i = a + 2; i < end; i += 3) { const q = t.pos[i], d = t.tan[i], h = 0.045; near(q[0], q[1]).sweep([[q[0] - d[0] * h, q[1] - d[1] * h, q[2] - d[2] * h], [q[0] + d[0] * h, q[1] + d[1] * h, q[2] + d[2] * h]], [d, d], [t.up[i], t.up[i]], c.out.map(([x, y, nx, ny]) => [x + nx * 0.06, y + ny * 0.06, nx, ny] as const), [s.tone[0] * 0.75, s.tone[1] * 0.75, s.tone[2] * 0.75]) }
    }
    a = end
  }
}

/** Columns with an arm under the chute, and none where something is in the way. */
export function slideSupports(t: SlideTrack, tone: Tone, solid: RideSolid, groundAt: (x: number, y: number) => number, free: (x: number, y: number, z0: number, z1: number, i: number) => boolean, wide: boolean): void {
  let run = 3
  for (let i = 2; i < t.pos.length - 2; i++) {
    run += Math.hypot(t.pos[i][0] - t.pos[i - 1][0], t.pos[i][1] - t.pos[i - 1][1])
    if (run < (wide ? 5.5 : 6.5)) continue
    const p = t.pos[i], r = crossV(t.tan[i], t.up[i]), f = Math.hypot(r[0], r[1]) || 1, g = groundAt(p[0], p[1]), h = p[2] - g
    if (h < 0.7) continue
    for (const q of wide ? [0] : [0.95, -0.95, 0]) {
      const x = p[0] + (r[0] / f) * q, y = p[1] + (r[1] / f) * q
      if (!free(x, y, g, p[2] - 0.6, i)) continue
      const z = p[2] + (q ? 0.35 : -0.12), rad = 0.085 + h * 0.006
      solid.column([x, y, g - 0.3], [x, y, z], rad, rad, 8, tone)
      solid.block([x, y, g], 1, 0, -rad - 0.22, -rad - 0.22, -0.4, rad + 0.22, rad + 0.22, 0.1, [0.42, 0.41, 0.385])
      if (q) { solid.beam([x, y, p[2] - 0.5], [p[0], p[1], p[2] - 0.1], 0.1, 0.16, tone); solid.beam([x, y, p[2] - 1.2], [p[0], p[1], p[2] - 0.14], 0.07, 0.09, tone) }
      run = 0
      break
    }
  }
}

/** Which way a slide leaves its tower. */
export const leaves = (p: ReadonlyArray<P>): P => { const a = p[0], b = p[Math.min(3, p.length - 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: (b.x - a.x) / l, y: (b.y - a.y) / l } }
