// ─── pool-plan ────────────────────────────────────────────────────────────────
// What a mapped swimming pool is, and what stands round it.
//
// A pool is not a pond: it is a tiled box of clear water with an edge people sit on. The map
// gives its outline and sometimes its use. The rest is read from the outline: a rectangle of
// 25, 33 or 50 m is swum in lanes; a kidney beside a hotel is not; five metres behind a house
// belong to the house. Depth, deck, ladders and loungers are the usual ones of that use, and
// said to be so.
//
// PURE: metres in a local plane (x east, y north) and metres of height.

import { variate } from './feature-variation'
import { ringTester } from './pond-carve'

export interface P { x: number; y: number }

/** `lap` swims lengths; `shared` belongs to a block of flats; `basin` is an ornamental or fountain basin. */
export type PoolUse = 'lap' | 'hotel' | 'shared' | 'private' | 'kids' | 'wave' | 'lazy' | 'spa' | 'basin'

/** What the tags alone say. */
export interface PoolTags {
  use?: 'kids' | 'wave' | 'lazy' | 'spa' | 'basin'
  sport?: boolean
  /** Not for the public. */
  closed?: boolean
  /** For the public: it has a fee, a keeper or an open door. */
  open?: boolean
  /** Deepest, metres, when tagged. */
  depthM?: number
  /** On top of a building, by its own tags. */
  roof?: boolean
}

/** Null: no pool to be seen from outside, or none at all. */
export function poolTagsOf(t: Record<string, string>): PoolTags | null {
  const fountain = t['amenity'] === 'fountain' || /^(fountain|reflecting_pool)$/.test(t['water'] ?? '')
  if (t['leisure'] !== 'swimming_pool' && !fountain) return null
  const kind = t['swimming_pool'] ?? '', layer = parseFloat(t['layer'] ?? t['level'] ?? '0') || 0
  if (kind === 'indoor' || t['indoor'] === 'yes' || (t['covered'] !== undefined && t['covered'] !== 'no') || (t['building'] !== undefined && t['building'] !== 'no')
    || /^(indoor|underground)$/.test(t['location'] ?? '') || layer < 0
    || /^(yes|building_passage)$/.test(t['tunnel'] ?? '') || t['abandoned'] === 'yes' || t['disused'] === 'yes') return null
  if (fountain && t['leisure'] !== 'swimming_pool') return { use: 'basin' }
  const depth = parseFloat((t['depth'] ?? '').replace(',', '.'))
  const depthM = depth > 0.1 && depth < 8 ? depth : undefined
  return {
    use: /wave/.test(kind) ? 'wave' : /lazy/.test(kind) ? 'lazy' : /kid|wad|paddl|toddler|child|splash/.test(kind) || (depthM ?? 9) <= 0.6 ? 'kids' : /spa|hot_?tub|plunge|jacuzzi|whirl/.test(kind) ? 'spa' : undefined,
    sport: /(^|;)\s*swimming/.test(t['sport'] ?? '') || undefined,
    closed: /^(private|no|residents?)$/.test(t['access'] ?? '') || undefined,
    open: t['fee'] === 'yes' || !!t['operator'] || /^(yes|public|permissive)$/.test(t['access'] ?? '') || undefined,
    depthM,
    roof: layer >= 1 || /roof/.test(t['location'] ?? '') || undefined,
  }
}

export interface Box { /** One corner, and the long axis as a unit vector. */ o: P; ux: number; uy: number; lengthM: number; widthM: number; areaM2: number }

const cross = (o: P, a: P, b: P): number => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)

/** The smallest rectangle round a ring, its long side first. */
export function boxOf(ring: ReadonlyArray<P>): Box {
  const s = [...ring].sort((a, b) => a.x - b.x || a.y - b.y), half = (pts: P[]): P[] => {
    const h: P[] = []
    for (const p of pts) { while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p) }
    h.pop(); return h
  }
  const hull = [...half(s), ...half([...s].reverse())]
  let best: Box = { o: ring[0], ux: 1, uy: 0, lengthM: 0, widthM: 0, areaM2: 0 }, least = Infinity
  for (let i = 0; i < hull.length; i++) {
    const a = hull[i], b = hull[(i + 1) % hull.length], l = Math.hypot(b.x - a.x, b.y - a.y)
    if (l < 1e-6) continue
    const ux = (b.x - a.x) / l, uy = (b.y - a.y) / l
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity
    for (const p of hull) { const u = p.x * ux + p.y * uy, v = -p.x * uy + p.y * ux; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v) }
    const L = u1 - u0, W = v1 - v0
    if (L * W >= least) continue
    least = L * W
    best = L >= W ? { o: { x: u0 * ux - v0 * uy, y: u0 * uy + v0 * ux }, ux, uy, lengthM: L, widthM: W, areaM2: 0 }
      : { o: { x: u1 * ux - v0 * uy, y: u1 * uy + v0 * ux }, ux: -uy, uy: ux, lengthM: W, widthM: L, areaM2: 0 }
  }
  best.areaM2 = Math.abs(areaOf(ring))
  return best
}

