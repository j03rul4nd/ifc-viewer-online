// ─── ground-near ──────────────────────────────────────────────────────────────
// The ground of the district, finer than the relief around it, where it needs it.
//
// The patch is one grid of 385² vertices, 14 m apart where the elevation source
// stops at zoom 14 (Barcelona, Japan). A street is 6 m wide: graded on that
// grid, its level was read back through triangles twice its width, so the
// carriageway folded wherever one of them crossed it, and the bank beside it
// was a cell of slope that came up through the pavement.
//
// So every cell of the patch in the district whose shape the coarse grid cannot
// show is split n × n. The heights fill the whole square, and a cell that is not
// split holds its own two flat triangles: one array answers for all of it, and
// what is laid on the ground cannot tell where one ends and the other starts.
//
// Pure: no three, no fetch.

import { runToEnd, type Steps } from './steps'

/** Finest spacing of the split cells, metres: about a pavement's width. */
export const NEAR_SPACING_M = 3.6
/** A cell a street reaches is split when the ground leaves its triangles by this, metres. */
const GRADED_TOL_M = 0.04
/** And open ground, where only the outline of the hill can show it. */
const OPEN_TOL_M = 0.3

export interface NearGround {
  /** First column and row of the patch's cells it covers, and how many. */
  col: number
  row: number
  cols: number
  rows: number
  /** Pieces per side of a split cell. */
  n: number
  /** Heights, metres, (cols·n + 1) per row, row 0 at the north. */
  heights: Float32Array
  /** One per cell, by row: whether it is split. */
  split: Uint8Array
  /** One per piece of a cell, (cols·n) per row: 1 where a correction reaches it or a piece beside it. */
  reached?: Uint8Array
}

/** Pieces a patch's cell is split into, or 1 when it is fine enough as it is. */
export const nearSplit = (spacingM: number, finestM = NEAR_SPACING_M): number =>
  Math.min(4, Math.max(1, Math.round(spacingM / finestM)))

/** Height inside one cell on its own two triangles, u east and v south. */
const onCell = (a: number, b: number, c: number, d: number, u: number, v: number): number =>
  (u + v <= 1 ? a + u * (d - a) + v * (b - a) : c + (1 - u) * (b - c) + (1 - v) * (d - c))

/** Curve through four even samples, at `t` between the middle two. */
const curve = (p: number, q: number, r: number, s: number, t: number): number =>
  q + 0.5 * t * (r - p + t * (2 * p - 5 * q + 4 * r - s + t * (3 * (q - r) + s - p)))

/** A field of a grid of `grid`² cells on smooth curves, at a position in cells. */
export function curveAt(at: (index: number) => number, grid: number, gx: number, gy: number): number {
  const x = Math.min(grid, Math.max(0, gx)), y = Math.min(grid, Math.max(0, gy))
  const i = Math.min(grid - 1, Math.floor(x)), j = Math.min(grid - 1, Math.floor(y))
  const p = (c: number, r: number): number => at(Math.min(grid, Math.max(0, r)) * (grid + 1) + Math.min(grid, Math.max(0, c)))
  const row = (r: number): number => curve(p(i - 1, r), p(i, r), p(i + 1, r), p(i + 2, r), x - i)
  return curve(row(j - 1), row(j), row(j + 1), row(j + 2), y - j)
}

/**
 * `curveAt` for many points asked one after another, most of them in the same cell: its sixteen
 * samples are kept. The same answer to the last bit. `state` is anything that changes when the
 * field does.
 */
