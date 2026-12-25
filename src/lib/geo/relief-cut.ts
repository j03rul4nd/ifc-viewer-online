// ─── relief-cut ───────────────────────────────────────────────────────────────
// THE TRENCH THE ELEVATION ALREADY HAS, TAKEN OUT OF IT.
//
// A good survey has seen the open cutting of a ring road, and then it is read
// every 7 to 14 m: what was a slot between two walls comes back as a wet
// valley, its bottom too high and its banks spread over the streets beside it.
// Digging the road into that valley dug it twice. And where the road has since
// been covered, or a slab was open on the day of the flight, the valley is a
// ghost: a square with a hole in it.
//
// So the valley is filled to the level of the streets on both sides, and the
// road's own cutting (earthworks) is opened in the whole ground, with its walls
// where they stand. What was measured is not lost: it is the depth of the road
// (road-context).
//
// How it is filled: from the road outwards over the steep flanks until the
// ground goes flat, which is the street, and a skin stretched over what lies
// between. It handles two carriageways, a slip road and a bend with no special
// case, and a street higher on one side than on the other.
//
// Only ever upwards, and only where there is a valley: a road that is low
// because the whole place is low has no flanks, so nothing is filled.
//
// PURE: metres in a local frame. No scene, no map.

import type { Steps } from './steps'

export interface P2 { x: number; y: number }

/** A way whose valley is to be taken out of the ground. */
export interface SunkLine { points: ReadonlyArray<P2>; halfWidthM: number }

export interface ReliefFill {
  /** How much the ground is raised at a point, metres: 0 where it is left as measured. */
  (x: number, y: number): number
  /** Cells raised, and by how much at most: for tests and for the console. */
  cells: number
  deepestM: number
}

/** Side of a cell, metres: finer than the elevation, about a lane. */
const CELL_M = 4
/** The skin starts at least this far from the asphalt, metres. */
const RING_M = 5
/** And at most this far: a wall read every 14 m is spread over less. */
export const FLANK_REACH_M = 28
/** Steeper than this is the flank of a cutting and not the slope of a street. */
export const FLANK_SLOPE = 0.13
/** A valley shallower than this is the noise of the survey, metres. */
const WORTH_M = 1
/** The corrections are read between cells, so they end where they are next to nothing, metres. */
const NOTHING_M = 0.05
const MAX_CELLS = 700 * 700