export function areaOf(ring: ReadonlyArray<P>): number {
  let a = 0
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += ring[j].x * ring[i].y - ring[i].x * ring[j].y
  return a / 2
}

/** The lengths races and training are swum in, metres. */
const LENGTHS = [25, 33.3, 50]

export function poolUse(tags: PoolTags, box: Box, byHotel: boolean): PoolUse {
  if (tags.use) return tags.use
  const straight = box.areaM2 > box.lengthM * box.widthM * 0.9
  if (straight && !tags.closed && box.widthM >= 7.5 && LENGTHS.some((l) => Math.abs(box.lengthM - l) < 1.1)) return 'lap'
  if (straight && tags.sport && !tags.closed && box.lengthM >= 16 && box.widthM >= 6 && box.lengthM > box.widthM * 1.5) return 'lap'
  if (box.areaM2 < 11) return 'spa'
  if (byHotel) return box.areaM2 < 24 ? 'kids' : 'hotel'
  return box.areaM2 >= 85 ? 'shared' : 'private'
}

/** Lanes of about two and a half metres. */
export const lanesOf = (use: PoolUse, box: Box): number => use === 'lap' ? Math.max(2, Math.min(10, Math.floor(box.widthM / 2.3))) : 0

/** Metres under the surface at the shallow end and at the deep one. */
const DEPTH: Record<PoolUse, readonly [number, number]> = {
  lap: [1.5, 2.0], hotel: [1.1, 1.7], shared: [1.1, 1.8], private: [1.1, 1.7], kids: [0.25, 0.4], wave: [0.02, 1.8], lazy: [0.9, 0.9], spa: [0.9, 0.9], basin: [0.35, 0.45],
}
/** The floor round the water, metres. */
const DECK_M: Record<PoolUse, number> = { lap: 4, hotel: 4.2, shared: 3, private: 1.7, kids: 2.4, wave: 4, lazy: 1.6, spa: 0.8, basin: 0.5 }

export interface Spot { x: number; y: number; /** Radians, towards the water. */ yaw: number }

export interface PoolPlan {
  id: string
  use: PoolUse
  /** Counter-clockwise, not closed, no long sides. */
  ring: P[]
  holes: P[][]
  /** The far side of the deck, vertex by vertex. */
  outer: P[]
  box: Box
  lanes: number
  /** At `box.o`'s end, and at the other. */
  shallowM: number
  deepM: number
  ladders: Spot[]
  blocks: Spot[]
  chairs: Spot[]
  loungers: Spot[]
  parasols: Spot[]
}

export interface PoolPlace {
  /** Something stands or runs there: a wall, a street, another pool. */
  taken: (x: number, y: number) => boolean
  byHotel: boolean
}

/** Sides no longer than `most`, so that a deck can narrow where it must. */
function fine(ring: ReadonlyArray<P>, most: number): P[] {
  const out: P[] = []
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / most))
    for (let k = 0; k < n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n })
  }
  return out
}

function clean(ring: ReadonlyArray<P>): P[] {
  const out: P[] = []
  for (const p of ring) if (!out.length || Math.hypot(p.x - out[out.length - 1].x, p.y - out[out.length - 1].y) > 0.05) out.push(p)
  while (out.length > 1 && Math.hypot(out[0].x - out[out.length - 1].x, out[0].y - out[out.length - 1].y) <= 0.05) out.pop()
  return out
}

/** Away from the water at each vertex, long enough to keep a straight side straight round a corner. */
export function outwards(ring: ReadonlyArray<P>): P[] {
  const n = ring.length
  return ring.map((p, i) => {
    const a = ring[(i + n - 1) % n], b = ring[(i + 1) % n], la = Math.hypot(p.x - a.x, p.y - a.y) || 1, lb = Math.hypot(b.x - p.x, b.y - p.y) || 1
    const m = { x: (p.y - a.y) / la, y: -(p.x - a.x) / la }, q = { x: (b.y - p.y) / lb, y: -(b.x - p.x) / lb }
    const sx = m.x + q.x, sy = m.y + q.y, k = 2 / Math.max(1.1, sx * sx + sy * sy)
    return { x: sx * k, y: sy * k }
  })
}

