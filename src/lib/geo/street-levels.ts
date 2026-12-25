// ─── street-levels ────────────────────────────────────────────────────────────
// The long profile of every street on the ground, as an engineer would set it.
//
// A street used to take the raster's height under each station, smoothed by two
// passes of three stations with its ends held at the raw value: every bump of
// the elevation data went into the asphalt, and at a junction each arm arrived
// at a height of its own. Here:
//
//   • ways that go on into one another are one LINE, and its level is the curve
//     that stays nearest the ground while bending least (a smoothing spline:
//     what it follows is the hill, what it leaves out is shorter than a block);
//   • lines are settled in order, the widest first. Where a later one runs into
//     an earlier one's carriageway it takes that one's level there, so all arms
//     of a junction reach one surface, and leave it on the same smooth curve;
//   • what runs alongside — the other carriageway, a pavement mapped as its own
//     way, a cycle track — takes the level of the street it lies against.
//
// PURE: metres in a local plane in, levels out.

import { runToEnd, type Steps } from './steps'

export interface StreetPoint { x: number; y: number }

export interface StreetLine {
  points: ReadonlyArray<StreetPoint>
  /** Half the width of the surface itself, metres. */
  halfWidthM: number
}

/** One or more ways end to end, with the level along them. */
export interface LevelledLine {
  /** The ways it is made of, as given. */
  ways: number[]
  points: StreetPoint[]
  /** The way each point came with: the piece that ends at it is as wide as that way. */
  wayOf: number[]
  /** Distance along the line at each point, metres. */
  stationM: number[]
  halfWidthM: number
  /** The level at a distance along the line, metres. */
  at(stationM: number): number
}

/** Distance between two looks at the ground along a street, metres. */
const STEP_M = 3
/**
 * Wavelength below which a rise is not the street's but the data's, metres, by
 * half-width: a road is graded over a block, a park path follows its slope.
 */
const cutoffM = (half: number): number => (half >= 2.4 ? 75 : half >= 1.6 ? 50 : 26)
/** What a tie to another street weighs against the ground. */
const TIE = 1e6
/** Between two edges this near, metres, two ways are one surface… */
const BESIDE_M = 3
/** Half the width up to which a way is a path. */
const PATH_HALF_M = 1.8
/** …and this far apart they have nothing to do with each other. */
const APART_M = 6.5
/** Ground that differs more than this between neighbours is a wall, not a camber, metres. */
const TERRACE_M: readonly [number, number] = [0.8, 2.2]
/** Turn at which a way still goes on into the next, as a cosine. */
const GOES_ON = Math.cos((40 * Math.PI) / 180)
const CELL_M = 20

const smooth = (t: number): number => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k) }

/** Ways joined end to end where one goes on into the next. */
function chains(ways: ReadonlyArray<StreetLine>): Array<{ ways: number[]; points: StreetPoint[]; wayOf: number[]; closed: boolean; half: number }> {
  const key = (p: StreetPoint): string => `${Math.round(p.x * 20)}:${Math.round(p.y * 20)}`
  interface End { way: number; end: 0 | 1; dx: number; dy: number }
  const at = new Map<string, End[]>()
  const closed = ways.map((w) => key(w.points[0]) === key(w.points[w.points.length - 1]))
  ways.forEach((w, way) => {
    if (closed[way]) return
    const n = w.points.length
    for (const end of [0, 1] as const) {
      const p = w.points[end ? n - 1 : 0], q = w.points[end ? n - 2 : 1]
      const l = Math.hypot(q.x - p.x, q.y - p.y) || 1
      const k = key(p), list = at.get(k), e = { way, end, dx: (q.x - p.x) / l, dy: (q.y - p.y) / l }
      if (list) list.push(e); else at.set(k, [e])
    }
  })
  const next = ways.map((): [number, number] => [-1, -1])
  for (const list of at.values()) {
    const pairs: Array<[number, End, End]> = []
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j]
      if (a.way === b.way) continue
      const on = -(a.dx * b.dx + a.dy * b.dy)
      const [ha, hb] = [ways[a.way].halfWidthM, ways[b.way].halfWidthM]
      if (on < GOES_ON || Math.max(ha, hb) > 1.8 * Math.min(ha, hb)) continue
      pairs.push([on - Math.abs(ha - hb) * 0.05, a, b])
    }
    pairs.sort((p, q) => q[0] - p[0])
    for (const [, a, b] of pairs) {
      if (next[a.way][a.end] >= 0 || next[b.way][b.end] >= 0) continue
      next[a.way][a.end] = b.way * 2 + b.end
      next[b.way][b.end] = a.way * 2 + a.end
    }
  }
  const out: Array<{ ways: number[]; points: StreetPoint[]; wayOf: number[]; closed: boolean; half: number }> = []
  const done = new Uint8Array(ways.length)
  const walk = (start: number, from: 0 | 1): void => {
    const run = { ways: [] as number[], points: [] as StreetPoint[], wayOf: [] as number[], closed: false, half: 0 }
    let way = start, enter: number = from
    while (!done[way]) {
      done[way] = 1
      run.ways.push(way)
      run.half = Math.max(run.half, ways[way].halfWidthM)
      const p = ways[way].points
      for (let i = run.points.length ? 1 : 0; i < p.length; i++) { run.points.push(p[enter ? p.length - 1 - i : i]); run.wayOf.push(way) }
      const on = next[way][enter ? 0 : 1]
      if (on < 0) break
      way = on >> 1; enter = on & 1
    }
    const a = run.points[0], b = run.points[run.points.length - 1]
    run.closed = run.points.length > 3 && key(a) === key(b)
    out.push(run)
  }
  for (let w = 0; w < ways.length; w++) if (!done[w] && !closed[w] && next[w][0] < 0) walk(w, 0)
  for (let w = 0; w < ways.length; w++) if (!done[w] && !closed[w] && next[w][1] < 0) walk(w, 1)
  for (let w = 0; w < ways.length; w++) if (!done[w]) walk(w, 0)
  return out
}

