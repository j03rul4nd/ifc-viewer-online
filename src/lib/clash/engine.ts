// ─── clash engine ─────────────────────────────────────────────────────────────
// Runs one or more tests (set A against set B) over elements given as triangle
// soups in scene space. Pure: the worker and the tests call it the same way.
//
//   broad phase  sort-and-sweep of element boxes along their widest axis,
//                boxes grown by the test's tolerance;
//   narrow phase per-element BVHs (built once, cached across tests):
//                hard      → triangles interpenetrate, or one element sits
//                            wholly inside the other; the overlap depth must
//                            reach the tolerance (so 1 mm brushes are dropped);
//                clearance → closest distance below the tolerance.

import { DUPLICATE_TEST } from './quality'
import { buildBvh, bvhDistance, bvhIntersect, pointInside, type ItemBvh, type V3 } from './geometry'

export type ClashKind = 'hard' | 'clearance'

export interface EngineTest {
  id: string
  kind: ClashKind
  /** hard: minimum overlap to report (m); clearance: required gap (m). */
  tolerance: number
  /** Element indexes in set A and in set B (may overlap: "all against all"). */
  a: ArrayLike<number>
  b: ArrayLike<number>
  /** Skip pairs from the same model (a discipline against itself is usually noise). */
  skipSameModel?: boolean
}

export interface EngineInput {
  /** All triangles back to back (xyz × 3 per triangle). */
  positions: Float32Array
  /** Element i owns floats [offsets[i], offsets[i+1]). Length = items + 1. */
  offsets: Uint32Array | number[]
  /** Model index per element (for skipSameModel). */
  modelIndex: Uint16Array | number[]
  /** Assembly group per element (-1 = none): pairs in one group are never tested. */
  group?: Int32Array | number[]
  /** Class id per element: enables the duplicate-element pass. */
  classIndex?: Int32Array | number[]
  /** Elements to scan for duplicates (any discipline). */
  duplicates?: ArrayLike<number>
  tests: EngineTest[]
}

export interface EngineClash {
  test: string
  a: number
  b: number
  kind: ClashKind
  /** Clearance: closest distance. Hard: 0. */
  distance: number
  /** Hard: overlap depth estimate along the thinnest box axis. */
  depth: number
  point: V3
}

export interface EngineProgress { test: string; done: number; total: number }

/** Element boxes (6 floats each) from the soup. Empty elements get an inverted box. */
export function elementBoxes(positions: Float32Array, offsets: ArrayLike<number>): Float32Array {
  const n = offsets.length - 1
  const out = new Float32Array(n * 6)
  for (let i = 0; i < n; i++) {
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity
    for (let k = offsets[i]; k < offsets[i + 1]; k += 3) {
      const x = positions[k], y = positions[k + 1], z = positions[k + 2]
      if (x < x0) x0 = x; if (x > x1) x1 = x
      if (y < y0) y0 = y; if (y > y1) y1 = y
      if (z < z0) z0 = z; if (z > z1) z1 = z
    }
    out.set([x0, y0, z0, x1, y1, z1], i * 6)
  }
  return out
}

/**
 * Static box tree over element boxes (median split on the widest axis).
 * Leaves hold up to 4 elements. Built once per side, queried per element.
 */
export interface BoxTree { nodes: Float32Array; meta: Int32Array; items: Int32Array }

export function buildBoxTree(boxes: Float32Array, items: number[]): BoxTree {
  const ids = Int32Array.from(items.filter((i) => boxes[i * 6] <= boxes[i * 6 + 3]))
  const nodes: number[] = []
  const meta: number[] = [] // per node: left child (or -1 leaf), right child / start, count
  const build = (lo: number, hi: number): number => {
    const id = meta.length / 3
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity
    for (let k = lo; k < hi; k++) {
      const b = ids[k] * 6
      x0 = Math.min(x0, boxes[b]); y0 = Math.min(y0, boxes[b + 1]); z0 = Math.min(z0, boxes[b + 2])
      x1 = Math.max(x1, boxes[b + 3]); y1 = Math.max(y1, boxes[b + 4]); z1 = Math.max(z1, boxes[b + 5])
    }
    nodes.push(x0, y0, z0, x1, y1, z1)
    meta.push(-1, lo, hi - lo)
    if (hi - lo <= 4) return id
    const ext = [x1 - x0, y1 - y0, z1 - z0]
    const axis = ext[0] >= ext[1] && ext[0] >= ext[2] ? 0 : ext[1] >= ext[2] ? 1 : 2
    const sub = Array.from(ids.subarray(lo, hi)).sort((p, q) => (boxes[p * 6 + axis] + boxes[p * 6 + 3 + axis]) - (boxes[q * 6 + axis] + boxes[q * 6 + 3 + axis]))
    ids.set(sub, lo)
    const mid = (lo + hi) >> 1
    const l = build(lo, mid)
    const r = build(mid, hi)
    meta[id * 3] = l; meta[id * 3 + 1] = r
    return id
  }
  if (ids.length) build(0, ids.length)
  return { nodes: Float32Array.from(nodes), meta: Int32Array.from(meta), items: ids }
}

