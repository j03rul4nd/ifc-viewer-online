// ─── bank-mend ────────────────────────────────────────────────────────────────
// Ground beside a river that the elevation believes to be the river.
//
// Global elevation has water flattened into it, from an outline of its own: a few
// metres to a cell or two away from the mapped one. Between the two lies land that
// is measured at the water's level, and the real height starts one step further in.
// Over a quay that is a cliff of several metres that comes and goes from vertex to
// vertex: teeth all along the shore, and a dip in the street that follows it.
//
// So where the map has land, the elevation has the water's own level, and the ground
// just inland stands well over it, the land takes the height of that ground. It is an
// estimate, and only there: a bank that comes down by itself is left as measured.

/** At the water's level, metres over it at most: water, to the elevation. */
const DROWNED_M = 0.4
/** The ground inland stands at least this over the water: a wall, not a slope into it. */
const STEP_M = 2.5
/** How far from the mapped shore the two outlines may disagree, metres. */
export const BANK_REACH_M = 45

/** A paved promenade stands at least this over the river, metres: nobody lays stone the water covers. */
const PAVED_M = 1.4

export interface BankInput {
  /** Row-major, `verts` a side. */
  heights: ArrayLike<number>
  verts: number
  spacingM: number
  /** Level of the mapped water at a vertex, or null on land. */
  levelAt: (idx: number) => number | null
  /** Land that is low by nature, or water of its own: left alone. */
  lowAt: (idx: number) => boolean
  /** Mapped as a paved area. On low ground the river's step is too small to tell, and this is what is known. */
  pavedAt?: (idx: number) => boolean
}

/** The heights with their banks mended, or null when there is nothing to mend. */
export function mendBanks(input: BankInput): Float32Array | null {
  const { mended, land, level } = mendSteps(input), { pavedAt, lowAt } = input
  if (!pavedAt) return mended
  const paved = land.filter((k) => !lowAt(k) && pavedAt(k))
  if (!paved.length) return mended
  const out = mended ?? Float32Array.from(input.heights), { verts, levelAt } = input
  for (const k of paved) out[k] = Math.max(out[k], level[k] + PAVED_M)
  // Its edge is between two vertices, and what is laid on it reads both: with the river
  // in the outer one the stone dips under the water in every cell. The two rows beyond
  // the edge go on level; the drawn ground is cut to its bed there anyway (water-bed).
  let row = new Set(paved)
  for (let r = 0; r < 2; r++) {
    const next = new Map<number, [sum: number, n: number]>()
    for (const k of row) {
      const i = k % verts, j = (k - i) / verts
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (i + di < 0 || j + dj < 0 || i + di >= verts || j + dj >= verts) continue
        const q = k + dj * verts + di
        if (row.has(q) || levelAt(q) === null) continue
        const s = next.get(q) ?? [0, 0]
        next.set(q, [s[0] + out[k], s[1] + 1])
      }
    }
    for (const [q, [sum, n]] of next) out[q] = Math.max(out[q], sum / n)
    row = new Set(next.keys())
  }
  return out
}

function mendSteps({ heights, verts, spacingM, levelAt, lowAt }: BankInput): { mended: Float32Array | null; land: number[]; level: Float32Array } {
  const n = verts * verts, reach = Math.max(1, Math.round(BANK_REACH_M / spacingM))
  const level = new Float32Array(n).fill(NaN), wet = new Uint8Array(n)
  let front: number[] = []
  for (let k = 0; k < n; k++) { const l = levelAt(k); if (l !== null) { level[k] = l; wet[k] = 1; front.push(k) } }
  if (!front.length) return { mended: null, land: [], level }
  const around = (k: number, visit: (q: number) => void): void => {
    const i = k % verts, j = (k - i) / verts
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if ((di || dj) && i + di >= 0 && j + dj >= 0 && i + di < verts && j + dj < verts) visit(k + dj * verts + di)
    }
  }
  // What the elevation itself has for this water, which need not be the level it is
  // drawn at: a long river is drawn level and measured with its fall.
  for (const k of front) {
    let low = heights[k]
    around(k, (q) => { if (wet[q]) low = Math.min(low, heights[q]) })
    level[k] = Math.max(level[k], low)
  }
  // The land near the shore, with the level of the water it is beside.
  const land: number[] = []
  for (let r = 0; r < reach && front.length; r++) {
    const next: number[] = []
    for (const k of front) around(k, (q) => { if (Number.isNaN(level[q])) { level[q] = level[k]; next.push(q); land.push(q) } })
    front = next
  }
  const drowned = (k: number): boolean => heights[k] <= level[k] + DROWNED_M
  /** 1: not to be believed. */
  const open = new Uint8Array(n)
  let any = false
  for (const k of land) if (drowned(k) && !lowAt(k)) { open[k] = 1; any = true }
  // The vertex between is half of each: it is the height of neither.
  for (const k of land) {
    if (open[k] || lowAt(k)) continue
    let beside = false, top = -Infinity
    around(k, (q) => { if (!Number.isNaN(level[q]) && drowned(q)) beside = true; else if (!wet[q]) top = Math.max(top, heights[q]) })
    if (beside && top > heights[k] + 1 && top - level[k] >= STEP_M) { open[k] = 1; any = true }
  }
  if (!any) return { mended: null, land, level }
  const out = Float32Array.from(heights), filled: number[] = []
  let left = land.filter((k) => open[k])
  for (let r = 0; r < reach + 1 && left.length; r++) {
    const done: Array<[number, number]> = [], rest: number[] = []
    for (const k of left) {
      let sum = 0, c = 0
      around(k, (q) => { if (!open[q] && !wet[q]) { sum += out[q]; c++ } })
      if (!c) rest.push(k)
      else done.push([k, sum / c])
    }
    if (!done.length) break
    for (const [k, h] of done) {
      open[k] = 0
      if (h - level[k] >= STEP_M && h > out[k]) { out[k] = h; filled.push(k) }
    }
    left = rest
  }
  if (!filled.length) return { mended: null, land, level }
  // Along the quay the heights still jump with the vertex they came from.
  for (let pass = 0; pass < 2; pass++) {
    const smooth = filled.map((k) => {
      let sum = out[k] * 2, c = 2
      around(k, (q) => { if (!wet[q] && !open[q]) { sum += out[q]; c++ } })
      return sum / c
    })
    filled.forEach((k, i) => { out[k] = smooth[i] })
  }
  return { mended: out, land, level }
}
