// ─── station-roof ─────────────────────────────────────────────────────────────
// WHAT STANDS ON THE FLAT ROOF OF A STATION: rooflights, banks of machines, a duct.
//
// The roof of a concourse is seen from every tower round it, and was a blank
// sheet. That there is plant on it is sure, what and where is a GUESS; there is
// none on a listed building, nor on a small one.
//
// PURE but for the soup it writes to.

import type { LatLonPoint, OsmFeature } from '../osm-features'
import type { P3, RGB } from '../street-solids'
import { KIND, type PlatformSoup } from './platform-material'
import { bar, round } from './platform-body'
import { chance, type StripAt } from './platform-strip'

type V = { x: number; y: number }
const MIN_M2 = 900, INSET_M = 5, CELL_X = 15, CELL_Y = 11, MOST = 60
const UNIT: RGB = [0.44, 0.45, 0.445], DARK: RGB = [0.05, 0.053, 0.057], DUCT: RGB = [0.40, 0.415, 0.42], KERB: RGB = [0.33, 0.325, 0.31], PANE: RGB = [0.13, 0.17, 0.185], CASE: RGB = [0.36, 0.37, 0.36]

const inRing = (p: V, r: ReadonlyArray<V>): boolean => {
  let hit = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i].y > p.y) !== (r[j].y > p.y) && p.x < ((r[j].x - r[i].x) * (p.y - r[i].y)) / (r[j].y - r[i].y) + r[i].x) hit = !hit
  return hit
}

export interface RoofCell { x: number; y: number; yaw: number; what: 'light' | 'units' | 'cooler' | 'house' }

/** What goes where on a roof: rows across its length, in the order such a roof is laid out in. */
export function roofCells(ring: ReadonlyArray<V>, holes: ReadonlyArray<ReadonlyArray<V>>, seed: number): RoofCell[] {
  let yaw = 0, long = 0, area = 0
  ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], l = Math.hypot(b.x - a.x, b.y - a.y); area += a.x * b.y - b.x * a.y; if (l > long) { long = l; yaw = Math.atan2(b.y - a.y, b.x - a.x) } })
  if (Math.abs(area) / 2 < MIN_M2) return []
  const c = Math.cos(yaw), s = Math.sin(yaw), U = ring.map((p) => p.x * c + p.y * s), W = ring.map((p) => p.y * c - p.x * s), at = (u: number, w: number): V => ({ x: u * c - w * s, y: u * s + w * c })
  const u0 = Math.min(...U), u1 = Math.max(...U), w0 = Math.min(...W), w1 = Math.max(...W), out: RoofCell[] = []
  const nx = Math.floor((u1 - u0 - 2 * INSET_M) / CELL_X), ny = Math.floor((w1 - w0 - 2 * INSET_M) / CELL_Y)
  const room = (u: number, w: number): boolean => {
    // Its corners and the middles of its sides, a walk's width out.
    for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) { const p = at(u + i * (CELL_X / 2 + 1.2), w + j * (CELL_Y / 2)); if (!inRing(p, ring) || holes.some((h) => inRing(p, h))) return false }
    return true
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx && out.length < MOST; i++) {
    const u = (u0 + u1) / 2 + (i - (nx - 1) / 2) * CELL_X, w = (w0 + w1) / 2 + (j - (ny - 1) / 2) * CELL_Y, r = chance(seed, j * 97 + i)
    if (!room(u, w)) continue
    // Rows of light over the halls, machines between them, and here and there bare roof.
    const what = j % 3 === 1 ? 'light' : r < 0.42 ? 'units' : r < 0.55 ? 'cooler' : r < 0.62 ? 'house' : null
    if (what) out.push({ ...at(u, w), yaw, what })
  }
  return out
}

