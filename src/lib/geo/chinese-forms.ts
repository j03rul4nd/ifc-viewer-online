// ─── chinese-forms ────────────────────────────────────────────────────────────
// The buildings of a temple, a garden or an old quarter south of the Yangtze: halls on a
// stone terrace with red columns and lattice doors, lesser ranges round the courts, gates
// of three doors, drum towers, pagodas with a balcony at every storey, open pavilions and
// the wall with its tiled coping that holds them together.
//
// The outline is the map's, and it is the outline of the EAVES: that is what a mapper
// draws from the air. Storeys and heights are the map's when it has them. Everything
// else is the usual proportion of the type, an ESTIMATE, and carries no name of a place.
//
// PURE: metres round the building's centre in, triangles out.

import { Soup, type P2, type RGB } from './building-soup'
import { at, hallRoof, lathe, pointRoof, ridgeBar, type Rect, type RoofTones } from './chinese-roof'

export type ChineseKind = 'hall' | 'gate' | 'gallery' | 'tower' | 'pagoda' | 'pavilion' | 'wall' | 'archway'
export interface ChineseForm {
  kind: ChineseKind
  /** The way it looks, unit vector east and north: where its doors are. */
  front?: P2
  tile: 'dark' | 'gold' | 'green'
  wall: 'ochre' | 'red' | 'white' | 'grey'
  /** The main hall of its court: two eaves, a terrace with a balustrade. */
  main?: boolean
  /** Counted by somebody. */
  storeys?: number
  /** A round way through a garden wall, at this share of its length. */
  moonGate?: number
}

const TILE: Record<ChineseForm['tile'], RGB> = { dark: [0.064, 0.069, 0.076], gold: [0.56, 0.35, 0.085], green: [0.10, 0.20, 0.13] }
const RIDGE: Record<ChineseForm['tile'], RGB> = { dark: [0.30, 0.30, 0.295], gold: [0.62, 0.42, 0.13], green: [0.42, 0.30, 0.11] }
const WALL: Record<ChineseForm['wall'], RGB> = { ochre: [0.60, 0.375, 0.115], red: [0.36, 0.085, 0.055], white: [0.70, 0.69, 0.655], grey: [0.33, 0.33, 0.325] }
const COLUMN: RGB = [0.27, 0.050, 0.034]
const DOOR: RGB = [0.105, 0.036, 0.026]
const LATTICE: RGB = [0.27, 0.115, 0.055]
const BEAM: RGB = [0.055, 0.115, 0.125]
const BRACKET: RGB = [0.20, 0.105, 0.05]
const STONE: RGB = [0.46, 0.45, 0.425]
const PALE: RGB = [0.62, 0.61, 0.585]
const SOFFIT: RGB = [0.19, 0.095, 0.06]
const DARK: RGB = [0.022, 0.018, 0.016]
const BRONZE: RGB = [0.30, 0.215, 0.085]

const scale = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k]

export function roofTones(f: ChineseForm, roof?: RGB, wall?: RGB): RoofTones {
  const tile = roof ?? TILE[f.tile]
  return { tile, ridge: roof ? scale(roof, 1.35) : RIDGE[f.tile], edge: scale(tile, 1.25), soffit: SOFFIT, gable: scale(wall ?? WALL[f.wall], f.wall === 'white' || f.wall === 'grey' ? 0.95 : 0.8) }
}

// ── Plans ─────────────────────────────────────────────────────────────────────

const area = (r: ReadonlyArray<P2>): number => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p.x * q.y - q.x * p.y }, 0) / 2)
const inside = (p: P2, r: ReadonlyArray<P2>): boolean => {
  let hit = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i].y > p.y) !== (r[j].y > p.y) && p.x < ((r[j].x - r[i].x) * (p.y - r[i].y)) / (r[j].y - r[i].y) + r[i].x) hit = !hit
  return hit
}

/** The smallest box round an outline, long side along `u`, and how much of it the outline fills. */
export function boxOf(ring: ReadonlyArray<P2>): Rect & { fill: number } {
  let best: Rect | null = null, least = Infinity
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length], l = Math.hypot(q.x - p.x, q.y - p.y)
    if (l < 0.3) continue
    const u = { x: (q.x - p.x) / l, y: (q.y - p.y) / l }
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (const r of ring) { const x = r.x * u.x + r.y * u.y, y = -r.x * u.y + r.y * u.x; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
    if ((x1 - x0) * (y1 - y0) >= least - 1e-6) continue
    least = (x1 - x0) * (y1 - y0)
    const x = (x0 + x1) / 2, y = (y0 + y1) / 2
    best = { c: { x: x * u.x - y * u.y, y: x * u.y + y * u.x }, u, a: (x1 - x0) / 2, b: (y1 - y0) / 2 }
  }
  const r = best ?? { c: { x: 0, y: 0 }, u: { x: 1, y: 0 }, a: 1, b: 1 }
  const long = r.a >= r.b ? r : { c: r.c, u: { x: -r.u.y, y: r.u.x }, a: r.b, b: r.a }
  return { ...long, fill: Math.min(1, area(ring) / Math.max(1e-6, 4 * r.a * r.b)) }
}

