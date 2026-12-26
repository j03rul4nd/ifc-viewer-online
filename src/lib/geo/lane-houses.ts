// ─── lane-houses ──────────────────────────────────────────────────────────────
// THE LANE NEIGHBOURHOOD of a Chinese port, 1870 to 1940: brick rows of two storeys and
// a loft, back to back with a lane three metres wide between them, each house behind a
// stone gate. From the air it is a field of red-brown ridges with small dormers; from
// the lane, brick with stone lines and one black door after another.
//
// The outline is the map's. Storeys, gates and dormers are the type's: an ESTIMATE.
//
// PURE: metres round the building's centre in, triangles out.

import { Soup, type P2, type RGB } from './building-soup'
import { at, ridgeBar, type Rect } from './chinese-roof'
import type { FacadeTypology } from './building-mesh'

export interface LaneForm {
  /** The side its gates are on, unit vector east and north. None: a house of the old town, by itself. */
  front?: P2
  /** One lane, one brick: which of `LANE_TYPOLOGY`. */
  tone: number
}

/** Eaves over the lane, and how high the roof stands on half its depth. */
export const LANE_EAVE_M = 6.9
export const LANE_PITCH = 0.62

const lane = (wall: RGB, roof: RGB[]): FacadeTypology => ({
  palette: [wall], roofTones: roof, shutterTone: [0.16, 0.10, 0.075],
  groundFloorM: 3.5, storeyM: 3.3, bayM: 2.05, windowWidthM: 1.05, balconyProbability: 0, rhythms: [1],
})
const TILES: RGB[] = [[0.40, 0.235, 0.185], [0.36, 0.215, 0.175], [0.43, 0.26, 0.20]]
const GREY: RGB[] = [[0.27, 0.27, 0.275], [0.31, 0.305, 0.30], [0.24, 0.245, 0.255], [0.35, 0.33, 0.315]]
export const LANE_TYPOLOGY: readonly FacadeTypology[] = [
  lane([0.56, 0.32, 0.25], TILES), lane([0.50, 0.49, 0.475], GREY), lane([0.60, 0.40, 0.31], TILES), lane([0.70, 0.64, 0.53], TILES),
  // The old town: whitewash, grey brick, red brick.
  lane([0.80, 0.78, 0.73], GREY), lane([0.52, 0.51, 0.495], GREY), lane([0.58, 0.37, 0.29], [...GREY, TILES[1]]),
]
/** How many of them are the brick of a lane. */
export const LANE_BRICKS = 4

const STONE: RGB = [0.42, 0.40, 0.365]
const DOOR: RGB = [0.028, 0.024, 0.022]
const GLASS: RGB = [0.055, 0.066, 0.075]
const k3 = (t: RGB, k: number): RGB => [t[0] * k, t[1] * k, t[2] * k]
/** A house is one or two of these wide, metres. */
const HOUSE_M = 4.1

export interface LaneShape { rect: Rect; eaveM: number; riseM: number; wall: RGB; roof: RGB; seed: number; blocked(a: P2, b: P2): boolean }