/** Elements of the tree whose boxes come within `grow` of box i. */
export function queryBoxTree(t: BoxTree, boxes: Float32Array, i: number, grow: number, out: number[]): void {
  if (!t.items.length) return
  const b = i * 6
  const stack = [0]
  while (stack.length) {
    const n = stack.pop()!
    const o = n * 6
    if (t.nodes[o] > boxes[b + 3] + grow || t.nodes[o + 3] < boxes[b] - grow
      || t.nodes[o + 1] > boxes[b + 4] + grow || t.nodes[o + 4] < boxes[b + 1] - grow
      || t.nodes[o + 2] > boxes[b + 5] + grow || t.nodes[o + 5] < boxes[b + 2] - grow) continue
    const left = t.meta[n * 3]
    if (left >= 0) { stack.push(left, t.meta[n * 3 + 1]); continue }
    const start = t.meta[n * 3 + 1], count = t.meta[n * 3 + 2]
    for (let k = start; k < start + count; k++) {
      const j = t.items[k], c = j * 6
      if (boxes[c] > boxes[b + 3] + grow || boxes[b] > boxes[c + 3] + grow
        || boxes[c + 1] > boxes[b + 4] + grow || boxes[b + 1] > boxes[c + 4] + grow
        || boxes[c + 2] > boxes[b + 5] + grow || boxes[b + 2] > boxes[c + 5] + grow) continue
      out.push(j)
    }
  }
}

/** Candidate pairs [a, b] whose boxes come within `grow` of each other (BVH over set B). */
export function broadPhase(boxes: Float32Array, a: ArrayLike<number>, b: ArrayLike<number>, grow: number): Array<[number, number]> {
  const tree = buildBoxTree(boxes, Array.from(b))
  const inB = new Set(Array.from(b))
  const n = boxes.length / 6
  const seen = new Set<number>()
  const out: Array<[number, number]> = []
  const hits: number[] = []
  for (const i of Array.from(a)) {
    if (boxes[i * 6] > boxes[i * 6 + 3]) continue
    hits.length = 0
    queryBoxTree(tree, boxes, i, grow, hits)
    for (const j of hits) {
      if (j === i) continue
      // An element in both sets meets its partner twice: keep the first.
      if (inB.has(i)) {
        const key = Math.min(i, j) * n + Math.max(i, j)
        if (seen.has(key)) continue
        seen.add(key)
      }
      out.push([i, j])
    }
  }
  return out
}

/**
 * Duplicate elements: same class, boxes equal within `tol` on every side and
 * about the same triangle count (a copy pasted twice, a wall exported by two
 * trades). Hashing the rounded min corner keeps it linear.
 */
export function findDuplicates(boxes: Float32Array, offsets: ArrayLike<number>, classIndex: ArrayLike<number>, candidates: ArrayLike<number>, tol = 0.01): Array<[number, number]> {
  const cell = Math.max(tol * 4, 0.02)
  const grid = new Map<string, number[]>()
  const out: Array<[number, number]> = []
  for (const i of Array.from(candidates)) {
    const o = i * 6
    if (boxes[o] > boxes[o + 3]) continue
    const kx = Math.round(boxes[o] / cell), ky = Math.round(boxes[o + 1] / cell), kz = Math.round(boxes[o + 2] / cell)
    const tris = (offsets[i + 1] - offsets[i]) / 9
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
      for (const j of grid.get(`${classIndex[i]}:${kx + dx},${ky + dy},${kz + dz}`) ?? []) {
        let same = true
        for (let k = 0; k < 6 && same; k++) if (Math.abs(boxes[o + k] - boxes[j * 6 + k]) > tol) same = false
        if (!same) continue
        const tj = (offsets[j + 1] - offsets[j]) / 9
        if (Math.abs(tris - tj) > Math.max(2, 0.1 * Math.max(tris, tj))) continue
        out.push([j, i])
      }
    }
    const key = `${classIndex[i]}:${kx},${ky},${kz}`
    const l = grid.get(key)
    if (l) l.push(i); else grid.set(key, [i])
  }
  return out
}