/** An outline of wings and porches as the few rectangles it is made of, the largest first. */
export function wingsOf(ring: ReadonlyArray<P2>): Rect[] {
  const box = boxOf(ring)
  if (box.fill > 0.86) return [box]
  const local = ring.map((p) => ({ x: (p.x - box.c.x) * box.u.x + (p.y - box.c.y) * box.u.y, y: -(p.x - box.c.x) * box.u.y + (p.y - box.c.y) * box.u.x }))
  const cuts = (v: number[]): number[] => v.sort((p, q) => p - q).filter((x, i, l) => i === 0 || x - l[i - 1] > 1.1)
  const xs = cuts(local.map((p) => p.x)), ys = cuts(local.map((p) => p.y)), nx = xs.length - 1, ny = ys.length - 1
  if (nx < 1 || ny < 1 || nx * ny > 400) return [box]
  const free = Array.from({ length: nx * ny }, (_, k) => inside({ x: (xs[k % nx] + xs[(k % nx) + 1]) / 2, y: (ys[(k / nx) | 0] + ys[((k / nx) | 0) + 1]) / 2 }, local))
  const out: Rect[] = [], whole = area(ring)
  while (out.length < 5) {
    let top = 0, pick = [0, 0, 0, 0]
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let m = i; m < nx; m++) for (let n = j; n < ny; n++) {
      let all = true
      for (let x = i; all && x <= m; x++) for (let y = j; all && y <= n; y++) all = free[y * nx + x]
      const w = xs[m + 1] - xs[i], h = ys[n + 1] - ys[j]
      if (all && w * h > top && Math.min(w, h) > 2.6) { top = w * h; pick = [i, m, j, n] }
    }
    if (top < Math.max(12, whole * 0.07)) break
    const [i, m, j, n] = pick
    for (let x = i; x <= m; x++) for (let y = j; y <= n; y++) free[y * nx + x] = false
    const cx = (xs[i] + xs[m + 1]) / 2, cy = (ys[j] + ys[n + 1]) / 2, a = (xs[m + 1] - xs[i]) / 2, b = (ys[n + 1] - ys[j]) / 2
    const c = at({ c: box.c, u: box.u, a: 1, b: 1 }, cx, cy)
    out.push(a >= b ? { c, u: box.u, a, b } : { c, u: { x: -box.u.y, y: box.u.x }, a: b, b: a })
  }
  return out.length ? out : [box]
}

// ── Halls ─────────────────────────────────────────────────────────────────────

export interface HallPlan { terraceM: number; wallM: number; storeys: number; storeyM: number; overM: number; riseM: number; sweepM: number; upperM: number; totalM: number }

/** The proportions of a hall on this plan. `statedM`: somebody measured it, to the ridge. */
export function hallPlan(rect: Rect, f: ChineseForm, statedM?: number): HallPlan {
  const W = rect.b * 2, main = f.main === true, gallery = f.kind === 'gallery'
  const storeys = Math.max(1, f.storeys ?? (f.kind === 'tower' ? 2 : 1))
  const p = {
    terraceM: main ? Math.min(1.6, 0.7 + W * 0.035) : gallery ? 0.25 : 0.45,
    wallM: gallery ? Math.min(3.8, 2.7 + W * 0.06) : Math.min(main ? 7 : 5.2, 2.7 + W * (main ? 0.17 : 0.13)),
    // Floor over floor the eaves between them are narrow, or nobody would see out.
    storeys, storeyM: storeys > 1 && f.kind === 'hall' ? 4 : 3.5, overM: Math.min(gallery ? 0.8 : storeys > 1 ? 1.3 : 2.3, W * (gallery ? 0.1 : 0.15)),
    riseM: Math.min(9.5, W * (gallery ? 0.25 : 0.31)), sweepM: gallery ? 0 : Math.min(1.9, 0.45 + W * 0.062),
    // A second eave stands on a low band of wall, not on a storey.
    upperM: main && storeys === 1 ? 1.5 + W * 0.05 : 0,
  }
  const total = (): number => p.terraceM + p.wallM + (p.storeys - 1) * p.storeyM + p.upperM + p.riseM + (p.upperM ? W * 0.09 : 0)
  if (statedM) {
    const k = Math.max(0.6, Math.min(1.7, statedM / total()))
    p.wallM *= k; p.storeyM *= k; p.upperM *= k; p.riseM *= Math.min(k, 1.25)
  }
  return { ...p, totalM: isBlock(rect, f) ? p.terraceM + p.wallM + (p.storeys - 1) * p.storeyM + 3.2 : total() }
}

export interface FormSite {
  /** How far the foot goes down, for a slope. */
  skirtM: number
  /** Near enough for columns, brackets and railings. */
  near: boolean
  statedM?: number
  roof?: RGB
  walls?: RGB
}

/** Height over the ground of a building of this kind on this outline, metres. */
export function chineseHeightM(ring: ReadonlyArray<P2>, f: ChineseForm, statedM?: number): number {
  if (f.kind === 'pagoda') return pagodaPlan(ring, f, statedM).heightM
  if (f.kind === 'wall') return 3.4
  if (f.kind === 'archway') return 8.6
  if (f.kind === 'pavilion') return pavilionPlan(ring, statedM).totalM
  return hallPlan(wingsOf(ring)[0], f, statedM).totalM
}

export function chineseBuilding(ring: ReadonlyArray<P2>, f: ChineseForm, site: FormSite): Soup {
  const s = new Soup()
  if (f.kind === 'pagoda') pagoda(s, ring, f, site)
  else if (f.kind === 'pavilion') pavilion(s, ring, f, site)
  else if (f.kind === 'archway') archway(s, boxOf(ring), f, site)
  else if (f.kind === 'wall') gardenWall(s, boxOf(ring), f, site)
  else {
    const wings = wingsOf(ring)
    wings.forEach((w, i) => hall(s, w, i === 0 ? f : { ...f, main: false, kind: f.kind === 'gallery' ? 'gallery' : 'hall', front: outOf(w, wings[0]) }, { ...site, statedM: site.statedM && site.statedM * (i ? 0.82 : 1) }))
  }
  return s
}

