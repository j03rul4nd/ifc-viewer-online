// ─── bridge-sweep ─────────────────────────────────────────────────────────────
// The few solids every bridge is made of: a section carried along a line, a
// straight member between two points in space, a shaft. All closed, all with
// their faces outwards, into the same sink as the rest of the concrete.
//
// Heights are metres in the scene's own z (scene z over `mToN`).

import type { P2 } from './earthworks'
import { FROM_BELOW, type RGB, type StructureSink } from './road-structures'

export interface P3 extends P2 { z: number }

/** A place on the line a section is carried along, and what is across it. */
export interface TrackPoint extends P2 { nx: number; ny: number; z: number }

const UP: RGB = [0, 0, 1]
/** What a face keeps that sees the ground instead of the sky (see `StructureSink.down`). */
const UNDER = 0.78

/** How a face with this upward part of its normal is lit, and how much it keeps. */
const shadeOf = (up: number): { lit: boolean; k: number } =>
  up < -0.3 ? { lit: true, k: UNDER + 0.16 * (1 + up) } : { lit: up > 0.8, k: up < 0 ? 0.94 + 0.3 * up : 1 }

export function face(sink: StructureSink, p: readonly [P3, P3, P3, P3], n: readonly [number, number, number], c: RGB, k = 1, panels = 0): void {
  const m = sink.frame.mToN, { lit, k: s } = shadeOf(n[2]), v = s * k
  sink.quad(p, [p[0].z * m, p[1].z * m, p[2].z * m, p[3].z * m], [n[0], n[1], n[2]], c, [v, v, v, v], lit ? (n[2] < 0 ? FROM_BELOW : UP) : [n[0], n[1], n[2]], panels)
}

/**
 * A closed section, (metres to the left, metres over the line), carried along
 * the stops. `bare` leaves out the edges nobody can see, by index.
 */
export function sweep(
  sink: StructureSink, stops: ReadonlyArray<TrackPoint>, section: (i: number) => ReadonlyArray<readonly [number, number]>,
  c: RGB, o: { bare?: ReadonlyArray<number>; caps?: boolean; panels?: boolean } = {},
): void {
  const at = (p: TrackPoint, [v, h]: readonly [number, number]): P3 => ({ x: p.x + p.nx * v, y: p.y + p.ny * v, z: p.z + h })
  let last = section(0)
  let area = 0
  last.forEach(([v, h], i) => { const [w, g] = last[(i + 1) % last.length]; area += v * g - w * h })
  const turn = area > 0 ? 1 : -1
  const cap = (p: TrackPoint, sec: ReadonlyArray<readonly [number, number]>, k: 1 | -1): void => {
    // Forwards is the left turned a quarter to the right.
    const n = [p.ny * k, -p.nx * k, 0] as const, q = sec.map((e) => at(p, e))
    for (let i = 1; i + 1 < q.length; i++) face(sink, [q[0], q[i], q[i + 1], q[i + 1]], n, c, 0.92)
  }
  if (o.caps) cap(stops[0], last, -1)
  for (let i = 1; i < stops.length; i++) {
    const p = stops[i - 1], q = stops[i], next = section(i), l = Math.hypot(q.x - p.x, q.y - p.y)
    for (let e = 0; e < last.length; e++) {
      if (o.bare?.includes(e)) continue
      const f = (e + 1) % last.length, dv = last[f][0] - last[e][0], dh = last[f][1] - last[e][1], w = Math.hypot(dv, dh)
      if (w < 1e-4) continue
      const nv = (dh / w) * turn, nh = (-dv / w) * turn
      face(sink, [at(p, last[e]), at(q, next[e]), at(q, next[f]), at(p, last[f])], [p.nx * nv, p.ny * nv, nh], c, 1,
        o.panels && Math.abs(nh) < 0.6 ? Math.max(1, Math.round(l / 2.4)) : 0)
    }
    last = next
  }
  if (o.caps) cap(stops[stops.length - 1], last, 1)
}