export function laneHouses(m: LaneShape, f: LaneForm): Soup {
  if (!f.front) return ridgeOnly(m)
  const s = new Soup(), r = m.rect, houses = Math.max(1, Math.round((r.a * 2) / HOUSE_M)), w = (r.a * 2) / houses
  // Which long side: +1 is the left of `u`.
  const side = -r.u.y * f.front.x + r.u.x * f.front.y > 0 ? 1 : -1, t = { x: -r.u.x * side, y: -r.u.y * side }, n = { x: -r.u.y * side, y: r.u.x * side }
  const P = (x: number, d: number): P2 => { const p = at(r, x, side * r.b); return { x: p.x + n.x * d, y: p.y + n.y * d } }
  const z = (off: number): number => m.eaveM + m.riseM * (1 - Math.abs(off) / r.b)

  // ── Stone lines, and a kerb of brick under the eaves ─────────────────────────
  for (const d of [-1, 1]) {
    const c = at(r, 0, d * (r.b + 0.02))
    s.box(c, r.u, r.a, 0.07, 3.42, 3.66, STONE); s.box(c, r.u, r.a, 0.14, m.eaveM - 0.34, m.eaveM - 0.04, k3(m.wall, 0.8))
  }
  // ── The gates ────────────────────────────────────────────────────────────────
  if (!m.blocked(P(-r.a, 0), P(r.a, 0))) for (let i = 0; i < houses; i++) {
    const x = -r.a + w * (i + 0.5), half = 0.62, h = 2.55
    s.box(P(x, 0.06), r.u, half + 0.62, 0.11, -0.3, 4.05, k3(m.wall, 0.94), STONE)
    for (const k of [-1, 1]) s.box(P(x + k * (half + 0.16), 0.13), r.u, 0.17, 0.14, -0.3, h, STONE)
    s.box(P(x, 0.13), r.u, half + 0.33, 0.14, h, h + 0.34, STONE)
    s.wall({ x: P(x, 0.2).x - t.x * half, y: P(x, 0.2).y - t.y * half }, { x: P(x, 0.2).x + t.x * half, y: P(x, 0.2).y + t.y * half }, 0.06, h, DOOR)
    // A small gable of stone over the lintel, round or pointed.
    const pts = (m.seed % 2 ? [[-1, 0], [-0.8, 0.5], [-0.35, 0.85], [0.35, 0.85], [0.8, 0.5], [1, 0]] : [[-1, 0], [0, 1], [1, 0]]).map(([a, b]) => ({ a: a * (half + 0.4), b: b * 0.62 }))
    const c = P(x, 0.25), q = (a: number, b: number): [number, number, number] => [c.x + t.x * a, c.y + t.y * a, h + 0.34 + b]
    for (let j = 1; j + 1 < pts.length; j++) s.tri(q(pts[0].a, 0), q(pts[j + 1].a, pts[j + 1].b), q(pts[j].a, pts[j].b), [n.x, n.y, 0], STONE)
    s.box(P(x, 0.2), r.u, half + 0.44, 0.17, h + 0.24, h + 0.36, k3(STONE, 1.12))
  }
  // ── Fire walls that stand over the roof, every few houses and at both ends ─────
  const every = Math.max(1, Math.round(houses / Math.max(1, Math.round(houses / 5))))
  for (let i = 0; i <= houses; i++) {
    if (i % every && i !== houses) continue
    const x = Math.max(-r.a + 0.16, Math.min(r.a - 0.16, -r.a + w * i)), h = 0.46
    const line = [-r.b - 0.1, 0, r.b + 0.1].map((y): [number, number, number] => { const p = at(r, x, y); return [p.x, p.y, z(y)] })
    ridgeBar(s, line, 0.32, h, k3(m.wall, 0.92))
    for (const d of [-1, 1]) s.box(at(r, x, d * (r.b + 0.06)), r.u, 0.2, 0.22, m.eaveM - 0.7, m.eaveM + 0.62, STONE)
  }
  const line = [-r.a, r.a].map((x): [number, number, number] => { const p = at(r, x, 0); return [p.x, p.y, m.eaveM + m.riseM] })
  ridgeBar(s, line, 0.3, 0.14, k3(m.roof, 0.7))
  // ── Dormers: the loft looks out over the lane ──────────────────────────────────
  if (r.b > 3.2) for (let i = 0; i < houses; i++) {
    if ((i * 7 + m.seed) % 3 === 0) { const c = at(r, -r.a + w * i + 0.5, -side * r.b * 0.3); if (i) s.box(c, r.u, 0.3, 0.42, m.eaveM + m.riseM * 0.5, m.eaveM + m.riseM + 0.75, k3(m.wall, 0.86)); continue }
    const x = -r.a + w * (i + 0.5), half = 0.72, y0 = side * r.b * 0.66, zf = z(y0) - 0.1, ze = zf + 1.12, zr = ze + 0.5
    // As deep as it takes for its ridge to meet the slope.
    const yb = side * Math.max(0, r.b * (1 - (zr - m.eaveM) / m.riseM)), Q = (a: number, y: number, h: number): [number, number, number] => { const p = at(r, x + a * -side, y); return [p.x, p.y, h] }
    const face = k3(m.wall, 1.02), o = side * 0.18
    s.quad(Q(-half, y0, zf), Q(half, y0, zf), Q(half, y0, ze), Q(-half, y0, ze), face); s.tri(Q(-half, y0, ze), Q(half, y0, ze), Q(0, y0, zr), [n.x, n.y, 0], face)
    s.quad(Q(-half + 0.2, y0 + side * 0.03, zf + 0.28), Q(half - 0.2, y0 + side * 0.03, zf + 0.28), Q(half - 0.2, y0 + side * 0.03, ze - 0.04), Q(-half + 0.2, y0 + side * 0.03, ze - 0.04), GLASS)
    s.quad(Q(half, y0, zf), Q(half, yb, ze - 0.2), Q(half, yb, ze), Q(half, y0, ze), k3(face, 0.9)); s.quad(Q(-half, yb, ze - 0.2), Q(-half, y0, zf), Q(-half, y0, ze), Q(-half, yb, ze), k3(face, 0.9))
    s.quad(Q(half + 0.14, y0 + o, ze - 0.08), Q(half + 0.14, yb, ze - 0.08), Q(0, yb, zr), Q(0, y0 + o, zr), m.roof); s.quad(Q(-half - 0.14, yb, ze - 0.08), Q(-half - 0.14, y0 + o, ze - 0.08), Q(0, y0 + o, zr), Q(0, yb, zr), m.roof)
  }
  return s
}

/** A house by itself: its ridge, and the eaves of brick under the tiles. */
function ridgeOnly(m: LaneShape): Soup {
  const s = new Soup(), r = m.rect, z = m.eaveM + m.riseM
  ridgeBar(s, [-r.a - 0.05, r.a + 0.05].map((x): [number, number, number] => { const p = at(r, x, 0); return [p.x, p.y, z] }), 0.28, 0.2, k3(m.roof, 0.72))
  for (const d of [-1, 1]) s.box(at(r, 0, d * (r.b + 0.03)), r.u, r.a, 0.16, m.eaveM - 0.26, m.eaveM - 0.02, k3(m.wall, 0.78))
  return s
}