/** A wing looks away from the body it is built against. */
const outOf = (w: Rect, body: Rect): P2 => { const x = w.c.x - body.c.x, y = w.c.y - body.c.y, l = Math.hypot(x, y) || 1; return { x: x / l, y: y / l } }

const grown = (r: Rect, d: number): Rect => ({ ...r, a: Math.max(0.4, r.a + d), b: Math.max(0.4, r.b + d) })
const corners = (r: Rect): P2[] => [at(r, -r.a, -r.b), at(r, r.a, -r.b), at(r, r.a, r.b), at(r, -r.a, r.b)]
const around = (s: Soup, r: P2[], z0: number, z1: number, t: RGB, top = t): void => { for (let i = 0; i < r.length; i++) s.wall(r[i], r[(i + 1) % r.length], z0, z1, t, top) }
const lid = (s: Soup, r: P2[], z: number, t: RGB): void => s.flat(r, r.slice(2).map((_, i) => [0, i + 1, i + 2]), z, t)

/** The four sides of a rectangle: middle, direction to the right seen from outside, outward normal, half length. */
function sidesOf(r: Rect): Array<{ m: P2; t: P2; n: P2; half: number }> {
  const v = { x: -r.u.y, y: r.u.x }, neg = (p: P2): P2 => ({ x: -p.x, y: -p.y })
  return [
    { m: at(r, 0, -r.b), t: r.u, n: neg(v), half: r.a }, { m: at(r, r.a, 0), t: v, n: r.u, half: r.b },
    { m: at(r, 0, r.b), t: neg(r.u), n: v, half: r.a }, { m: at(r, -r.a, 0), t: neg(v), n: neg(r.u), half: r.b },
  ]
}

function hall(s: Soup, plan: Rect, f: ChineseForm, site: FormSite): void {
  // On a plan that is nearly square the ridge lies across the way in.
  const turn = f.front && plan.a < plan.b * 1.3 && Math.abs(f.front.x * plan.u.x + f.front.y * plan.u.y) > 0.72
  const eaves: Rect = turn ? { c: plan.c, u: { x: -plan.u.y, y: plan.u.x }, a: plan.b, b: plan.a } : plan
  const p = hallPlan(eaves, f, site.statedM), tones = roofTones(f, site.roof, site.walls), wall = site.walls ?? WALL[f.wall], near = site.near
  const body = grown(eaves, -p.overM), z0 = p.terraceM, big = eaves.b > 3.6
  const sides = sidesOf(body), front = f.front ?? sides[0].n
  // The doors go in the side that looks most to the front, a long one unless a short one plainly does.
  const facing = sides.map((q, i) => (q.n.x * front.x + q.n.y * front.y) * (i % 2 ? (f.kind === 'tower' ? 1 : 0.62) : 1))
  const door = facing.indexOf(Math.max(...facing)), gallery = f.kind === 'gallery'

  // ── Terrace and steps ────────────────────────────────────────────────────────
  const plinth = grown(eaves, f.main ? 0.6 : -p.overM * 0.45), foot = corners(plinth)
  around(s, foot, -site.skirtM, z0, scale(STONE, 0.85), STONE)
  lid(s, foot, z0, PALE)
  const fr = sidesOf(plinth)[door], run = Math.max(2, Math.round(z0 / 0.15)), wide = Math.min(fr.half * 0.5, f.main ? 4.2 : 2)
  for (let i = 0; i < (near ? run : 1); i++) {
    const deep = near ? (run - i) * 0.32 : 0.9, top = near ? (z0 * (i + 1)) / run - 0.02 : z0 * 0.5
    s.box({ x: fr.m.x + (fr.n.x * deep) / 2, y: fr.m.y + (fr.n.y * deep) / 2 }, fr.t, wide, deep / 2, -0.4, top, PALE)
  }
  if (f.main && near) for (const [i, q] of sidesOf(plinth).entries()) balustrade(s, q, z0, i === door ? wide + 0.2 : 0)

  // ── Walls, storey by storey ──────────────────────────────────────────────────
  let z = z0
  const storeyTop = (k: number): number => z0 + p.wallM + k * p.storeyM
  let level = body
  for (let k = 0; k < p.storeys; k++) {
    const top = storeyTop(k)
    walls(s, level, z, top, { rich: p.storeys === 1, door: k === 0 || !gallery ? door : -1, wall, near, big, gate: f.kind === 'gate' && k === 0, upstairs: k > 0, gallery })
    if (k + 1 < p.storeys) {
      // Each floor has its own eaves, and the next stands a little behind them.
      const next = grown(level, -Math.min(0.35, level.b * 0.06)), out = k === 0 ? eaves : grown(level, p.overM), deep = out.b - next.b
      hallRoof(s, { rect: out, eaveM: top, riseM: deep * 0.42, sweepM: p.sweepM * 0.75, overM: Math.min(p.overM, out.b - level.b), shape: 'skirt', skirtM: deep, plain: !near, coarse: true }, tones)
      z = top + deep * 0.42 - 0.3
      level = next
    }
  }
  // A block too deep for one roof has a roof all round its flat top, and a pavilion up there.
  if (isBlock(eaves, f)) { blockTop(s, level, storeyTop(p.storeys - 1), p, tones, near); return }
  const top = storeyTop(p.storeys - 1), rect = p.storeys > 1 ? grown(level, p.overM * 0.95) : eaves
  if (!p.upperM) {
    hallRoof(s, { rect, eaveM: top, riseM: p.riseM, sweepM: p.sweepM, overM: Math.min(p.overM, rect.b - level.b), shape: gallery ? 'gable' : 'xieshan', plain: !near }, tones)
    return
  }
  // ── Two eaves ────────────────────────────────────────────────────────────────
  const inset = Math.min(eaves.b * 0.26, 3.6), upper = grown(body, -inset), deep = eaves.b - upper.b, up = deep * 0.42
  hallRoof(s, { rect: eaves, eaveM: top, riseM: up, sweepM: p.sweepM, overM: p.overM, shape: 'skirt', skirtM: deep, plain: !near }, tones)
  const ring = corners(upper), t1 = top + up + p.upperM
  around(s, ring, top + up - 0.5, t1, LATTICE)
  beamAndBrackets(s, upper, t1, near, 0.6)
  hallRoof(s, { rect: grown(upper, p.overM * 0.95), eaveM: t1, riseM: p.riseM * 0.86, sweepM: p.sweepM, overM: p.overM * 0.95, shape: 'xieshan', plain: !near }, tones)
}