/** `z` is the top of the walls: everything goes on down through the parapet to the deck behind it. */
export function drawRoofCell(c: RoofCell, z: number, out: PlatformSoup, fine: PlatformSoup): void {
  const ux = Math.cos(c.yaw), uy = Math.sin(c.yaw), at = (s: number): StripAt => ({ s, x: c.x + ux * s, y: c.y + uy * s, ux, uy, z, foot: z, right: 0, left: 0, onRight: false, onLeft: false }), LOW = -1.2
  const box = (to: PlatformSoup, s0: number, s1: number, d0: number, d1: number, z0: number, z1: number, tone: RGB, kind: number = KIND.steel, faces = 'trlse'): void => bar(to, at(s0), at(s1), d0, d1, d0, d1, z0, z1, z0, z1, tone, 0, kind as never, faces)
  const P = (s: number, d: number, h: number): P3 => [c.x + ux * s - uy * d, c.y + uy * s + ux * d, z + h]
  if (c.what === 'light') {
    const L = CELL_X / 2 - 0.6, W = 1.7
    box(out, -L, L, -W, W, LOW, 0.12, KERB, KIND.concrete)
    // Two slopes of glass and their gables.
    out.quad(P(-L, -W, 0.12), P(L, -W, 0.12), P(L, 0, 0.95), P(-L, 0, 0.95), PANE, KIND.glass, [[0, 0], [L * 2, 0], [L * 2, 2], [0, 2]])
    out.quad(P(L, W, 0.12), P(-L, W, 0.12), P(-L, 0, 0.95), P(L, 0, 0.95), PANE, KIND.glass, [[0, 0], [L * 2, 0], [L * 2, 2], [0, 2]])
    out.quad(P(-L, W, 0.12), P(-L, -W, 0.12), P(-L, 0, 0.95), P(-L, 0, 0.95), KERB, KIND.steel); out.quad(P(L, -W, 0.12), P(L, W, 0.12), P(L, 0, 0.95), P(L, 0, 0.95), KERB, KIND.steel)
    for (let s = -L; s <= L + 0.01; s += (L * 2) / 9) for (const k of [-1, 1]) {
      const a = P(s - 0.035, k * W, 0.15), b = P(s + 0.035, k * W, 0.15), e = P(s + 0.035, 0, 0.98), f = P(s - 0.035, 0, 0.98)
      if (k < 0) fine.quad(a, b, e, f, CASE, KIND.steel); else fine.quad(b, a, f, e, CASE, KIND.steel)
    }
    return
  }
  if (c.what === 'units') {
    // Five outdoor units side by side on their frame, two fans in the top of each.
    box(out, -6.2, 6.2, -0.9, 0.9, -0.95, -0.8, KERB, KIND.steel)
    for (let i = 0; i < 5; i++) {
      const m = -4.9 + i * 2.45
      box(out, m - 1.08, m + 1.08, -0.45, 0.45, -0.8, 0.95, UNIT)
      box(fine, m - 1.0, m + 1.0, -0.456, 0.456, -0.62, 0.42, DARK, KIND.side, 'rl')
      for (const k of [-0.52, 0.52]) { disc(fine, at(m + k), 0.36, 0.956, DARK); round(fine, at(m + k), 0, 0.4, 0.95, 1.06, CASE, 0, 14) }
    }
    box(out, -6.6, 6.6, 1.5, 2.1, -0.75, -0.2, DUCT, KIND.steel, 'tbrlse')
    return
  }
  if (c.what === 'cooler') {
    // A cooling tower: louvres all round, one wide fan.
    for (const m of [-2.4, 2.4]) {
      box(out, m - 1.9, m + 1.9, -1.9, 1.9, LOW, 2.2, CASE)
      for (let k = 0; k < 6; k++) box(fine, m - 1.93, m + 1.93, -1.93, 1.93, -0.7 + k * 0.3, -0.58 + k * 0.3, DARK, KIND.plain, 'trlse')
      round(out, at(m), 0, 1.35, 2.2, 2.75, UNIT, 0, 22); disc(fine, at(m), 1.35, 2.6, DARK)
    }
    return
  }
  // The head of a stair or a lift, with its door.
  box(out, -3, 3, -2.2, 2.2, LOW, 2.1, KERB, KIND.concrete); box(out, -3.15, 3.15, -2.35, 2.35, 2.1, 2.24, CASE, KIND.steel, 'tbrlse')
  box(fine, 0.6, 1.6, -2.26, -2.2, -0.9, 1.2, UNIT, KIND.steel, 'tr'); box(fine, -2.2, -0.8, -2.26, -2.2, 0.2, 1.3, DARK, KIND.side, 'tr')
}
function disc(out: PlatformSoup, q: StripAt, r: number, h: number, tone: RGB): void {
  const n = 14, p = (k: number): P3 => [q.x + Math.cos((k / n) * 2 * Math.PI) * r, q.y + Math.sin((k / n) * 2 * Math.PI) * r, q.z + h]
  for (let k = 0; k < n; k += 2) out.quad([q.x, q.y, q.z + h], p(k), p(k + 1), p(k + 2), tone, KIND.plain)
}

/** The roofs that get them: a concourse over tracks, a hall; flat, and not a monument. */
export function stationRoofs(features: ReadonlyArray<OsmFeature>, toLocal: (p: LatLonPoint) => V, seedOf: (id: string) => number): Array<{ f: OsmFeature; ring: V[]; cells: RoofCell[] }> {
  return features.flatMap((f) => {
    if (f.kind !== 'building' || !f.ring || !(f.style.stationHall || f.style.overTracks) || f.style.listed || f.style.openCanopy || f.style.monument || f.style.stone || f.style.mall || (f.style.roofShape ?? 'flat') !== 'flat' || /~9\d$/.test(f.id)) return []
    const ring = f.ring.map(toLocal), cells = roofCells(ring, (f.holes ?? []).map((h) => h.map(toLocal)), seedOf(f.id))
    return cells.length ? [{ f, ring, cells }] : []
  })
}