/** The same rectangle seen from the side where the outline is widest against the side opposite. */
function waveBox(ring: ReadonlyArray<P>, box: Box): Box {
  let best = box, most = -Infinity, b = box
  for (let k = 0; k < 4; k++) {
    const { o, ux, uy, lengthM: L, widthM: W } = b
    const wide = (s: number): number => { const v = ring.filter((p) => { const u = ((p.x - o.x) * ux + (p.y - o.y) * uy) / L; return u >= s && u <= s + 0.25 }).map((p) => -(p.x - o.x) * uy + (p.y - o.y) * ux); return v.length ? Math.max(...v) - Math.min(...v) : 0 }
    const d = wide(0) - wide(0.75)
    if (d > most + 0.01) { most = d; best = b }
    b = { o: { x: o.x + ux * L, y: o.y + uy * L }, ux: -uy, uy: ux, lengthM: W, widthM: L, areaM2: box.areaM2 }
  }
  return best
}

/** Null: too small or not a shape. */
export function planPool(id: string, tags: PoolTags, outline: ReadonlyArray<P>, holes: ReadonlyArray<ReadonlyArray<P>>, at: PoolPlace): PoolPlan | null {
  const raw = clean(outline)
  if (raw.length < 3) return null
  if (areaOf(raw) < 0) raw.reverse()
  const box = boxOf(raw)
  if (box.areaM2 < 3 || box.widthM < 1) return null
  const use = poolUse(tags, box, at.byHotel), ring = fine(raw, 1.6), out = outwards(ring), on = ringTester(ring), want = DECK_M[use]
  const width = ring.map((p, i) => {
    // Halfway to whatever is in the way, the pool itself across a bay of its own included.
    for (let d = 0.5; d <= want + 0.5; d += 0.4) {
      const x = p.x + out[i].x * d, y = p.y + out[i].y * d
      if (at.taken(x, y)) return Math.max(0.35, d - 0.45)
      if (on(x, y)) return Math.max(0.35, d / 2 - 0.1)
    }
    return want
  })
  const even = width.map((_, i) => Math.min(...[-2, -1, 0, 1, 2].map((k) => width[(i + k + width.length) % width.length] + Math.abs(k) * 0.8)))
  const eased = even.map((v, i) => Math.min(v, (even[(i + even.length - 1) % even.length] + v + even[(i + 1) % even.length]) / 3))
  const outer = ring.map((p, i) => ({ x: p.x + out[i].x * eased[i], y: p.y + out[i].y * eased[i] }))
  let [shallowM, deepM] = DEPTH[use]
  if (tags.depthM) { deepM = tags.depthM; shallowM = Math.min(shallowM, deepM) }
  // Waves come from the narrow end and die on the wide one.
  if (use === 'wave') Object.assign(box, waveBox(ring, box))
  const plan: PoolPlan = { id, use, ring, holes: holes.map(clean).filter((h) => h.length > 2).map((h) => fine(areaOf(h) < 0 ? h.reverse() : h, 1.6)), outer, box, lanes: lanesOf(use, box), shallowM, deepM, ladders: [], blocks: [], chairs: [], loungers: [], parasols: [] }
  furnish(plan, out, eased, at)
  return plan
}

/** Along the edge, metres from the first vertex: the place, the way out, and the deck there. */
function* walk(plan: PoolPlan, out: ReadonlyArray<P>, deck: ReadonlyArray<number>, step: number): Generator<{ p: P; n: P; deck: number; s: number }> {
  const r = plan.ring
  let left = step / 2, gone = 0
  for (let i = 0; i < r.length; i++) {
    const j = (i + 1) % r.length, l = Math.hypot(r[j].x - r[i].x, r[j].y - r[i].y)
    while (left < l) {
      const t = left / l, n = { x: (r[j].y - r[i].y) / l, y: -(r[j].x - r[i].x) / l }
      yield { p: { x: r[i].x + (r[j].x - r[i].x) * t, y: r[i].y + (r[j].y - r[i].y) * t }, n, deck: Math.min(deck[i], deck[j]), s: gone + left }
      left += step
    }
    left -= l; gone += l
  }
}