/** Half the depth past which a tiled roof from eave to eave would be a hill. */
const BLOCK_HALF_M = 11.5
const isBlock = (r: Rect, f: ChineseForm): boolean => r.b > (f.main ? 17 : BLOCK_HALF_M)

function blockTop(s: Soup, level: Rect, z: number, p: HallPlan, tones: RoofTones, near: boolean): void {
  const deep = 6.2, rect = grown(level, p.overM), rise = deep * 0.52, inner = grown(rect, -deep)
  hallRoof(s, { rect, eaveM: z, riseM: rise, sweepM: p.sweepM, overM: p.overM, shape: 'skirt', skirtM: deep, plain: !near }, tones)
  const ring = corners(inner), deck = z + rise - 0.5
  lid(s, ring, deck, [0.20, 0.20, 0.195])
  for (let i = 0; i < 4; i++) { const a = ring[i], b = ring[(i + 1) % 4]; s.wall(b, a, deck, z + rise + 0.1, scale(STONE, 0.8)); ridgeBar(s, [[a.x, a.y, z + rise], [b.x, b.y, z + rise]], 0.42, 0.34, tones.ridge) }
  // The raised hall in the middle, where there is room for one.
  const a = Math.min(inner.a * 0.6, 9), b = Math.min(inner.b * 0.62, 5.6)
  if (b < 2.4) return
  const room: Rect = { ...inner, a, b }, top = deck + 3.6
  around(s, corners(room), deck, top, LATTICE)
  beamAndBrackets(s, room, top, near, 0.5)
  hallRoof(s, { rect: grown(room, 1.3), eaveM: top, riseM: (b + 1.3) * 0.72, sweepM: p.sweepM * 0.8, overM: 1.3, shape: 'xieshan', plain: !near }, tones)
}

function balustrade(s: Soup, q: ReturnType<typeof sidesOf>[number], z: number, gap: number): void {
  for (const sign of gap ? [-1, 1] : [0]) {
    const from = gap ? gap : -q.half, len = gap ? q.half - gap : q.half * 2
    if (len < 0.8) continue
    const n = Math.min(16, Math.max(1, Math.round(len / 1.7))), P = (d: number): P2 => { const x = sign ? sign * d : d; return { x: q.m.x + q.t.x * x - q.n.x * 0.15, y: q.m.y + q.t.y * x - q.n.y * 0.15 } }
    for (let i = 0; i <= n; i++) s.box(P(from + (len * i) / n), q.t, 0.09, 0.09, z, z + 1.12, PALE)
    s.box(P(from + len / 2), q.t, len / 2, 0.05, z + 0.08, z + 0.62, scale(PALE, 0.92))
    s.box(P(from + len / 2), q.t, len / 2, 0.06, z + 0.8, z + 0.92, PALE)
  }
}

interface WallsOf { rich: boolean; door: number; wall: RGB; near: boolean; big: boolean; gate: boolean; upstairs: boolean; gallery: boolean }