/**
 * The curve nearest `level` that bends least: minimises
 * Σ weight·(z − level)² + stiff·Σ(second difference)². Two diagonals either
 * side, solved directly, so a long avenue costs what its stations do.
 */
export function fairProfile(level: ArrayLike<number>, weight: ArrayLike<number>, stiff: number): Float64Array {
  const n = level.length, z = new Float64Array(n)
  const d = new Float64Array(n), e = new Float64Array(n), f = new Float64Array(n)
  for (let i = 0; i < n; i++) { d[i] = weight[i] + 1e-9; z[i] = d[i] * level[i] }
  for (let i = 1; i < n - 1; i++) {
    d[i - 1] += stiff; d[i] += 4 * stiff; d[i + 1] += stiff
    e[i - 1] -= 2 * stiff; e[i] -= 2 * stiff
    f[i - 1] += stiff
  }
  // LDLᵀ in place: e and f become the factors.
  for (let i = 0; i < n; i++) {
    const e0 = e[i], f0 = f[i]
    if (i + 1 < n) { e[i] = e0 / d[i]; d[i + 1] -= e[i] * e0; if (i + 2 < n) { e[i + 1] -= e[i] * f0; f[i] = f0 / d[i]; d[i + 2] -= f[i] * f0 } }
  }
  for (let i = 0; i < n; i++) {
    if (i + 1 < n) z[i + 1] -= e[i] * z[i]
    if (i + 2 < n) z[i + 2] -= f[i] * z[i]
  }
  for (let i = n - 1; i >= 0; i--) {
    z[i] /= d[i]
    if (i + 1 < n) z[i] -= e[i] * z[i + 1]
    if (i + 2 < n) z[i] -= f[i] * z[i + 2]
  }
  return z
}

/** Every way's street with its level, the ones others are measured against first. */
export function designStreetLevels(...args: Parameters<typeof streetLevelSteps>): LevelledLine[] {
  return runToEnd(streetLevelSteps(...args))
}

