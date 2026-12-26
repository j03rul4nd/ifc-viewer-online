// ─── alpine-woods ─────────────────────────────────────────────────────────────
// The conifers that stand as models round the view, over a whole mountain and through the
// village at its foot. Past them the ground paints the same wood (forest-shader), so the
// trees stand as close as in a real wood however few there may be: the budget sets how
// far they reach and never how thin they are.
//
// WHERE a wood is comes from the map. Each tree, its height and its kind are estimates.

import * as THREE from 'three'
import { firMaterial } from './forest-shader'
import { treeCushions } from './snow-trees'
import type { PlanPoint as Pt } from './ski-context-field'
import { createBirches, type Birch } from './birch-trees'
import { createVegetationLayer, type BuiltVegetation, type PlantedTree, type VegetationPlan } from '../ski/ski-vegetation'

/** Between trunks, metres. */
const GAP_M = 5.4
/** Seen from further than this a tree is a few pixels: the painted wood has them all. */
export const MODELLED_FROM_M = 700
/** Share of the reach from which models hand over to paint, as in forest-shader `firPainted`. */
const HANDOVER = 0.80

/** Trees with boughs, and how far off they stop paying. */
const CLOSE_TREES = 420
const CLOSE_M = 95
const CLOSE_BIRCHES = 260
/** Laden boughs cost four times the plain ones. */
const CLOSE_LADEN = 220

/** A square raster of yes and no round the middle, metres. */
export interface Mask { half: number; n: number; cell: number; on: Uint8Array }

export function mask(half: number, cell: number): Mask {
  const n = Math.round((2 * half) / cell)
  return { half, n, cell: (2 * half) / n, on: new Uint8Array(n * n) }
}

export function markRing(m: Mask, ring: ReadonlyArray<Pt>, value = 1): void {
  if (ring.length < 3) return
  let lo = Infinity, hi = -Infinity
  for (const p of ring) { if (p.z < lo) lo = p.z; if (p.z > hi) hi = p.z }
  const xs: number[] = []
  for (let j = Math.max(0, Math.floor((lo + m.half) / m.cell)); j < Math.min(m.n, (hi + m.half) / m.cell + 1); j++) {
    const z = -m.half + (j + 0.5) * m.cell
    xs.length = 0
    for (let k = 0, l = ring.length - 1; k < ring.length; l = k++) {
      const a = ring[l], b = ring[k]
      if ((a.z > z) !== (b.z > z)) xs.push(a.x + ((z - a.z) / (b.z - a.z)) * (b.x - a.x))
    }
    xs.sort((a, b) => a - b)
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let i = Math.max(0, Math.ceil((xs[k] + m.half) / m.cell - 0.5)); i < Math.min(m.n, (xs[k + 1] + m.half) / m.cell - 0.5); i++) m.on[j * m.n + i] = value
    }
  }
}

/** Everything within `r` metres of a line. */
export function markLine(m: Mask, line: ReadonlyArray<Pt>, r: number): void {
  const step = m.cell * 0.7, k = Math.ceil(r / m.cell)
  const dot = (x: number, z: number): void => {
    const ci = Math.floor((x + m.half) / m.cell), cj = Math.floor((z + m.half) / m.cell)
    for (let j = Math.max(0, cj - k); j <= Math.min(m.n - 1, cj + k); j++) for (let i = Math.max(0, ci - k); i <= Math.min(m.n - 1, ci + k); i++) {
      if (Math.hypot(-m.half + (i + 0.5) * m.cell - x, -m.half + (j + 0.5) * m.cell - z) <= r) m.on[j * m.n + i] = 1
    }
  }
  if (line.length === 1) dot(line[0].x, line[0].z)
  for (let s = 1; s < line.length; s++) {
    const a = line[s - 1], b = line[s], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / step))
    if (Math.min(a.x, b.x) - r > m.half || Math.max(a.x, b.x) + r < -m.half || Math.min(a.z, b.z) - r > m.half || Math.max(a.z, b.z) + r < -m.half) continue
    for (let t = 0; t <= n; t++) dot(a.x + ((b.x - a.x) * t) / n, a.z + ((b.z - a.z) * t) / n)
  }
}