function walls(s: Soup, body: Rect, z0: number, z1: number, o: WallsOf): void {
  // Behind the columns of the front a deep hall has its doors a step back.
  const sides = sidesOf(body)
  for (const [i, q] of sides.entries()) {
    const P = (x: number, d = 0): P2 => ({ x: q.m.x + q.t.x * x + q.n.x * d, y: q.m.y + q.t.y * x + q.n.y * d })
    const open = i === o.door || (i === (o.door + 2) % 4 && !o.gallery && o.big) || o.upstairs || (!o.rich && o.big), h = z1 - z0
    if (!open || o.gate) s.wall(P(-q.half), P(q.half), z0, z1, scale(o.wall, 0.9), o.wall)
    if (o.gate && i === o.door) {
      const n = q.half > 6 ? 3 : 1
      for (let k = 0; k < n; k++) arch(s, P((k - (n - 1) / 2) * (q.half * 0.6), 0.05), q.t, Math.min(1.5, q.half * 0.16) * (n === 3 && k !== 1 ? 0.8 : 1), z0, Math.min(h * 0.72, 3.7) * (n === 3 && k !== 1 ? 0.86 : 1), DARK, PALE)
      continue
    }
    if (!open) {
      // The foot of a side wall is grey brick; a closed gable has a window high in it.
      if (o.near && !o.upstairs) s.quad([...xy(P(-q.half, 0.03)), z0], [...xy(P(q.half, 0.03)), z0], [...xy(P(q.half, 0.03)), z0 + h * 0.24], [...xy(P(-q.half, 0.03)), z0 + h * 0.24], [0.27, 0.27, 0.265])
      continue
    }
    // A dark room behind lattice doors, one row between every two columns.
    s.wall(P(-q.half, -0.25), P(q.half, -0.25), z0, z1, DOOR, scale(DOOR, 1.3))
    const bays = Math.min(13, Math.max(1, Math.round((q.half * 2) / (o.big ? 4 : 3.1)) | 1)), w = (q.half * 2) / bays
    if (!o.near) {
      s.wall(P(-q.half, -0.2), P(q.half, -0.2), z0 + h * 0.34, z0 + h * 0.74, LATTICE)
      continue
    }
    for (let k = 0; k < bays; k++) {
      const x0 = -q.half + w * k + 0.2, x1 = x0 + w - 0.4, leaves = Math.min(bays > 9 ? 2 : 4, Math.max(2, Math.round((x1 - x0) / (o.rich ? 0.85 : 1.7)))), lw = (x1 - x0) / leaves
      for (let m = 0; m < leaves; m++) {
        const a = x0 + lw * m + 0.07, b = a + lw - 0.14
        const panel = (za: number, zb: number, t: RGB): void => s.wall(P(a, -0.19), P(b, -0.19), za, zb, t)
        panel(z0 + h * 0.05, z0 + h * 0.27, scale(COLUMN, 0.8)); panel(z0 + h * 0.31, z0 + h * 0.7, LATTICE); if (o.rich) panel(z0 + h * 0.75, z0 + h * 0.86, LATTICE)
      }
    }
    for (let k = 0; k <= bays; k++) {
      if (o.rich) { column(s, P(-q.half + w * k), o.big ? 0.24 : 0.17, z0, z1); continue }
      const x = Math.min(q.half - 0.17, Math.max(-q.half + 0.17, -q.half + w * k)), a = P(x - 0.17, 0.08), b = P(x + 0.17, 0.08)
      s.wall(a, b, z0, z1, COLUMN); s.wall(P(x - 0.17, -0.2), a, z0, z1, scale(COLUMN, 0.8)); s.wall(b, P(x + 0.17, -0.2), z0, z1, scale(COLUMN, 0.8))
    }
  }
  lid(s, corners(body), z1, SOFFIT)
  if (!o.gallery) beamAndBrackets(s, body, z1, o.near && o.rich, Math.min(0.9, (z1 - z0) * 0.17))
}

const xy = (p: P2): [number, number] => [p.x, p.y]

function column(s: Soup, c: P2, r: number, z0: number, z1: number): void {
  const n = 6, ring = Array.from({ length: n }, (_, i) => ({ x: c.x + Math.cos((i / n) * 6.2832) * r, y: c.y + Math.sin((i / n) * 6.2832) * r }))
  around(s, ring, z0 + 0.2, z1, COLUMN)
  s.box(c, { x: 1, y: 0 }, r * 1.35, r * 1.35, z0, z0 + 0.22, STONE)
}

/** The painted beam over the columns, and the stepped brackets that carry the eaves. */
function beamAndBrackets(s: Soup, r: Rect, z: number, near: boolean, h: number): void {
  around(s, corners(grown(r, 0.12)), z - h, z - h * 0.4, BEAM)
  around(s, corners(grown(r, 0.16)), z - h * 0.4, z - h * 0.3, BRONZE)
  if (!near || r.b < 2.2) { around(s, corners(grown(r, 0.3)), z - h * 0.3, z + 0.1, BRACKET); return }
  for (const q of sidesOf(r)) {
    const n = Math.min(24, Math.max(2, Math.round((q.half * 2) / 1.35)))
    for (let i = 0; i <= n; i++) {
      const x = -q.half + (q.half * 2 * i) / n, P = (d: number): P2 => ({ x: q.m.x + q.t.x * x + q.n.x * d, y: q.m.y + q.t.y * x + q.n.y * d })
      s.box(P(0.22), q.t, 0.16, 0.2, z - h * 0.3, z - 0.02, BRACKET)
      s.box(P(0.42), q.t, 0.42, 0.4, z - 0.02, z + 0.2, scale(BRACKET, 1.25))
    }
  }
}

/** An opening with a round head, and its stone frame. */
function arch(s: Soup, c: P2, t: P2, half: number, z0: number, h: number, dark: RGB, frame?: RGB): void {
  const n = { x: t.y, y: -t.x }, spring = Math.max(0, h - half), pts: Array<[number, number]> = [[-half, 0]]
  for (let i = 0; i <= 8; i++) { const a = Math.PI * (1 - i / 8); pts.push([Math.cos(a) * half, spring + Math.sin(a) * half]) }
  pts.push([half, 0])
  const fan = (k: number, d: number, tone: RGB): void => {
    const P = ([x, z]: [number, number]): [number, number, number] => [c.x + t.x * x * k + n.x * d, c.y + t.y * x * k + n.y * d, z0 + z * (k > 1 ? 1 + (k - 1) * half / h : 1)]
    const m: [number, number, number] = [c.x + n.x * d, c.y + n.y * d, z0]
    for (let i = 0; i + 1 < pts.length; i++) s.tri(m, P(pts[i + 1]), P(pts[i]), [n.x, n.y, 0], tone)
  }
  if (frame) fan(1.22, 0.02, frame)
  fan(1, 0.05, dark)
}

// ── Pavilions ─────────────────────────────────────────────────────────────────