export function curveReader(at: (index: number) => number, grid: number): (gx: number, gy: number, state: number) => number {
  const z = new Float64Array(16)
  let ci = -1, cj = -1, was = NaN
  const verts = grid + 1, last = (k: number): number => (k < 0 ? 0 : k > grid ? grid : k)
  return (gx, gy, state) => {
    const x = Math.min(grid, Math.max(0, gx)), y = Math.min(grid, Math.max(0, gy))
    const i = Math.min(grid - 1, Math.floor(x)), j = Math.min(grid - 1, Math.floor(y))
    if (i !== ci || j !== cj || state !== was) {
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) z[r * 4 + c] = at(last(j - 1 + r) * verts + last(i - 1 + c))
      ci = i; cj = j; was = state
    }
    const u = x - i, v = y - j
    return curve(curve(z[0], z[1], z[2], z[3], u), curve(z[4], z[5], z[6], z[7], u), curve(z[8], z[9], z[10], z[11], u), curve(z[12], z[13], z[14], z[15], u), v)
  }
}

export interface NearOptions {
  /** Cells per side of the patch and its heights as drawn, (grid + 1)² of them. */
  grid: number
  drawn: ArrayLike<number>
  /** The ground before any correction, at a vertex of the patch. */
  measured: (index: number) => number
  /** The correction, at a position in cells from the patch's north-west corner. */
  correct: (gx: number, gy: number, measuredM: number) => number
  col: number
  row: number
  cols: number
  rows: number
  n: number
  /**
   * Points the ground must stay under, in the same cells: the asphalt. Where two
   * streets run one above the other a cell of slope is wider than the wall
   * between them, and the ground came up through the lower one.
   */
  under?: ((visit: (gx: number, gy: number, maxM: number) => void) => Steps<void>) | null
}

/** Times the ground is pushed down under the asphalt: each triangle shares its corners. */
const UNDER_PASSES = 5

export function refineGround(o: NearOptions): NearGround | null {
  return runToEnd(refineSteps(o))
}