export function maskAt(m: Mask | null, x: number, z: number): boolean {
  if (!m) return false
  const i = Math.floor((x + m.half) / m.cell), j = Math.floor((z + m.half) / m.cell)
  return i >= 0 && j >= 0 && i < m.n && j < m.n && m.on[j * m.n + i] !== 0
}

export interface Woods {
  built: BuiltVegetation
  /** Where trees stand as models: middle and reach, metres on the plan; reach 0 = nowhere. */
  readonly round: { x: number; z: number; reach: number }
  update(x: number, z: number, distanceM: number, budgetMs?: number): boolean
  /** Birches stand bare in winter. */
  setWinter(on: boolean): void
  /** A new round of trees is being laid out: keep calling. */
  readonly planting: boolean
}

export interface WoodsInput {
  rings: ReadonlyArray<ReadonlyArray<Pt>>
  halfM: number
  /** On a piste, in the strip under a lift, on a road, in a house or in the water. */
  blocked: (x: number, z: number) => boolean
  groundAt: (x: number, z: number) => number | null
  elevation: { scale: number; offset: number }
  cap: number
  /** Metres above the sea to which trees grow here (woods-by-region). */
  treeLineM: number
  /** 0..1, how deep the snow lies here (woods-by-region `deepSnow`): boughs that carry it. */
  powder?: number
  /** No tree stands above this, metres, a few stragglers apart. */
  endsAtM?: number
  /** Share of pale broadleaves at a place and height above the sea, 0..1; none = conifers only. */
  birchAt?: (x: number, z: number, elevationM: number) => number
}