function pavilionPlan(ring: ReadonlyArray<P2>, statedM?: number): { rect: Rect; long: boolean; eaveM: number; riseM: number; totalM: number } {
  const rect = boxOf(ring), eaveM = Math.min(3.6, 2.5 + rect.b * 0.2), riseM = rect.b * 0.85, k = statedM ? Math.max(0.7, Math.min(1.8, statedM / (eaveM + riseM))) : 1
  return { rect, long: rect.a > rect.b * 1.45, eaveM: eaveM * k, riseM: riseM * k, totalM: (eaveM + riseM) * k + 0.6 }
}

/** Columns, a bench between them, and all the rest is roof. */
function pavilion(s: Soup, ring: ReadonlyArray<P2>, f: ChineseForm, site: FormSite): void {
  const p = pavilionPlan(ring, site.statedM), t = roofTones(f, site.roof), over = Math.min(1.1, p.rect.b * 0.24), sides = polygonOf(ring)
  const eaves = p.long ? corners(p.rect) : sides, k = 1 - over / Math.max(over + 0.5, p.rect.b)
  const posts = p.long ? corners(grown(p.rect, -over)) : eaves.map((q) => ({ x: p.rect.c.x + (q.x - p.rect.c.x) * k, y: p.rect.c.y + (q.y - p.rect.c.y) * k }))
  const floor = posts.map((q) => ({ x: p.rect.c.x + (q.x - p.rect.c.x) * 1.08, y: p.rect.c.y + (q.y - p.rect.c.y) * 1.08 }))
  around(s, floor, -site.skirtM, 0.36, STONE); lid(s, floor, 0.36, PALE)
  for (let i = 0; i < posts.length; i++) {
    const a = posts[i], b = posts[(i + 1) % posts.length], l = Math.hypot(b.x - a.x, b.y - a.y), u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }, m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
    const n = p.long ? Math.max(1, Math.round(l / 2.8)) : 1
    for (let j = 0; j < n; j++) column(s, { x: a.x + u.x * (l * j) / n, y: a.y + u.y * (l * j) / n }, 0.13, 0.36, p.eaveM + 0.1)
    s.box(m, u, l / 2, 0.07, p.eaveM - 0.42, p.eaveM - 0.1, scale(COLUMN, 0.9))
    if (site.near && i !== 0) { s.box(m, u, l / 2, 0.16, 0.78, 0.86, scale(COLUMN, 0.9)); s.box({ x: m.x + u.y * 0.18, y: m.y - u.x * 0.18 }, u, l / 2, 0.03, 0.86, 1.2, LATTICE) }
  }
  const sweep = Math.min(1.5, 0.45 + p.rect.b * 0.16)
  if (p.long) { hallRoof(s, { rect: p.rect, eaveM: p.eaveM, riseM: p.riseM * 0.8, sweepM: sweep, overM: over, shape: 'xieshan', plain: !site.near }, t); return }
  pointRoof(s, { ring: eaves, c: p.rect.c, eaveM: p.eaveM, riseM: p.riseM, sweepM: sweep, plain: !site.near }, t)
  const z = p.eaveM + p.riseM
  lathe(s, p.rect.c, [[0.2, z - 0.2], [0.24, z + 0.05], [0.12, z + 0.15], [0.22, z + 0.35], [0.03, z + 0.65]], t.ridge, 7)
}

/** The outline as a polygon of even sides: four, six or eight. */
export function polygonOf(ring: ReadonlyArray<P2>): P2[] {
  const box = boxOf(ring), n = box.fill > 0.88 ? 4 : box.fill < 0.8 && ring.length <= 7 ? 6 : 8
  if (n === 4) return corners({ ...box, a: (box.a + box.b) / 2, b: (box.a + box.b) / 2 })
  // Turned so that a corner of ours is on a corner of the map.
  const far = ring.reduce((m, p) => (Math.hypot(p.x - box.c.x, p.y - box.c.y) > Math.hypot(m.x - box.c.x, m.y - box.c.y) ? p : m), ring[0])
  const w = Math.atan2(far.y - box.c.y, far.x - box.c.x), r = Math.sqrt((2 * area(ring)) / (n * Math.sin((2 * Math.PI) / n)))
  return Array.from({ length: n }, (_, i) => ({ x: box.c.x + Math.cos(w + (i / n) * 6.28319) * r, y: box.c.y + Math.sin(w + (i / n) * 6.28319) * r }))
}

// ── Pagodas ───────────────────────────────────────────────────────────────────

/** Storeys are odd. Without a count: seven, fewer on a small foot. */
export function pagodaPlan(ring: ReadonlyArray<P2>, f: ChineseForm, statedM?: number): { heightM: number; storeys: number } {
  const across = Math.sqrt(area(ring)) * 1.06, heightM = statedM ?? (f.storeys ? f.storeys * 5.6 + 5 : Math.max(8, Math.min(56, across * 2.9)))
  return { heightM, storeys: f.storeys ? Math.min(15, f.storeys) : heightM > 26 ? 7 : heightM > 15 ? 5 : 3 }
}