/** A straight member from one point to another: `w` wide, `h` high. Its ends are inside what it meets. */
export function strut(sink: StructureSink, a: P3, b: P3, w: number, h: number, c: RGB): void {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz), flat = Math.hypot(dx, dy)
  if (l < 0.05) return
  const s = flat > l * 0.02 ? { x: -dy / flat, y: dx / flat } : { x: 1, y: 0 }
  // Across the member and square to its side: up, for a level one.
  const u = [(s.y * dz) / l, (-s.x * dz) / l, (s.x * dy - s.y * dx) / l].map((v) => -v), k = u[2] < 0 ? -1 : 1
  const v = [u[0] * k, u[1] * k, u[2] * k] as const
  const at = (p: P3, i: number, j: number): P3 => ({ x: p.x + (s.x * w * i + v[0] * h * j) / 2, y: p.y + (s.y * w * i + v[1] * h * j) / 2, z: p.z + (v[2] * h * j) / 2 })
  for (const i of [1, -1]) face(sink, [at(a, i, -1), at(b, i, -1), at(b, i, 1), at(a, i, 1)], [s.x * i, s.y * i, 0], c)
  for (const j of [1, -1]) face(sink, [at(a, -1, j), at(b, -1, j), at(b, 1, j), at(a, 1, j)], [v[0] * j, v[1] * j, v[2] * j], c)
}

/** An upright on a plan of any convex shape, as (across, along) metres; its head may be another size. */
export function shaft(
  sink: StructureSink, at: P2, across: P2, plan: ReadonlyArray<readonly [number, number]>, z0: number, z1: number, c: RGB,
  o: { head?: ReadonlyArray<readonly [number, number]>; top?: boolean; under?: boolean; foot?: number } = {},
): void {
  if (z1 - z0 < 0.02) return
  const along = { x: across.y, y: -across.x }, head = o.head ?? plan
  const put = ([u, v]: readonly [number, number], z: number): P3 => ({ x: at.x + across.x * u + along.x * v, y: at.y + across.y * u + along.y * v, z })
  const m = sink.frame.mToN, foot = o.foot ?? 0.88
  let area = 0
  plan.forEach(([u, v], i) => { const [w, x] = plan[(i + 1) % plan.length]; area += u * x - w * v })
  const turn = area > 0 ? 1 : -1
  plan.forEach((a, i) => {
    const j = (i + 1) % plan.length, b = plan[j], du = b[0] - a[0], dv = b[1] - a[1], l = Math.hypot(du, dv)
    if (l < 1e-4) return
    const nu = (dv / l) * turn, nv = (-du / l) * turn, n: RGB = [across.x * nu + along.x * nv, across.y * nu + along.y * nv, 0]
    const q = [put(a, z0), put(b, z0), put(head[j], z1), put(head[i], z1)] as const
    sink.quad([q[0], q[1], q[2], q[3]], [z0 * m, z0 * m, z1 * m, z1 * m], n, c, [foot, foot, 1, 1])
  })
  for (const [on, ring, z, up] of [[o.top, head, z1, 1], [o.under, plan, z0, -1]] as const) if (on) {
    for (let i = 1; i + 1 < ring.length; i++) { const p = put(ring[i + 1], z); face(sink, [put(ring[0], z), put(ring[i], z), p, p], [0, 0, up], c) }
  }
}

/** A rectangle with its corners taken off. */
export const chamfered = (w: number, t: number, k = Math.min(w, t) * 0.18): Array<[number, number]> => {
  const u = w / 2, v = t / 2
  return [[u - k, -v], [u, -v + k], [u, v - k], [u - k, v], [k - u, v], [-u, v - k], [-u, k - v], [k - u, -v]]
}

/** A wall pointed at both ends, against the stream. */
export const pointed = (w: number, t: number): Array<[number, number]> => {
  const u = w / 2, v = t / 2, p = Math.min(t * 0.75, w / 3)
  return [[p - u, -v], [u - p, -v], [u, 0], [u - p, v], [p - u, v], [-u, 0]]
}
