// ─── ramp-approach ────────────────────────────────────────────────────────────
// THE GROUND BESIDE A RAMP BELONGS TO THE STREET, UP TO THE RAMP'S WALL.
//
// A road going down to a tunnel is tagged as lying on the ground until its
// mouth, so the grading (terrain-grading) benched the ground for it like for
// any street, and the raster, which has seen the real cutting and smeared it,
// told it to go down. Where the ramp runs beside a street the two benches
// blended, and the pavement between them sagged into the wall like wet cloth.
//
// In a town a ramp has a wall, and the pavement goes on level to its top. So
// the last stretch of such a ramp gives up its say over the ground, and the
// strip from the street to the ramp's far edge takes the street's level. The
// ramp loses nothing: its descent is laid out from the mouth (sunk-ways), and
// the ground is opened over it.
//
// Only beside a street. A ramp on its own in open country keeps its slopes.
//
// PURE: metres in, metres out.

export interface P2 { x: number; y: number }

export interface ApproachWay {
  points: ReadonlyArray<P2>
  halfWidthM: number
  /** A carriageway: the only kind that has ramps, or owns the ground by one. */
  driven: boolean
}

/** Ground held at the level of one way. */
export interface HeldGround { ring: P2[]; owner: number; reachM: number }

export interface Approaches {
  /** Per way: its points without the stretch that is a ramp beside a street; null when nothing changes. */
  cut: Array<P2[] | null>
  held: HeldGround[]
}

/** How far from its mouth a road counts as the ramp, metres: seven metres down at 9 %, and some. */
const RAMP_M = 100
/** Widest pavement between a street's edge and the ramp's, metres. */
const GAP_M = 14
/** Shorter than this beside a street is a crossing of ways, not company, metres. */
const BESIDE_M = 24
const STEP_M = 6
/** How parallel, as a cosine. */
const PARALLEL = 0.9
/** A street this narrow does not decide the ground, metres of half-width. */
const MIN_HALF_M = 2.4
/** Two ends this near are one node, metres. */
const NODE_M = 0.3
/** Past the ramp's far edge: its wall. */
const WALL_M = 1

export function rampApproaches(ways: ReadonlyArray<ApproachWay>, mouths: ReadonlyArray<P2>): Approaches {
  const cut: Approaches['cut'] = ways.map(() => null), held: HeldGround[] = []
  const isMouth = (p: P2): boolean => mouths.some((m) => Math.hypot(m.x - p.x, m.y - p.y) < NODE_M)
  const ramps = ways.map((w) => w.driven && w.points.length >= 2 && (isMouth(w.points[0]) || isMouth(w.points[w.points.length - 1])))
  ways.forEach((way, i) => {
    if (!ramps[i]) return
    for (const atEnd of [false, true]) {
      const line = atEnd ? [...(cut[i] ?? way.points)].reverse() : [...(cut[i] ?? way.points)]
      if (line.length < 2 || !isMouth(line[0])) continue
      const stations = walk(line)
      let owner = -1, n = 0
      const far: P2[] = [], near: P2[] = []
      let reach = 0
      for (; n < stations.length; n++) {
        const s = stations[n]
        const by = beside(ways, ramps, s, way.halfWidthM, owner)
        if (!by) break
        owner = by.way
        const l = by.d || 1, out = way.halfWidthM + WALL_M
        far.push({ x: s.x + ((s.x - by.x) / l) * out, y: s.y + ((s.y - by.y) / l) * out })
        near.push({ x: by.x, y: by.y })
        reach = Math.max(reach, by.d + out)
      }
      if (n < 2 || stations[n - 1].s < BESIDE_M) continue
      held.push({ ring: [...far, ...near.reverse()], owner, reachM: reach })
      const from = stations[n - 1], rest = [{ x: from.x, y: from.y }, ...line.slice(from.next)]
      const kept = n === stations.length && stations[n - 1].last ? [] : rest
      cut[i] = atEnd ? kept.reverse() : kept
    }
  })
  return { cut, held }
}

interface Station extends P2 { ux: number; uy: number; s: number; next: number; last: boolean }

/** Points along the first `RAMP_M` of a line, no further apart than `STEP_M`. */
function walk(line: ReadonlyArray<P2>): Station[] {
  const out: Station[] = []
  let s = 0
  for (let i = 1; i < line.length && s <= RAMP_M; i++) {
    const a = line[i - 1], b = line[i], len = Math.hypot(b.x - a.x, b.y - a.y)
    if (len < 1e-6) continue
    const n = Math.max(1, Math.ceil(len / STEP_M)), ux = (b.x - a.x) / len, uy = (b.y - a.y) / len
    for (let k = out.length ? 1 : 0; k <= n; k++) {
      const at = s + (len * k) / n
      if (at > RAMP_M) return out
      out.push({ x: a.x + ux * len * (k / n), y: a.y + uy * len * (k / n), ux, uy, s: at, next: i + (k === n ? 1 : 0), last: k === n && i === line.length - 1 })
    }
    s += len
  }
  return out
}

/** The street a station runs beside: the nearest, or the same one as before. */
function beside(
  ways: ReadonlyArray<ApproachWay>, ramps: ReadonlyArray<boolean>, p: Station, half: number, same: number,
): { way: number; x: number; y: number; d: number } | null {
  let best: { way: number; x: number; y: number; d: number } | null = null
  for (let w = 0; w < ways.length; w++) {
    if (same >= 0 ? w !== same : ramps[w] || !ways[w].driven || ways[w].halfWidthM < MIN_HALF_M) continue
    const pts = ways[w].points, most = ways[w].halfWidthM + half + GAP_M
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], dx = pts[i].x - a.x, dy = pts[i].y - a.y, len = Math.hypot(dx, dy)
      if (len < 1e-6 || Math.abs((dx * p.ux + dy * p.uy) / len) < PARALLEL) continue
      const t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (len * len)))
      const x = a.x + dx * t, y = a.y + dy * t, d = Math.hypot(p.x - x, p.y - y)
      // Nearer than side by side it is the same road, about to part.
      if (d > most || d < half + ways[w].halfWidthM * 0.8) continue
      if (!best || d < best.d) best = { way: w, x, y, d }
    }
  }
  return best
}