function pagoda(s: Soup, ring: ReadonlyArray<P2>, f: ChineseForm, site: FormSite): void {
  const { heightM: H, storeys: n } = pagodaPlan(ring, f, site.statedM), t = roofTones(f, site.roof), wall = site.walls ?? WALL[f.wall]
  const base = polygonOf(ring), c = { x: base.reduce((q, p) => q + p.x, 0) / base.length, y: base.reduce((q, p) => q + p.y, 0) / base.length }
  const R = Math.hypot(base[0].x - c.x, base[0].y - c.y), k = (v: number): P2[] => base.map((p) => ({ x: c.x + (p.x - c.x) * v, y: c.y + (p.y - c.y) * v }))
  const mast = H * 0.17, body = H - mast - 0.8, weight = Array.from({ length: n }, (_, i) => 1 - (0.32 * i) / n), sum = weight.reduce((a, b) => a + b, 0)
  around(s, k(1.08), -site.skirtM, 0.8, STONE); lid(s, k(1.08), 0.8, PALE)
  let z = 0.8
  for (let i = 0; i < n; i++) {
    const taper = 1 - (0.36 * i) / n, h = (body * weight[i]) / sum, w = 0.62 * taper, room = k(w), eave = (i === 0 ? 0.98 : 0.94) * taper, last = i + 1 === n
    const wallTop = z + h * 0.74
    around(s, room, z - 0.2, wallTop, scale(wall, 0.92), wall)
    for (let j = 0; j < room.length; j++) {
      const a = room[j], b = room[(j + 1) % room.length], l = Math.hypot(b.x - a.x, b.y - a.y), u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }, m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      if (site.near || i < 1) column(s, a, 0.045 * R * taper, z - 0.2, wallTop)
      // Doors on every other side, turned round by one from floor to floor; blind windows between.
      const doorway = room.length === 4 || (i + j) % 2 === 0, half = l * (doorway ? 0.17 : 0.14)
      if (doorway) arch(s, { x: m.x + u.y * 0.03, y: m.y - u.x * 0.03 }, u, half, z, h * 0.52, DARK, site.near ? COLUMN : undefined)
      else s.wall({ x: m.x - u.x * half + u.y * 0.04, y: m.y - u.y * half - u.x * 0.04 }, { x: m.x + u.x * half + u.y * 0.04, y: m.y + u.y * half - u.x * 0.04 }, z + h * 0.2, z + h * 0.5, LATTICE)
      // The beam under the eaves.
      const o = 0.12
      s.wall({ x: a.x + u.y * o, y: a.y - u.x * o }, { x: b.x + u.y * o, y: b.y - u.x * o }, wallTop - h * 0.1, wallTop, COLUMN)
    }
    if (last) pointRoof(s, { ring: k(eave), c, eaveM: wallTop, riseM: R * taper * 0.62, sweepM: R * 0.16, plain: !site.near }, t)
    else {
      pointRoof(s, { ring: k(eave), c, eaveM: wallTop, riseM: h * 0.2, sweepM: R * 0.15 * taper, to: 1 - (w * 0.98) / eave, plain: !site.near }, t)
      // The balcony of the next floor stands on these eaves.
      const next = 1 - (0.36 * (i + 1)) / n, deck = k(next * 0.79), zb = z + h
      around(s, k(w * 0.97), wallTop, zb, scale(COLUMN, 0.8))
      around(s, deck, zb - 0.32, zb, COLUMN); lid(s, deck, zb, SOFFIT)
      for (let j = 0; j < deck.length; j++) {
        const a = deck[j], b = deck[(j + 1) % deck.length], l = Math.hypot(b.x - a.x, b.y - a.y), u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }, m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
        s.box(m, u, l / 2, 0.05, zb + 0.92, zb + 1.04, COLUMN)
        if (!site.near) { s.wall(a, b, zb, zb + 0.92, scale(COLUMN, 0.7)); continue }
        s.box(m, u, l / 2, 0.04, zb + 0.42, zb + 0.5, COLUMN)
        const posts = Math.max(2, Math.round(l / 0.8))
        for (let q = 0; q < posts; q++) s.box({ x: a.x + u.x * (l * q) / posts, y: a.y + u.y * (l * q) / posts }, u, 0.045, 0.045, zb, zb + 1.04, COLUMN)
      }
    }
    z += h
  }
  // The mast: a bowl, rings that grow smaller, a jewel.
  const z1 = z - (body * weight[n - 1]) / sum * 0.26 + R * (1 - (0.36 * (n - 1)) / n) * 0.62, r = R * 0.12, m = Math.max(1, H - z1), prof: Array<[number, number]> = [[r * 1.5, z1 - 0.6], [r * 1.5, z1 + m * 0.03], [r * 0.6, z1 + m * 0.1]]
  for (let i = 0; i < 7; i++) { const q = z1 + m * (0.14 + 0.085 * i), g = r * (1.15 - 0.09 * i); prof.push([r * 0.25, q], [g, q + m * 0.025], [g, q + m * 0.045], [r * 0.25, q + m * 0.06]) }
  prof.push([r * 0.2, z1 + m * 0.82], [r * 0.5, z1 + m * 0.88], [0.02, H])
  lathe(s, c, prof, BRONZE, 8)
}

// ── Walls ─────────────────────────────────────────────────────────────────────