/** `refineGround`, handing the main thread back as it goes (see steps). */
export function* refineSteps(o: NearOptions): Steps<NearGround | null> {
  const { grid, n, cols, rows } = o
  if (n < 2 || cols < 3 || rows < 3) return null
  const verts = grid + 1, W = cols * n + 1, H = rows * n + 1
  const heights = new Float32Array(W * H)
  const touched = new Uint8Array(W * H)
  const at = (i: number, j: number): number =>
    o.measured(Math.min(grid, Math.max(0, j)) * verts + Math.min(grid, Math.max(0, i)))
  for (let y = 0; y < H; y++) {
    yield
    const cj = Math.min(rows - 1, Math.floor(y / n)), v = y / n - cj, j = o.row + cj
    for (let cx = 0; cx < cols; cx++) {
      const i = o.col + cx
      // The four rows of samples about this cell, carried down to `v` once.
      const line = [i - 1, i, i + 1, i + 2].map((k) => (v === 0 ? at(k, j) : curve(at(k, j - 1), at(k, j), at(k, j + 1), at(k, j + 2), v)))
      for (let s = 0; s < (cx === cols - 1 ? n + 1 : n); s++) {
        const u = s / n, k = y * W + cx * n + s
        const m = s === 0 ? line[1] : curve(line[0], line[1], line[2], line[3], u)
        const h = o.correct(i + u, j + v, m)
        heights[k] = h
        if (h !== m) touched[k] = 1
      }
    }
  }
  yield
  const reached = new Uint8Array((W - 1) * (H - 1))
  for (let k = 0; k < touched.length; k++) if (touched[k]) {
    const x = k % W, y = (k - x) / W
    for (let b = Math.max(0, y - 2); b <= Math.min(H - 2, y + 1); b++) for (let a = Math.max(0, x - 2); a <= Math.min(W - 2, x + 1); a++) reached[b * (W - 1) + a] = 1
  }
  yield
  const split = new Uint8Array(cols * rows)
  let any = false
  const each = (cx: number, cy: number, f: (k: number, z: number) => void): void => {
    const g = (o.row + cy) * verts + o.col + cx
    const a = o.drawn[g], b = o.drawn[g + verts], c = o.drawn[g + verts + 1], d = o.drawn[g + 1]
    for (let v = 0; v <= n; v++) for (let u = 0; u <= n; u++) {
      f((cy * n + v) * W + cx * n + u, onCell(a, b, c, d, u / n, v / n))
    }
  }
  // Its outermost cells stay whole, so its edge is the patch's own.
  for (let cy = 1; cy < rows - 1; cy++, yield) for (let cx = 1; cx < cols - 1; cx++) {
    let off = 0, graded = false
    each(cx, cy, (k, z) => { off = Math.max(off, Math.abs(heights[k] - z)); if (touched[k]) graded = true })
    if (off > (graded ? GRADED_TOL_M : OPEN_TOL_M)) { split[cy * cols + cx] = 1; any = true }
  }
  if (!any) return null
  const held = (k: number): boolean => {
    const x = k % W, y = Math.floor(k / W)
    if (x % n && y % n) return false
    for (const cy of y % n ? [Math.floor(y / n)] : [y / n - 1, y / n]) for (const cx of x % n ? [Math.floor(x / n)] : [x / n - 1, x / n]) {
      if (cx < 0 || cy < 0 || cx >= cols || cy >= rows || !split[cy * cols + cx]) return true
    }
    return false
  }
  // Whole cells last: an edge between the two is the whole one's straight line.
  for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) {
    if (!split[cy * cols + cx]) each(cx, cy, (k, z) => { heights[k] = z })
  }
  yield
  if (o.under) {
    /** The points some corner about them stands above: x, y in pieces and the level. */
    const near: number[] = []
    yield* o.under((gx, gy, maxM) => {
      const x = (gx - o.col) * n, y = (gy - o.row) * n
      if (!(x > 0 && y > 0 && x < W - 1 && y < H - 1)) return
      const i = Math.floor(x), j = Math.floor(y), k = j * W + i
      if (Math.max(heights[k], heights[k + 1], heights[k + W], heights[k + W + 1]) <= maxM + 0.02) return
      if (split[Math.floor(j / n) * cols + Math.floor(i / n)]) near.push(x, y, maxM)
    })
    for (let pass = 0; pass < UNDER_PASSES; pass++, yield) for (let q = 0; q < near.length; q += 3) {
      const maxM = near[q + 2], i = Math.floor(near[q]), j = Math.floor(near[q + 1]), u = near[q] - i, v = near[q + 1] - j
      const k = j * W + i, low = u + v <= 1
      const at = [low ? k : k + W + 1, k + W, k + 1], w = [Math.abs(1 - u - v), low ? v : 1 - u, low ? u : 1 - v]
      const over = heights[at[0]] * w[0] + heights[at[1]] * w[1] + heights[at[2]] * w[2] - maxM
      if (over <= 0.02) continue
      // Only corners that stand above it, and none a whole cell also hangs from.
      let sum = 0
      for (let c = 0; c < 3; c++) {
        if (heights[at[c]] <= maxM || held(at[c])) w[c] = 0
        sum += w[c] * w[c]
      }
      if (sum < 1e-6) continue
      for (let c = 0; c < 3; c++) if (w[c] > 0) heights[at[c]] = Math.max(maxM - 0.5, heights[at[c]] - (over * w[c]) / sum)
    }
  }
  return { col: o.col, row: o.row, cols, rows, n, heights, split, reached }
}

/** Height on the drawn triangles at a position in cells, or null outside the square. */
export function nearHeightM(near: NearGround, gx: number, gy: number, smooth = false): number | null {
  const x = (gx - near.col) * near.n, y = (gy - near.row) * near.n
  const w = near.cols * near.n, h = near.rows * near.n
  if (!(x >= 0 && y >= 0 && x <= w && y <= h)) return null
  const i = Math.min(w - 1, Math.floor(x)), j = Math.min(h - 1, Math.floor(y)), u = x - i, v = y - j
  const k = j * (w + 1) + i, z = near.heights
  const a = z[k], b = z[k + w + 1], c = z[k + w + 2], d = z[k + 1]
  return smooth ? (a * (1 - u) + d * u) * (1 - v) + (b * (1 - u) + c * u) * v : onCell(a, b, c, d, u, v)
}

