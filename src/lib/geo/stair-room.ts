// ─── stair-room ───────────────────────────────────────────────────────────────
// How wide a stair may be where it stands.
//
// A stair is mapped as a line and its width is nearly always a guess. In an old
// quarter the guess meets a wall on one side and an escalator on the other: the
// three are drawn as lines a metre or two apart, and at their common foot often
// share a node. Ribbons of a fixed width ran through the facades and through
// each other.
//
// So each side is cut back, station by station, to what is really there: the
// nearest wall, and half way (by their widths) to the next flight. Pure.

export interface P2 { x: number; y: number }
export interface RoomRun { line: P2[]; halfM: number }
/** Centre and both edges, station by station. */
export interface FittedRun { centre: P2[]; left: P2[]; right: P2[] }

const STATION_M = 2.5
/** Kept free beside a wall and between two flights for what stands there. */
const WALL_GAP_M = 0.3
const FLIGHT_GAP_M = 0.22
/** How fast a side may come back out past the end of a wall, metres per metre: from
 *  one station to the next it uses up the gap kept beside the wall, no more. */
const FLARE = 0.12
/** Narrower than this it is not a stair any more, whatever is beside it. */
const MIN_WIDTH_M = 0.9

const segments = (line: ReadonlyArray<P2>): Array<[P2, P2]> => line.slice(1).map((p, i) => [line[i], p])

/** Metres from `o` along unit `(dx, dy)` to the segment, or Infinity. */
function hit(o: P2, dx: number, dy: number, a: P2, b: P2): number {
  const ex = b.x - a.x, ey = b.y - a.y
  const d = dx * ey - dy * ex
  if (Math.abs(d) < 1e-9) return Infinity
  const t = ((a.x - o.x) * ey - (a.y - o.y) * ex) / d
  const u = ((a.x - o.x) * dy - (a.y - o.y) * dx) / d
  return t >= 0 && u >= 0 && u <= 1 ? t : Infinity
}

const box = (line: ReadonlyArray<P2>, by: number): [number, number, number, number] => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const p of line) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y) }
  return [x0 - by, y0 - by, x1 + by, y1 + by]
}
const meet = (a: number[], b: number[]): boolean => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3]

/**
 * Fit run `i` between its neighbours in `runs` and the `walls` (closed or open
 * rings). `others` are the bounding boxes, passed in so that a city of stairs
 * computes them once: see `roomBoxes`.
 */
export function fitRun(
  i: number, runs: ReadonlyArray<RoomRun>, runBoxes: ReadonlyArray<number[]>,
  walls: ReadonlyArray<ReadonlyArray<P2>>, wallBoxes: ReadonlyArray<number[]>,
): FittedRun {
  const run = runs[i], w = run.halfM
  const near = box(run.line, w * 2 + 1)
  const beside: Array<{ segs: Array<[P2, P2]>; share: number }> = []
  runs.forEach((o, j) => {
    if (j !== i && meet(near, runBoxes[j])) beside.push({ segs: segments(o.line), share: w / (w + o.halfM) })
  })
  const wall = walls.filter((_, j) => meet(near, wallBoxes[j])).flatMap(segments)
  const out: FittedRun = { centre: [], left: [], right: [] }

  const segs = segments(run.line).filter(([a, b]) => Math.hypot(b.x - a.x, b.y - a.y) > 1e-6)
  const heading = segs.map(([a, b]) => Math.atan2(b.y - a.y, b.x - a.x))
  const stations: Array<{ p: P2; nx: number; ny: number; l: number; r: number; mitre: number }> = []
  const put = (p: P2, angle: number, mitre: number): void => {
    const nx = -Math.sin(angle), ny = Math.cos(angle)
    const reach = (sign: 1 | -1): number => {
      let r = w
      for (const [a, b] of wall) {
        const t = hit(p, nx * sign, ny * sign, a, b)
        // A wall this close to the line is one the stair was drawn along, or
        // through: it says nothing about the width.
        if (t > 0.35) r = Math.min(r, t - WALL_GAP_M)
      }
      for (const o of beside) for (const [a, b] of o.segs) {
        const t = hit(p, nx * sign, ny * sign, a, b)
        if (t < 2 * w + 1) r = Math.min(r, Math.max(t * o.share - FLIGHT_GAP_M, -w))
      }
      return r
    }
    let l = reach(1), r = reach(-1)
    // Squeezed on one side, a stair moves over rather than vanish.
    const lack = MIN_WIDTH_M - (l + r)
    if (lack > 0) { if (l > r) l += lack; else if (r > l) r += lack; else { l += lack / 2; r += lack / 2 } }
    stations.push({ p, nx, ny, l, r, mitre })
  }
  segs.forEach(([a, b], k) => {
    if (k === 0) put(a, heading[0], 1)
    const n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / STATION_M))
    for (let q = 1; q < n; q++) put({ x: a.x + ((b.x - a.x) * q) / n, y: a.y + ((b.y - a.y) * q) / n }, heading[k], 1)
    if (k === segs.length - 1) { put(b, heading[k], 1); return }
    const turn = Math.atan2(Math.sin(heading[k + 1] - heading[k]), Math.cos(heading[k + 1] - heading[k]))
    put(b, heading[k] + turn / 2, Math.min(2, 1 / Math.max(0.5, Math.cos(turn / 2))))
  })
  // A stair that sprang to its full width a step past the last house went
  // through the corner of it, and through the balustrade beside it.
  const eased = stations.map(({ l, r }) => ({ l, r }))
  for (const dir of [1, -1]) for (let i = dir > 0 ? 1 : stations.length - 2; i >= 0 && i < stations.length; i += dir) {
    const q = eased[i - dir], a = stations[i].p, b = stations[i - dir].p
    const more = Math.hypot(a.x - b.x, a.y - b.y) * FLARE
    eased[i] = { l: Math.min(eased[i].l, q.l + more), r: Math.min(eased[i].r, q.r + more) }
  }
  stations.forEach(({ p, nx, ny, mitre, l, r }, i) => {
    const e = eased[i].l + eased[i].r >= MIN_WIDTH_M - 1e-9 ? eased[i] : { l, r }
    const L = e.l * mitre, R = e.r * mitre
    out.left.push({ x: p.x + nx * L, y: p.y + ny * L })
    out.right.push({ x: p.x - nx * R, y: p.y - ny * R })
    out.centre.push({ x: p.x + (nx * (L - R)) / 2, y: p.y + (ny * (L - R)) / 2 })
  })
  return out
}

export const roomBoxes = (lines: ReadonlyArray<ReadonlyArray<P2>>): number[][] => lines.map((l) => box(l, 0))