/** Overlap depth of two boxes along their thinnest overlapping axis. */
function boxDepth(boxes: Float32Array, i: number, j: number): number {
  let d = Infinity
  for (let k = 0; k < 3; k++) {
    const o = Math.min(boxes[i * 6 + 3 + k], boxes[j * 6 + 3 + k]) - Math.max(boxes[i * 6 + k], boxes[j * 6 + k])
    d = Math.min(d, o)
  }
  return Math.max(0, d)
}

const contains = (boxes: Float32Array, outer: number, inner: number) => {
  for (let k = 0; k < 3; k++) {
    if (boxes[inner * 6 + k] < boxes[outer * 6 + k] || boxes[inner * 6 + 3 + k] > boxes[outer * 6 + 3 + k]) return false
  }
  return true
}

export function runClashTests(input: EngineInput, onProgress?: (p: EngineProgress) => void): EngineClash[] {
  const { positions, offsets, modelIndex, group } = input
  const boxes = elementBoxes(positions, offsets)
  const bvhs = new Map<number, ItemBvh>()
  const bvh = (i: number) => {
    let t = bvhs.get(i)
    if (!t) { t = buildBvh(positions.subarray(offsets[i], offsets[i + 1])); bvhs.set(i, t) }
    return t
  }
  const out: EngineClash[] = []
  if (input.classIndex && input.duplicates && input.duplicates.length) {
    const dups = findDuplicates(boxes, offsets, input.classIndex, input.duplicates)
    for (const [i, j] of dups) {
      const b = i * 6
      out.push({ test: DUPLICATE_TEST, a: i, b: j, kind: 'hard', distance: 0, depth: Math.min(boxes[b + 3] - boxes[b], boxes[b + 4] - boxes[b + 1], boxes[b + 5] - boxes[b + 2]), point: [(boxes[b] + boxes[b + 3]) / 2, (boxes[b + 1] + boxes[b + 4]) / 2, (boxes[b + 2] + boxes[b + 5]) / 2] })
    }
    onProgress?.({ test: DUPLICATE_TEST, done: 1, total: 1 })
  }
  for (const test of input.tests) {
    const tol = Math.max(0, test.tolerance)
    const pairs = broadPhase(boxes, test.a, test.b, test.kind === 'clearance' ? tol : 0)
    const step = Math.max(1, Math.floor(pairs.length / 50))
    pairs.forEach(([i, j], n) => {
      if (n % step === 0) onProgress?.({ test: test.id, done: n, total: pairs.length })
      if (test.skipSameModel && modelIndex[i] === modelIndex[j]) return
      if (group && group[i] >= 0 && group[i] === group[j]) return
      if (test.kind === 'hard') {
        const depth = boxDepth(boxes, i, j)
        if (depth < Math.max(tol, 1e-4)) return
        let point = bvhIntersect(bvh(i), bvh(j))
        if (!point) {
          // No faces cross. Still a clash when the two share volume: the
          // middle of their box overlap lies inside both (flush duplicates,
          // a wall laid over another of the same height and thickness)…
          const c: V3 = [0, 0, 0]
          for (let k = 0; k < 3; k++) c[k] = (Math.max(boxes[i * 6 + k], boxes[j * 6 + k]) + Math.min(boxes[i * 6 + 3 + k], boxes[j * 6 + 3 + k])) / 2
          if (pointInside(bvh(i), c[0], c[1], c[2]) && pointInside(bvh(j), c[0], c[1], c[2])) point = c
          else {
            // …or one element sits entirely inside the other.
            const inner = contains(boxes, j, i) ? i : contains(boxes, i, j) ? j : -1
            if (inner < 0) return
            const host = inner === i ? j : i
            const p = positions.subarray(offsets[inner], offsets[inner] + 3)
            if (!pointInside(bvh(host), p[0], p[1], p[2])) return
            const b = inner * 6
            point = [(boxes[b] + boxes[b + 3]) / 2, (boxes[b + 1] + boxes[b + 4]) / 2, (boxes[b + 2] + boxes[b + 5]) / 2]
          }
        }
        out.push({ test: test.id, a: i, b: j, kind: 'hard', distance: 0, depth, point })
      } else {
        const r = bvhDistance(bvh(i), bvh(j), tol)
        if (!r) return
        out.push({ test: test.id, a: i, b: j, kind: 'clearance', distance: r.distance, depth: 0, point: r.point })
      }
    })
    onProgress?.({ test: test.id, done: pairs.length, total: pairs.length })
  }
  return out
}