/** Whether no correction comes near a position in cells: the drawn ground is then all there is to say. */
export function untouched(near: NearGround, gx: number, gy: number): boolean {
  const { reached, n } = near
  if (!reached) return false
  const x = Math.floor((gx - near.col) * n), y = Math.floor((gy - near.row) * n), w = near.cols * n
  return x >= 0 && y >= 0 && x < w && y < near.rows * n && reached[y * w + x] === 0
}

export const isSplit = (near: NearGround, cx: number, cy: number): boolean => {
  const i = cx - near.col, j = cy - near.row
  return i >= 0 && j >= 0 && i < near.cols && j < near.rows && near.split[j * near.cols + i] === 1
}

export interface NearMesh {
  /** The heights' index of each vertex. */
  vertex: Uint32Array
  index: Uint32Array
  /** One per cell: drawn here, so the patch's own mesh leaves it out. */
  own: Uint8Array
  /** One per vertex: on a cell that is not split, where the patch's own light goes on. */
  rim: Uint8Array
}

/**
 * The split cells as triangles, and the whole ones beside them as a fan that
 * takes in every corner of their neighbour's edge: the seam shares its vertices,
 * so no light can come through it.
 */
export function nearMesh(near: NearGround): NearMesh {
  return runToEnd(nearMeshSteps(near))
}

export function* nearMeshSteps(near: NearGround): Steps<NearMesh> {
  const { cols, rows, n, split } = near, W = cols * n + 1
  const id = new Int32Array(near.heights.length).fill(-1)
  const vertex: number[] = [], index: number[] = [], rim: number[] = []
  const own = new Uint8Array(cols * rows)
  const is = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < cols && y < rows && split[y * cols + x] === 1
  const put = (k: number): number => {
    if (id[k] < 0) { id[k] = vertex.length; vertex.push(k); rim.push(0) }
    return id[k]
  }
  for (let cy = 0; cy < rows; cy++, yield) for (let cx = 0; cx < cols; cx++) {
    const o = cy * n * W + cx * n
    if (is(cx, cy)) {
      own[cy * cols + cx] = 1
      for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) {
        const a = put(o + v * W + u), b = put(o + (v + 1) * W + u), c = put(o + (v + 1) * W + u + 1), d = put(o + v * W + u + 1)
        index.push(a, b, d, b, c, d)
      }
      continue
    }
    const N = is(cx, cy - 1), S = is(cx, cy + 1), E = is(cx + 1, cy), Wst = is(cx - 1, cy)
    if (!N && !S && !E && !Wst) continue
    own[cy * cols + cx] = 1
    const leg = (from: number, step: number, fine: boolean): number[] =>
      (fine ? Array.from({ length: n + 1 }, (_, i) => from + step * i) : [from, from + step * n])
    // Half a cell: its square corner with one leg each way, fanned from the ends.
    const half = (p: number[], q: number[]): void => {
      const tri = (a: number, b: number, c: number): void => { index.push(put(a), put(b), put(c)) }
      const far = q[q.length - 1]
      for (let i = 1; i < p.length - 1; i++) tri(p[i], p[i + 1], far)
      for (let i = 0; i < q.length - 1; i++) tri(q[i], p[1], q[i + 1])
      for (const k of [...p, ...q]) rim[id[k]] = 1
    }
    half(leg(o, W, Wst), leg(o, 1, N))
    half(leg(o + n * W + n, -W, E), leg(o + n * W + n, -1, S))
  }
  return { vertex: Uint32Array.from(vertex), index: Uint32Array.from(index), own, rim: Uint8Array.from(rim) }
}