/** Loungers in all, by use; private pools have the two of the house. */
const SEATS: Partial<Record<PoolUse, readonly [number, number]>> = { hotel: [0.85, 70], shared: [0.55, 20], wave: [0.7, 60], kids: [0.35, 14], private: [1, 2], lap: [0.2, 12] }

function furnish(plan: PoolPlan, out: ReadonlyArray<P>, deck: ReadonlyArray<number>, at: PoolPlace): void {
  const { box, use, ring, id } = plan, uv = (p: P): P => ({ x: (p.x - box.o.x) * box.ux + (p.y - box.o.y) * box.uy, y: -(p.x - box.o.x) * box.uy + (p.y - box.o.y) * box.ux })
  const xy = (u: number, v: number): P => ({ x: box.o.x + box.ux * u - box.uy * v, y: box.o.y + box.uy * u + box.ux * v })
  if (use === 'lap') {
    const w = box.widthM / plan.lanes, axis = Math.atan2(box.uy, box.ux)
    for (let i = 0; i < plan.lanes; i++) { const p = xy(box.lengthM + 0.5, (i + 0.5) * w); if (!at.taken(p.x, p.y)) plan.blocks.push({ ...p, yaw: axis + Math.PI }) }
  }
  // Ladders: near the deep end first, one each side; the four corners of a pool one swims lengths in.
  if (use === 'lap' || use === 'hotel' || use === 'shared' || use === 'private') {
    const wanted = use === 'lap' ? [[0.94, 0], [0.94, 1], [0.06, 0], [0.06, 1]] : use === 'private' ? [[0.85, 1]] : [[0.85, 1], [0.7, 0]]
    for (const [u, v] of wanted) {
      const q = xy(u * box.lengthM, v * box.widthM)
      let best = -1, near = Infinity
      for (let i = 0; i < ring.length; i++) { const j = (i + 1) % ring.length, m = { x: (ring[i].x + ring[j].x) / 2, y: (ring[i].y + ring[j].y) / 2 }, d = Math.hypot(m.x - q.x, m.y - q.y); if (d < near && Math.hypot(ring[j].x - ring[i].x, ring[j].y - ring[i].y) > 0.6) { near = d; best = i } }
      if (best < 0) continue
      const a = ring[best], b = ring[(best + 1) % ring.length]
      const l = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, yaw: Math.atan2(b.x - a.x, -(b.y - a.y)) }
      if (!plan.ladders.some((o) => Math.hypot(o.x - l.x, o.y - l.y) < 2)) plan.ladders.push(l)
    }
  }
  const seats = SEATS[use]
  if (!seats) return
  const most = Math.min(seats[1], use === 'private' ? 2 : Math.round(box.areaM2 / 7)), rowM = 1.0
  // A pair, its parasol between, and room to walk to the next.
  let k = 0
  for (const w of walk(plan, out, deck, rowM * 2.9)) {
    if (plan.loungers.length >= most) break
    k++
    if (w.deck < (use === 'private' ? 1.5 : 2.7) || variate(`${id}:${k}`, 5) > seats[0]) continue
    if (use === 'lap') { const e = uv(w.p).x; if (e < 0.6 || e > box.lengthM - 0.6) continue }
    // The head towards the hedge, the feet to the water, a walk left free along the edge.
    const off = use === 'private' ? 1.35 : Math.min(w.deck - 0.9, 2.9), tx = -w.n.y, ty = w.n.x, yaw = Math.atan2(-w.n.y, -w.n.x)
    const pair = [-0.62, 0.62].map((s, i) => ({ x: w.p.x + w.n.x * off + tx * s, y: w.p.y + w.n.y * off + ty * s, yaw: yaw + (variate(`${id}:${k}:${i}`, 6) - 0.5) * 0.16 }))
    if (pair.some((p) => at.taken(p.x + w.n.x * 0.7, p.y + w.n.y * 0.7) || [...plan.loungers, ...plan.ladders].some((o) => Math.hypot(o.x - p.x, o.y - p.y) < 1.15) || inside(plan, p, 1))) continue
    plan.loungers.push(...pair)
    if (use !== 'lap') plan.parasols.push({ x: w.p.x + w.n.x * (off + 0.55), y: w.p.y + w.n.y * (off + 0.55), yaw })
  }
  if (use === 'lap' || use === 'wave') {
    const i = ring.reduce((b, p, k) => (Math.abs(uv(p).x - box.lengthM / 2) + (deck[k] < 1.6 ? 99 : 0) < Math.abs(uv(ring[b]).x - box.lengthM / 2) + (deck[b] < 1.6 ? 99 : 0) ? k : b), 0), l = Math.hypot(out[i].x, out[i].y) || 1
    const c = { x: ring[i].x + (out[i].x / l) * 1.1, y: ring[i].y + (out[i].y / l) * 1.1, yaw: Math.atan2(-out[i].y, -out[i].x) }
    if (deck[i] >= 1.6 && !at.taken(c.x, c.y)) { plan.chairs.push(c); plan.loungers = plan.loungers.filter((o) => Math.hypot(o.x - c.x, o.y - c.y) > 1.8) }
  }
}