/** `designStreetLevels`, handing the main thread back as it goes (see steps). */
export function* streetLevelSteps(
  ways: ReadonlyArray<StreetLine>, groundM: (x: number, y: number) => number,
): Steps<LevelledLine[]> {
  const lines = chains(ways).map((c) => {
    const stationM = [0]
    for (let i = 1; i < c.points.length; i++) {
      stationM.push(stationM[i - 1] + Math.hypot(c.points[i].x - c.points[i - 1].x, c.points[i].y - c.points[i - 1].y))
    }
    return { ...c, stationM, length: stationM[stationM.length - 1] }
  }).filter((c) => c.length > 0)
  // Widest first, then longest: the street that goes on through a junction sets it.
  lines.sort((a, b) => b.half - a.half || b.length - a.length)

  const out: LevelledLine[] = []
  /** Segments of the lines already settled, by cell. */
  const cells = new Map<number, number[]>()
  const segs: Array<{ line: number; i: number }> = []
  const cellKey = (cx: number, cy: number): number => (cx + 32768) * 65536 + (cy + 32768)

  for (const c of lines) {
    yield
    const n = Math.max(3, Math.ceil(c.length / STEP_M) + 1), h = c.length / (n - 1)
    const raw = new Float64Array(n), level = new Float64Array(n), weight = new Float64Array(n)
    let seg = 1
    for (let k = 0; k < n; k++) {
      const s = k * h
      while (seg < c.points.length - 1 && c.stationM[seg] < s) seg++
      const a = c.points[seg - 1], b = c.points[seg], len = c.stationM[seg] - c.stationM[seg - 1] || 1
      const t = Math.min(1, Math.max(0, (s - c.stationM[seg - 1]) / len)), ux = (b.x - a.x) / len, uy = (b.y - a.y) / len
      const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, w = c.half * 0.7
      raw[k] = (2 * groundM(x, y) + groundM(x - uy * w, y + ux * w) + groundM(x + uy * w, y - ux * w)) / 4
      level[k] = raw[k]
      weight[k] = 1
      // The lines this one runs into or alongside.
      const near = new Map<number, { d: number; s: number; cos: number; half: number }>()
      for (const id of cells.get(cellKey(Math.floor(x / CELL_M), Math.floor(y / CELL_M))) ?? []) {
        const { line, i } = segs[id], o = out[line], p = o.points[i - 1], q = o.points[i]
        const dx = q.x - p.x, dy = q.y - p.y, l2 = dx * dx + dy * dy
        if (!(l2 > 0)) continue
        const u = Math.min(1, Math.max(0, ((x - p.x) * dx + (y - p.y) * dy) / l2))
        const d = Math.hypot(x - p.x - dx * u, y - p.y - dy * u), had = near.get(line)
        if (had && had.d <= d) continue
        near.set(line, { d, s: o.stationM[i - 1] + (o.stationM[i] - o.stationM[i - 1]) * u, cos: Math.abs(dx * ux + dy * uy) / Math.sqrt(l2), half: ways[o.wayOf[i]].halfWidthM })
      }
      let sum = 0, sumW = 0, strongest = 0
      for (const [line, m] of near) {
        const o = out[line], z = o.at(m.s), on = m.d - m.half
        let tie = on <= 0.5 ? 1 : 0
        const gap = on - c.half
        // A path along a street is its pavement; another street may be a terrace.
        const beside = c.half <= PATH_HALF_M ? BESIDE_M : 0.5
        if (!tie && m.cos > 0.8 && gap < APART_M) {
          tie = (1 - smooth((gap - beside) / (APART_M - beside)))
            * (gap < beside ? 1 : 1 - smooth((Math.abs(raw[k] - z) - TERRACE_M[0]) / (TERRACE_M[1] - TERRACE_M[0])))
        }
        if (tie <= 0) continue
        const w = tie * m.half ** 4 / (1 + Math.max(0, on)) ** 4
        sum += w * z; sumW += w
        strongest = Math.max(strongest, tie)
      }
      if (sumW > 0) {
        // Cubed: a tie that is letting go hands over to the ground in good time.
        const w = TIE * strongest ** 6
        level[k] = (sum / sumW * w + raw[k]) / (w + 1)
        weight[k] = 1 + w
      }
    }
    // Half of a wave of this length is left, and next to nothing of a shorter one.
    const cut = cutoffM(c.half), stiff = (cut / (2 * Math.PI)) ** 4 / h ** 4
    // A loop bends across its seam like anywhere else: solved going round three times.
    const lap = c.closed ? n - 1 : 0
    const solve = (): Float64Array => {
      if (!lap) return fairProfile(level, weight, stiff)
      const l = new Float64Array(lap * 3 + 1), w = new Float64Array(lap * 3 + 1)
      for (let i = 0; i < l.length; i++) { l[i] = level[i % lap]; w[i] = weight[i % lap] }
      return fairProfile(l, w, stiff).slice(lap, lap * 2 + 1)
    }
    let z = solve()
    // Once more, with less heed to what stands far off the curve: a roof or a
    // wall the raster took for ground.
    for (let k = 0; k < n; k++) if (weight[k] <= 1.5) weight[k] = Math.max(0.15, 1 / (1 + ((raw[k] - z[k]) / 1.5) ** 2))
    z = solve()

    const line = out.length
    const levels = z, last = n - 1
    out.push({
      ways: c.ways, points: c.points, wayOf: c.wayOf, stationM: c.stationM, halfWidthM: c.half,
      at(s) {
        const f = Math.min(last, Math.max(0, s / h)), i = Math.min(last - 1, Math.floor(f))
        return levels[i] + (levels[i + 1] - levels[i]) * (f - i)
      },
    })
    const reach = c.half * 2 + APART_M + 1
    for (let i = 1; i < c.points.length; i++) {
      const a = c.points[i - 1], b = c.points[i], id = segs.length
      segs.push({ line, i })
      for (let cy = Math.floor((Math.min(a.y, b.y) - reach) / CELL_M); cy <= Math.floor((Math.max(a.y, b.y) + reach) / CELL_M); cy++) {
        for (let cx = Math.floor((Math.min(a.x, b.x) - reach) / CELL_M); cx <= Math.floor((Math.max(a.x, b.x) + reach) / CELL_M); cx++) {
          const k = cellKey(cx, cy), list = cells.get(k)
          if (list) list.push(id); else cells.set(k, [id])
        }
      }
    }
  }
  return out
}