/** One straight piece of the wall round a court, with its coping of tiles. */
function gardenWall(s: Soup, r: Rect, f: ChineseForm, site: FormSite): void {
  const t = roofTones(f, site.roof), wall = site.walls ?? WALL[f.wall], h = 2.75, side = [at(r, -r.a, -r.b), at(r, r.a, -r.b), at(r, r.a, r.b), at(r, -r.a, r.b)]
  const hole = f.moonGate !== undefined && r.a > 3.2 ? { x: (f.moonGate * 2 - 1) * (r.a - 2), r: 1.12, z: 1.0 } : null
  if (!hole) around(s, side, -site.skirtM, h, scale(wall, 0.9), wall)
  else for (const sign of [-1, 1]) {
    // The face in strips, each stopping at the circle. The ring round it is what one sees first.
    const P = (x: number, z: number, d = 0): [number, number, number] => { const p = at(r, x, sign * (r.b + d)); return [p.x, p.y, z] }
    const q = (x0: number, x1: number, a0: number, a1: number, b0: number, b1: number, t0: RGB, d = 0): void => sign < 0 ? s.quad(P(x0, a0, d), P(x1, a1, d), P(x1, b1, d), P(x0, b0, d), t0) : s.quad(P(x1, a1, d), P(x0, a0, d), P(x0, b0, d), P(x1, b1, d), t0)
    q(-r.a, hole.x - hole.r, -site.skirtM, -site.skirtM, h, h, wall); q(hole.x + hole.r, r.a, -site.skirtM, -site.skirtM, h, h, wall)
    for (let i = 0; i < 12; i++) {
      const w0 = Math.PI * (1 - i / 12), w1 = Math.PI * (1 - (i + 1) / 12), x0 = hole.x + Math.cos(w0) * hole.r, x1 = hole.x + Math.cos(w1) * hole.r, s0 = Math.sin(w0) * hole.r, s1 = Math.sin(w1) * hole.r
      q(x0, x1, hole.z + s0, hole.z + s1, h, h, wall)
      q(x0, x1, -site.skirtM, -site.skirtM, Math.max(0.05, hole.z - s0), Math.max(0.05, hole.z - s1), wall)
      const k = 1.16, y0 = hole.x + Math.cos(w0) * hole.r * k, y1 = hole.x + Math.cos(w1) * hole.r * k
      for (const up of [1, -1]) {
        const A = P(x0, Math.max(0.05, hole.z + up * s0), 0.05), B = P(x1, Math.max(0.05, hole.z + up * s1), 0.05), C = P(y1, Math.max(0.02, hole.z + up * s1 * k), 0.05), D = P(y0, Math.max(0.02, hole.z + up * s0 * k), 0.05)
        if (up * sign < 0) s.quad(A, B, C, D, [0.2, 0.2, 0.2]); else s.quad(B, A, D, C, [0.2, 0.2, 0.2])
      }
    }
  }
  const cope: Rect = { ...r, a: r.a + 0.05, b: r.b + 0.34 }, E = (x: number, y: number, z: number): [number, number, number] => { const p = at(cope, x, y); return [p.x, p.y, z] }
  for (const sign of [1, -1]) {
    s.quad(E(-cope.a * sign, -cope.b * sign, h - 0.05), E(cope.a * sign, -cope.b * sign, h - 0.05), E(cope.a * sign, 0, h + 0.42), E(-cope.a * sign, 0, h + 0.42), t.tile)
    s.quad(E(-cope.a * sign, -cope.b * sign, h - 0.17), E(cope.a * sign, -cope.b * sign, h - 0.17), E(cope.a * sign, -cope.b * sign, h - 0.05), E(-cope.a * sign, -cope.b * sign, h - 0.05), t.edge)
    s.quad(E(-cope.a * sign, -r.b * sign, h - 0.17), E(cope.a * sign, -r.b * sign, h - 0.17), E(cope.a * sign, -cope.b * sign, h - 0.17), E(-cope.a * sign, -cope.b * sign, h - 0.17), t.soffit)
    s.quad(E(cope.a * sign, -cope.b * sign, h - 0.17), E(cope.a * sign, cope.b * sign, h - 0.17), E(cope.a * sign, 0, h + 0.42), E(cope.a * sign, 0, h + 0.42), wall)
  }
  ridgeBar(s, [E(-cope.a, 0, h + 0.4), E(cope.a, 0, h + 0.4)], 0.26, 0.2, t.ridge)
}

/** The archway before a temple: four stone posts, painted beams, three roofs, the middle one higher. */
function archway(s: Soup, r: Rect, f: ChineseForm, site: FormSite): void {
  const t = roofTones(f, site.roof), mid = r.a * 0.46, posts = [-r.a + 0.3, -mid, mid, r.a - 0.3]
  for (const [i, x] of posts.entries()) {
    const c = at(r, x, 0), h = i % 3 ? 6.7 : 5
    s.box(c, r.u, 0.26, 0.26, -site.skirtM, h, STONE, PALE)
    // Drum stones hold each post front and back.
    s.box(c, r.u, 0.2, 0.85, -0.3, 1.25, scale(PALE, 0.95)); s.box(c, r.u, 0.36, 0.36, 0, 0.35, PALE)
  }
  for (const [x0, x1, h] of [[posts[0], posts[1], 5], [posts[1], posts[2], 6.7], [posts[2], posts[3], 5]] as const) {
    const c = at(r, (x0 + x1) / 2, 0), hu = (x1 - x0) / 2
    s.box(c, r.u, hu, 0.17, h - 0.35, h, COLUMN); s.box(c, r.u, hu, 0.12, h - 1.05, h - 0.35, h > 6 ? BEAM : LATTICE); s.box(c, r.u, hu, 0.17, h - 1.32, h - 1.05, COLUMN)
    if (h > 6) s.box(c, r.u, hu * 0.42, 0.2, h - 0.98, h - 0.42, BRONZE)
    s.box(c, r.u, hu * 0.9, 0.3, h, h + 0.22, BRACKET)
    hallRoof(s, { rect: { ...r, c, a: hu + (h > 6 ? 0.75 : 0.3), b: 1.15 }, eaveM: h + 0.24, riseM: 0.95, sweepM: 0.5, overM: 0.85, shape: 'xieshan', plain: !site.near }, t)
  }
}