export function createWoods(o: WoodsInput): Woods | null {
  if (o.rings.length === 0) return null
  const wood = mask(o.halfM, 10)
  for (const ring of o.rings) markRing(wood, ring)
  const { n, cell, half, on } = wood
  /** 0..1: how far inside the wood: 1 in it, a little just outside its edge. */
  const depth = (x: number, z: number): number => {
    const i = Math.floor((x + half) / cell), j = Math.floor((z + half) / cell)
    let s = 0
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (i + a >= 0 && j + b >= 0 && i + a < n && j + b < n) s += on[(j + b) * n + i + a]
    return s / 9
  }
  const covered = (x: number, z: number, r: number): number => {
    let c = 0
    for (let j = Math.max(0, Math.floor((z - r + half) / cell)); j <= Math.min(n - 1, Math.floor((z + r + half) / cell)); j++) {
      for (let i = Math.max(0, Math.floor((x - r + half) / cell)); i <= Math.min(n - 1, Math.floor((x + r + half) / cell)); i++) {
        if (on[j * n + i] && Math.hypot(-half + (i + 0.5) * cell - x, -half + (j + 0.5) * cell - z) < r) c++
      }
    }
    return c * cell * cell
  }
  const built = createVegetationLayer({ trees: o.cap, scrub: 1, rocks: 1 })
  // The painted wood's own light, or the two would never meet unseen.
  for (const m of built.group.children) if (/canopy|trunk/.test(m.name)) (m as THREE.InstancedMesh).material = firMaterial(/trunk/.test(m.name))
  // The few nearest have boughs; the rest are cones in tiers, which is all one sees of them.
  const deep = (o.powder ?? 0) > 0.3, closeTrees = deep ? CLOSE_LADEN : CLOSE_TREES
  const close = createVegetationLayer({ trees: closeTrees, scrub: 1, rocks: 1 })
  for (const m of close.group.children as THREE.InstancedMesh[]) {
    if (/trunk/.test(m.name)) m.material = firMaterial(true)
    if (/canopy/.test(m.name)) { m.geometry.dispose(); m.geometry = deep ? treeCushions() : firBoughs(); m.material = firMaterial(false, true) }
    m.name = `${m.name}-close`
  }
  built.group.add(close.group)
  const pale = o.birchAt ? createBirches(CLOSE_BIRCHES, o.cap) : null
  if (pale) built.group.add(pale.group)
  const rest = built.dispose
  built.dispose = () => {
    built.group.traverse((m) => { if ((m as THREE.Mesh).isMesh) { (m as THREE.Mesh).geometry.dispose(); ((m as THREE.Mesh).material as THREE.Material).dispose() } })
    pale?.dispose(); close.dispose(); rest()
  }
  const round = { x: 0, z: 0, reach: 0 }
  let last: { x: number; z: number; near: number } | null = null
  /** The next round, laid out over a few frames: ten milliseconds at once is a frame lost each time the view moves on. */
  let job: Generator<void, void> | null = null
  return {
    built, round,
    get planting() { return job !== null },
    setWinter(on) { pale?.setWinter(on) },
    update(x, z, distanceM, budgetMs = Infinity) {
      const near = distanceM > MODELLED_FROM_M ? 0 : Math.min(620, Math.max(280, distanceM * 0.9))
      if (!last || Math.hypot(x - last.x, z - last.z) >= Math.max(50, last.near * 0.25) || Math.abs(near - last.near) > last.near * 0.35) {
        last = { x, z, near }
        job = plant(x, z, near)
      }
      if (!job) return false
      const until = performance.now() + budgetMs
      do if (job.next().done) { job = null; return true } while (performance.now() < until)
      return false
    },
  }

  function* plant(x: number, z: number, near: number): Generator<void, void> {
    let reach = near
    while (reach > 120 && covered(x, z, reach) > o.cap * GAP_M * GAP_M * 1.12) reach *= 0.92
    const trees: PlantedTree[] = [], birches: Birch[] = []
    // A lattice fixed to the ground, each tree shaken off its node: moving the view never moves a tree.
    if (reach > 0) for (let j = Math.ceil((z - reach) / GAP_M); j <= (z + reach) / GAP_M && trees.length + birches.length < o.cap; j++) {
      if (j % 3 === 0) yield
      for (let i = Math.ceil((x - reach) / GAP_M); i <= (x + reach) / GAP_M && trees.length + birches.length < o.cap; i++) {
        const u = hash(i, j), v = hash(j + 57, i - 131), w = hash(i + 911, j + 77)
        const tx = (i + (u - 0.5) * 0.95) * GAP_M, tz = (j + (v - 0.5) * 0.95) * GAP_M
        const away = Math.hypot(tx - x, tz - z) / reach
        // Handed over to the painted wood tree by tree, not along a line.
        if (away > 1 || w < (away - HANDOVER) / (1 - HANDOVER)) continue
        const deep = depth(tx, tz)
        // The odd tree out in the meadow, more and more of them towards the wood.
        if (deep <= 0 || w > deep * deep * 1.15 || o.blocked(tx, tz)) continue
        const g = o.groundAt(tx, tz)
        if (g === null) continue
        // Height in the wood is unmapped: an estimate that falls towards the tree line.
        const above = g * o.elevation.scale + o.elevation.offset, high = Math.min(1, Math.max(0, (above - o.treeLineM + 600) / 600))
        if (o.endsAtM !== undefined && above > o.endsAtM + (grove(tx, tz) - 0.5) * 240 - 60 * w) continue
        // One tree in five is young.
        const age = v < 0.2 ? 0.45 + v : 0.8 + 0.42 * v
        // Birches stand in groves, as the painted wood has them.
        if (o.birchAt && grove(tx, tz) * 0.62 + hash(i + 37, j - 401) * 0.38 < mixAt(o.birchAt(tx, tz, above))) {
          // Wider apart than firs, their crowns side by side.
          if (hash(i - 77, j + 313) < 0.30) continue
          birches.push({ x: tx, y: g, z: tz, heightM: (12.5 - 7 * high) * age, u })
          continue
        }
        trees.push({ lon: tx, lat: tz, species: o.birchAt || high > 0.25 || u < 0.94 ? 'uncinata' : 'sylvestris', heightM: (16 - 7 * high) * age, u })
      }
    }
    yield
    // Its `project` takes whatever pair the plan carries: here, metres already.
    const by = (t: PlantedTree): number => (t.lon - x) ** 2 + (t.lat - z) ** 2
    const near2 = trees.filter((t) => by(t) < CLOSE_M * CLOSE_M).sort((a, b) => by(a) - by(b)).slice(0, closeTrees), inNear = new Set(near2)
    close.update({ trees: near2, scrub: [], rocks: [] } as unknown as VegetationPlan, { project: (px, pz) => ({ x: px, z: pz }), groundAt: o.groundAt })
    yield
    built.update({ trees: trees.filter((t) => !inNear.has(t)), scrub: [], rocks: [] } as unknown as VegetationPlan, { project: (px, pz) => ({ x: px, z: pz }), groundAt: o.groundAt })
    if (pale) {
      yield
      const off = (t: Birch): number => (t.x - x) ** 2 + (t.z - z) ** 2
      birches.sort((a, b) => off(a) - off(b))
      const n = Math.min(CLOSE_BIRCHES, birches.findIndex((t) => off(t) > CLOSE_M * CLOSE_M) < 0 ? birches.length : birches.findIndex((t) => off(t) > CLOSE_M * CLOSE_M))
      pale.update(birches.slice(0, n), birches.slice(n))
    }
    built.stats.trees = trees.length + birches.length
    // The painted wood gives way only now that the models stand.
    Object.assign(round, { x, z, reach })
  }
}