export function* reliefFillSteps(
  lines: ReadonlyArray<SunkLine>, groundAt: (x: number, y: number) => number,
): Steps<ReliefFill | null> {
  const real = lines.filter((l) => l.points.length > 1)
  if (!real.length) return null
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const l of real) for (const p of l.points) {
    const r = l.halfWidthM + FLANK_REACH_M + 3 * CELL_M
    x0 = Math.min(x0, p.x - r); x1 = Math.max(x1, p.x + r); y0 = Math.min(y0, p.y - r); y1 = Math.max(y1, p.y + r)
  }
  const W = Math.ceil((x1 - x0) / CELL_M) + 1, H = Math.ceil((y1 - y0) / CELL_M) + 1
  if (W * H > MAX_CELLS) return null

  // ── How far each cell is from the asphalt of the nearest sunk way ──────────
  const far = new Float32Array(W * H).fill(Infinity)
  for (const l of real) {
    yield
    const r = l.halfWidthM + FLANK_REACH_M + CELL_M
    for (let i = 1; i < l.points.length; i++) {
      const a = l.points[i - 1], b = l.points[i], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy
      const c0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - r - x0) / CELL_M)), c1 = Math.min(W - 1, Math.ceil((Math.max(a.x, b.x) + r - x0) / CELL_M))
      const r0 = Math.max(0, Math.floor((Math.min(a.y, b.y) - r - y0) / CELL_M)), r1 = Math.min(H - 1, Math.ceil((Math.max(a.y, b.y) + r - y0) / CELL_M))
      for (let j = r0; j <= r1; j++) for (let k = c0; k <= c1; k++) {
        const px = x0 + k * CELL_M - a.x, py = y0 + j * CELL_M - a.y, along = l2 > 0 ? (px * dx + py * dy) / l2 : 0, t = Math.max(0, Math.min(1, along))
        // Past its end the road is up, or another way's: the ground before a mouth stays.
        const past = Math.sqrt(l2) * (i === 1 && along < 0 ? -along : i === l.points.length - 1 && along > 1 ? along - 1 : 0)
        if (past > CELL_M) continue
        const d = Math.hypot(px - dx * t, py - dy * t) - l.halfWidthM
        if (d < far[j * W + k]) far[j * W + k] = d
      }
    }
  }

  // ── Out over the flanks, to where the ground goes flat ─────────────────────
  const h = new Float32Array(W * H).fill(NaN)
  const level = (k: number): number => (Number.isNaN(h[k]) ? h[k] = groundAt(x0 + (k % W) * CELL_M, y0 + Math.floor(k / W) * CELL_M) : h[k])
  /** 1: under the skin. */
  const under = new Uint8Array(W * H)
  let front: number[] = []
  for (let k = 0; k < far.length; k++) if (far[k] <= RING_M) { under[k] = 1; front.push(k) }
  const all = [...front]
  const around = (k: number, visit: (q: number, run: number) => void): void => {
    const x = k % W, y = (k - x) / W
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if ((dx || dy) && x + dx > 0 && y + dy > 0 && x + dx < W - 1 && y + dy < H - 1) visit(k + dy * W + dx, CELL_M * Math.hypot(dx, dy))
    }
  }
  while (front.length) {
    yield
    const next: number[] = []
    for (const k of front) around(k, (q, run) => {
      if (under[q] || !(far[q] <= FLANK_REACH_M) || far[q] < far[k]) return
      if (Math.abs(level(q) - level(k)) < FLANK_SLOPE * run) return
      under[q] = 1
      next.push(q)
      all.push(q)
    })
    front = next
  }

  // ── The skin: every cell the mean of its neighbours, held at its edge ──────
  const skin = new Float32Array(W * H)
  const own = Uint32Array.from(all)
  for (const k of own) {
    around(k, (q) => { if (!under[q]) skin[q] = level(q) })
    skin[k] = level(k)
  }
  // A first guess from the edge inwards, or a wide trench takes for ever to rise.
  const done = Uint8Array.from(under, (u) => (u ? 0 : 1))
  let left = all
  while (left.length) {
    yield
    const at: Array<[number, number]> = [], rest: number[] = []
    for (const k of left) {
      let sum = 0, n = 0
      around(k, (q) => { if (done[q] && (under[q] || !Number.isNaN(h[q]))) { sum += skin[q]; n++ } })
      if (n) at.push([k, sum / n]); else rest.push(k)
    }
    if (!at.length) break
    for (const [k, z] of at) { skin[k] = z; done[k] = 1 }
    left = rest
  }
  for (let pass = 0; pass < 90; pass++) {
    if (pass % 6 === 0) yield
    for (let i = 0; i < own.length; i++) {
      const k = own[pass & 1 ? own.length - 1 - i : i]
      const mean = (skin[k - 1] + skin[k + 1] + skin[k - W] + skin[k + W]) / 4
      skin[k] += 1.6 * (mean - skin[k])
    }
  }

  // ── What of it is a valley ─────────────────────────────────────────────────
  const rise = new Float32Array(W * H)
  for (const k of own) rise[k] = Math.max(0, skin[k] - level(k))
  const seen = new Uint8Array(W * H)
  let cells = 0, deepestM = 0
  for (const seed of own) {
    if (seen[seed] || rise[seed] <= NOTHING_M) continue
    const part = [seed]
    seen[seed] = 1
    let top = 0
    for (let i = 0; i < part.length; i++) {
      top = Math.max(top, rise[part[i]])
      around(part[i], (q) => { if (!seen[q] && rise[q] > NOTHING_M) { seen[q] = 1; part.push(q) } })
    }
    if (top < WORTH_M) for (const k of part) rise[k] = 0
    else { cells += part.length; deepestM = Math.max(deepestM, top) }
  }
  if (!cells) return null
  return Object.assign((x: number, y: number): number => {
    const gx = (x - x0) / CELL_M, gy = (y - y0) / CELL_M, i = Math.floor(gx), j = Math.floor(gy)
    if (i < 0 || j < 0 || i >= W - 1 || j >= H - 1) return 0
    const k = j * W + i, a = rise[k], b = rise[k + 1], c = rise[k + W], d = rise[k + W + 1]
    if (a + b + c + d === 0) return 0
    const u = gx - i, v = gy - j
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v
  }, { cells, deepestM })
}