/** Is a point in the water, or nearer to it than `m`? */
function inside(plan: PoolPlan, p: P, m: number): boolean {
  const r = plan.ring
  if (ringTester(r)(p.x, p.y)) return true
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const dx = r[i].x - r[j].x, dy = r[i].y - r[j].y, t = Math.max(0, Math.min(1, ((p.x - r[j].x) * dx + (p.y - r[j].y) * dy) / (dx * dx + dy * dy || 1)))
    if (Math.hypot(p.x - r[j].x - dx * t, p.y - r[j].y - dy * t) < m) return true
  }
  return false
}

/** Over the ground it is set in, metres: the floor of the deck. */
export const DECK_LIFT_M = 0.14
/** The water under the deck. */
export const WATER_DOWN_M = 0.11

/**
 * The height of the deck: level, a little over the middle of the ground it covers. Its uphill
 * side is cut into the slope and its downhill side stands on a wall, as a pool on a hillside
 * does; set on its highest ground it was a stage in the middle of a flat garden.
 */
export function poolLevelM(plan: Pick<PoolPlan, 'ring' | 'outer'>, groundM: (x: number, y: number) => number): number {
  const v = [...plan.ring, ...plan.outer].map((p) => groundM(p.x, p.y)).filter(Number.isFinite).sort((a, b) => a - b)
  return v.length === 0 ? NaN : v[Math.floor((v.length - 1) * 0.6)] + DECK_LIFT_M
}

/** The ground held under pools and their decks. Null: none. `spacingM`: of the drawn ground's grid. */
export function underPools(pools: ReadonlyArray<{ plan: PoolPlan; levelM: number }>, spacingM: number): ((x: number, y: number, h: number) => number) | null {
  if (pools.length === 0) return null
  // Asked at every vertex of the ground and of all that lies on it: a number for a key, and the box before the outline.
  const CELL = 24, cells = new Map<number, number[]>(), key = (i: number, j: number): number => (i + 32768) * 65536 + j + 32768, box: number[] = []
  const grown = pools.map(({ plan }) => { const o = outwards(plan.outer); return plan.outer.map((p, i) => ({ x: p.x + o[i].x * spacingM, y: p.y + o[i].y * spacingM })) })
  const tests = grown.map(ringTester), deck = pools.map(({ plan }) => ringTester(plan.outer))
  grown.forEach((g, k) => {
    // The deck with it: grown, a tight inner corner can leave a little of that outside.
    const xs = [...g, ...pools[k].plan.outer].map((p) => p.x), ys = [...g, ...pools[k].plan.outer].map((p) => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
    box.push(x0, x1, y0, y1)
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(y0 / CELL); j <= Math.floor(y1 / CELL); j++) { const c = key(i, j), l = cells.get(c); if (l) l.push(k); else cells.set(c, [k]) }
  })
  // The ground of an island, a little in from its edge, is as it was.
  const isles = pools.map(({ plan }) => plan.holes.map((h) => { const o = outwards(h); return ringTester(h.map((p, i) => ({ x: p.x - o[i].x * spacingM, y: p.y - o[i].y * spacingM }))) }))
  return (x, y, h) => {
    const list = cells.get(key(Math.floor(x / CELL), Math.floor(y / CELL)))
    if (list) for (const k of list) {
      const o = k * 4
      if (x < box[o] || x > box[o + 1] || y < box[o + 2] || y > box[o + 3]) continue
      if (isles[k].some((on) => on(x, y))) continue
      if (deck[k](x, y)) h = Math.min(h, pools[k].levelM - 0.5)
      else if (tests[k](x, y)) h = Math.min(h, pools[k].levelM - 0.1)
    }
    return h
  }
}