/** Where a grove noise of 0.2 to 0.8 is cut so that a share of the ground lies under it. */
const mixAt = (share: number): number => (share <= 0.01 ? -1 : 0.2 + 0.6 * share)

/** Smooth 0..1 over some forty metres: groves, not a checkerboard. */
function grove(x: number, z: number): number {
  const at = (s: number, o: number): number => {
    const u = x / s + o, v = z / s - o, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, f = a * a * (3 - 2 * a), g = b * b * (3 - 2 * b)
    return (hash(i, j) * (1 - f) + hash(i + 1, j) * f) * (1 - g) + (hash(i, j + 1) * (1 - f) + hash(i + 1, j + 1) * f) * g
  }
  return at(47, 11.7) * 0.5 + at(11, 2.1) * 0.5
}

/** Whorls of drooping boughs round a dark core: base at y = 0, one tall, one wide. */
export function firBoughs(whorls = 9, boughs = 7): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = []
  const tri = (a: number[], b: number[], c: number[], n: number[][]): void => { pos.push(...a, ...b, ...c); for (const v of n) { const l = Math.hypot(v[0], v[1], v[2]) || 1; nor.push(v[0] / l, v[1] / l, v[2] / l) } }
  for (let w = 0; w < whorls; w++) {
    const t = w / whorls, y = 0.06 + t * 0.90, r = Math.pow(1 - t * 0.94, 0.80) * (0.93 + 0.07 * ((w * 7) % 3)), droop = 0.10 * (1 - t) + 0.02
    for (let b = 0; b < boughs; b++) {
      const a = ((b + (w % 2) * 0.5 + 0.23 * Math.sin(w * 5 + b * 3)) / boughs) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a)
      const len = r * (0.86 + 0.14 * Math.sin(b * 12.9 + w * 4.1)), half = len * 0.36
      const root = [0, y + 0.05, 0], tip = [c * len, y - droop, s * len]
      const l = [c * len * 0.62 - s * half, y - droop * 0.75, s * len * 0.62 + c * half], q = [c * len * 0.62 + s * half, y - droop * 0.75, s * len * 0.62 - c * half]
      const up = [c * 0.45, 0.9, s * 0.45], edgeL = [c * 0.7 - s * 0.6, 0.45, s * 0.7 + c * 0.6], edgeQ = [c * 0.7 + s * 0.6, 0.45, s * 0.7 - c * 0.6]
      tri(root, l, tip, [up, edgeL, up]); tri(root, tip, q, [up, up, edgeQ])
    }
  }
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2, b = ((k + 1) / 6) * Math.PI * 2, R = 0.30
    tri([Math.cos(a) * R, 0.04, Math.sin(a) * R], [0, 0.97, 0], [Math.cos(b) * R, 0.04, Math.sin(b) * R], [[Math.cos(a), 0.25, Math.sin(a)], [0, 1, 0], [Math.cos(b), 0.25, Math.sin(b)]])
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  return g
}

function hash(i: number, j: number): number {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
