// ─── road-alignment-levels ────────────────────────────────────────────────────
// The long profile of a road that is off the ground, as an engineer sets it out.
//
// The network solver finds heights that are POSSIBLE: enough headroom at every
// crossing, no more than the steepest grade, arms that agree at their node. It
// finds them way by way and out of straight pieces, and it showed: a break at
// every change of way, a slip road that dived the moment it had left its node
// while its asphalt still lay against the motorway's. Here:
//
//   • ways that go on into one another are one LINE, whatever cut them in two (a
//     bridge tag, a lane count), and its level is the curve that bends least
//     while it stays near what was solved and over what it has to clear;
//   • lines are settled in order, the main road before its slips. Where a later
//     one still touches an earlier one it HAS that one's level, all along the
//     stretch where they touch, and parts from it on the same curve;
//   • what a slip road has to clear while it is still one deck with the main
//     road is owed by the main road too.
//
// PURE: metres in a local plane in, levels out.

import { fairProfile } from './street-levels'
import type { Steps } from './steps'

interface P2 { x: number; y: number }

export interface AlignedWay {
  points: ReadonlyArray<P2>
  stationM: ReadonlyArray<number>
  /** The level as solved. Rewritten in place. */
  levelM: number[]
  groundM: ReadonlyArray<number>
  /** It may not go under this, or over that. */
  lowM: ReadonlyArray<number>
  highM: ReadonlyArray<number>
  /** Laid out by somebody else (a ramp into the ground): held as it is. */
  fixed: ReadonlyArray<boolean>
  /** Where it passes over or under another of these ways. */
  crosses: ReadonlyArray<{ stationM: number; way: number }>
  halfWidthM: number
  /** `*_link`: settled after the roads it joins. */
  link: boolean
  /** 0 is a motorway. */
  rank: number
}

/** Metres between two samples of a line. */
const STEP_M = 4
/** Half of a wave this long is left in the profile, by rank, metres: how round a crest is. */
const CUT_M = [190, 170, 130, 110, 90] as const
const LINK_CUT_M = 120
/** Steepest grade by rank, and a slip road's: past it the ramp starts further out. */
const GRADE = [0.05, 0.055, 0.065, 0.08, 0.1] as const
const LINK_GRADE = 0.075
export const gradeLimit = (rank: number, link: boolean): number => (link ? Math.max(LINK_GRADE, GRADE[Math.min(4, rank)]) : GRADE[Math.min(4, rank)])
/** Off the ground by this much, a station is somebody's structure, metres. */
const RAISED_M = 0.15
/** Two edges nearer than this are one deck, and further than that they are two, metres. */
const TOUCH_M: readonly [number, number] = [0.8, 4]
/** Beyond this from the node they share, two roads side by side are not a merge any more. */
const TOUCH_REACH_M = 260
const HOLD = 1e6
/** How far out on the ground a ramp may start, tried in turn until the grade is kept, metres. */
const REACH_M = [25, 70, 130] as const
/**
 * And if it is still far too steep, for how long it stays one deck with the road
 * it leaves: beside a ramp that climbs and has no room to, there is a wall.
 */
const TOGETHER_M = [120, 60, 30, 12] as const
const TOO_STEEP = 1.6
/** Higher than this over what was found necessary only against some resistance, metres. */
const SPARE_M = 1.2
const GOES_ON = Math.cos((38 * Math.PI) / 180)
/** The other carriageway of the same road: this near and as level as this, metres. */
const TWIN_GAP_M = 9
const TWIN_LEVEL_M = 2.2

const smooth = (t: number): number => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k) }
const keyOf = (p: P2): string => `${Math.round(p.x * 10)}:${Math.round(p.y * 10)}`

interface Line {
  ways: Array<{ way: number; reversed: boolean; from: number }>
  length: number
  rank: number
  link: boolean
  n: number
  h: number
  x: Float64Array; y: Float64Array
  z: Float64Array; ground: Float64Array; low: Float64Array; high: Float64Array
  fixed: Uint8Array
  half: Float64Array
  /** Sample index of every vertex other ways may share, by its place. */
  nodes: Array<{ key: string; s: number }>
  /** Where it passes over or under another line. */
  over: Array<{ s: number; way: number }>
  /** `run`: metres from the node the two share. */
  ties: Array<Array<{ line: number; at: number; w: number; run: number }>>
}

/** Ways end to end, the straightest of equal standing first. */
function joinWays(ways: ReadonlyArray<AlignedWay>): Array<Array<{ way: number; reversed: boolean }>> {
  interface End { way: number; end: 0 | 1; dx: number; dy: number }
  const at = new Map<string, End[]>()
  ways.forEach((w, way) => {
    const n = w.points.length
    for (const end of [0, 1] as const) {
      const p = w.points[end ? n - 1 : 0]
      // The heading over some metres: the last vertex before a node is often a nudge.
      let q = w.points[end ? n - 2 : 1]
      for (let i = 2; i < n && Math.hypot(q.x - p.x, q.y - p.y) < 8; i++) q = w.points[end ? n - 1 - i : i]
      const l = Math.hypot(q.x - p.x, q.y - p.y) || 1, k = keyOf(p), e = { way, end, dx: (q.x - p.x) / l, dy: (q.y - p.y) / l }
      const list = at.get(k)
      if (list) list.push(e); else at.set(k, [e])
    }
  })
  const next = ways.map((): [number, number] => [-1, -1])
  for (const list of at.values()) {
    const pairs: Array<[number, End, End]> = []
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], on = -(a.dx * b.dx + a.dy * b.dy)
      if (a.way === b.way || on < GOES_ON) continue
      const A = ways[a.way], B = ways[b.way]
      pairs.push([on - (A.link !== B.link ? 0.4 : 0) - 0.05 * Math.abs(A.rank - B.rank) - 0.01 * Math.abs(A.halfWidthM - B.halfWidthM), a, b])
    }
    pairs.sort((p, q) => q[0] - p[0])
    for (const [, a, b] of pairs) {
      if (next[a.way][a.end] >= 0 || next[b.way][b.end] >= 0) continue
      next[a.way][a.end] = b.way * 2 + b.end
      next[b.way][b.end] = a.way * 2 + a.end
    }
  }
  const out: Array<Array<{ way: number; reversed: boolean }>> = [], done = new Uint8Array(ways.length)
  const walk = (start: number, from: 0 | 1): void => {
    const run: Array<{ way: number; reversed: boolean }> = []
    let way = start, enter: number = from
    while (!done[way]) {
      done[way] = 1
      run.push({ way, reversed: enter === 1 })
      const on = next[way][enter ? 0 : 1]
      if (on < 0) break
      way = on >> 1; enter = on & 1
    }
    out.push(run)
  }
  for (const e of [0, 1] as const) for (let w = 0; w < ways.length; w++) if (!done[w] && next[w][e] < 0) walk(w, e)
  for (let w = 0; w < ways.length; w++) if (!done[w]) walk(w, 0)
  return out
}

/** Set the levels of every road that is off the ground somewhere. */
export function* alignLevels(ways: ReadonlyArray<AlignedWay>): Steps<void> {
  const lines: Line[] = []
  /** Places where a road that stays on the ground arrives: they do not move. */
  const grounded = new Set<string>()
  for (const run of joinWays(ways)) {
    const raised = run.some(({ way }) => ways[way].levelM.some((z, i) => !ways[way].fixed[i] && z - ways[way].groundM[i] > RAISED_M))
    if (!raised) {
      // Along its length as well as at its ends: a short street down from a bridge meets it there.
      for (const { way } of run) for (const p of ways[way].points) grounded.add(keyOf(p))
      continue
    }
    let length = 0
    const list = run.map(({ way, reversed }) => {
      const s = ways[way].stationM, from = length
      length += s[s.length - 1]
      return { way, reversed, from }
    })
    if (length < 1) continue
    const n = Math.max(4, Math.ceil(length / STEP_M) + 1), h = length / (n - 1), f = (): Float64Array => new Float64Array(n)
    const main = list.reduce((a, b) => (ways[b.way].rank < ways[a.way].rank ? b : a)).way
    const line: Line = {
      ways: list, length, n, h, rank: ways[main].rank, link: list.filter((w) => ways[w.way].link).length * 2 > list.length,
      x: f(), y: f(), z: f(), ground: f(), low: f(), high: f(), fixed: new Uint8Array(n), half: f(), nodes: [], over: [], ties: Array.from({ length: n }, () => []),
    }
    let k = 0
    for (const { way, reversed, from } of list) {
      const w = ways[way], m = w.points.length, total = w.stationM[m - 1]
      const st = (i: number): number => (reversed ? total - w.stationM[m - 1 - i] : w.stationM[i])
      const id = (i: number): number => (reversed ? m - 1 - i : i)
      for (let i = 0; i < m; i++) line.nodes.push({ key: keyOf(w.points[id(i)]), s: from + st(i) })
      for (const c of w.crosses) line.over.push({ s: from + (reversed ? total - c.stationM : c.stationM), way: c.way })
      let i = 1
      for (; k < n && (k * h <= from + total + 1e-6 || way === list[list.length - 1].way); k++) {
        const s = Math.min(total, k * h - from)
        while (i < m - 1 && st(i) < s) i++
        const a = id(i - 1), b = id(i), run0 = st(i) - st(i - 1), t = run0 > 0 ? Math.max(0, Math.min(1, (s - st(i - 1)) / run0)) : 0
        const mix = (l: ReadonlyArray<number>): number => l[a] + (l[b] - l[a]) * t
        line.x[k] = w.points[a].x + (w.points[b].x - w.points[a].x) * t
        line.y[k] = w.points[a].y + (w.points[b].y - w.points[a].y) * t
        line.z[k] = mix(w.levelM); line.ground[k] = mix(w.groundM); line.half[k] = w.halfWidthM
        // A bound is as strict as the nearer of the two stations it lies between.
        line.low[k] = Math.max(w.lowM[a], w.lowM[b]) === -Infinity ? -Infinity : Math.max(t < 0.999 ? w.lowM[a] : -Infinity, t > 0.001 ? w.lowM[b] : -Infinity)
        line.high[k] = Math.min(t < 0.999 ? w.highM[a] : Infinity, t > 0.001 ? w.highM[b] : Infinity)
        line.fixed[k] = w.fixed[a] && w.fixed[b] ? 1 : 0
      }
    }
    lines.push(line)
  }
  if (!lines.length) return
  lines.sort((a, b) => Number(a.link) - Number(b.link) || a.rank - b.rank || b.length - a.length)
  yield

  const lineOf = new Map<number, number>()
  lines.forEach((l, i) => l.ways.forEach(({ way }) => lineOf.set(way, i)))
  // ── Where two lines are one deck ───────────────────────────────────────────
  const byNode = new Map<string, Array<{ line: number; s: number }>>()
  lines.forEach((l, line) => {
    for (const { key, s } of l.nodes) {
      const list = byNode.get(key)
      if (list) { if (!list.some((o) => o.line === line && Math.abs(o.s - s) < 0.5)) list.push({ line, s }) } else byNode.set(key, [{ line, s }])
    }
  })
  /** Nearest place of line `o` to a point, looked for round a station. */
  const nearest = (o: Line, x: number, y: number, s: number, within: number): { d: number; at: number } => {
    let best = Infinity, at = 0
    for (let i = Math.max(0, Math.floor((s - within) / o.h)); i < Math.min(o.n - 1, Math.ceil((s + within) / o.h)); i++) {
      const dx = o.x[i + 1] - o.x[i], dy = o.y[i + 1] - o.y[i], l2 = dx * dx + dy * dy
      const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - o.x[i]) * dx + (y - o.y[i]) * dy) / l2)) : 0
      const d = Math.hypot(x - o.x[i] - dx * t, y - o.y[i] - dy * t)
      if (d < best) { best = d; at = i + t }
    }
    return { d: best, at }
  }
  const heading = (o: Line, at: number): P2 => {
    const i = Math.max(0, Math.min(o.n - 2, Math.floor(at))), l = Math.hypot(o.x[i + 1] - o.x[i], o.y[i + 1] - o.y[i]) || 1
    return { x: (o.x[i + 1] - o.x[i]) / l, y: (o.y[i + 1] - o.y[i]) / l }
  }
  for (const [t, line] of lines.entries()) {
    yield
    for (const { key, s } of line.nodes) for (const o of byNode.get(key) ?? []) {
      if (o.line >= t) continue
      const other = lines[o.line]
      for (const dir of [1, -1] as const) {
        // A slip road that goes on to cross the road it left cannot lie on it till then.
        let part = TOUCH_REACH_M
        for (const c of line.over) if (lineOf.get(c.way) === o.line && (c.s - s) * dir > 0) part = Math.min(part, Math.abs(c.s - s) * 0.45)
        const first = dir > 0 ? Math.ceil(s / line.h - 1e-6) : Math.floor(s / line.h + 1e-6)
        for (let k = first; k >= 0 && k < line.n; k += dir) {
          const run = Math.abs(k * line.h - s)
          if (run > part) break
          const near = nearest(other, line.x[k], line.y[k], o.s, run * 1.25 + 12), u = heading(line, k), v = heading(other, near.at)
          const gap = near.d - other.half[Math.round(near.at)] - line.half[k] * Math.abs(u.x * v.x + u.y * v.y)
          if (gap > TOUCH_M[1]) break
          const w = (1 - smooth((gap - TOUCH_M[0]) / (TOUCH_M[1] - TOUCH_M[0]))) * (part < TOUCH_REACH_M ? 1 - smooth((run / part - 0.5) / 0.5) : 1), had = line.ties[k].find((q) => q.line === o.line)
          if (had) { had.run = Math.min(had.run, run); if (w > had.w) { had.w = w; had.at = near.at } } else line.ties[k].push({ line: o.line, at: near.at, w, run })
        }
        // The node itself, where no sample may fall on it.
        const k = Math.max(0, Math.min(line.n - 1, Math.round(s / line.h)))
        if (!line.ties[k].some((q) => q.line === o.line)) line.ties[k].push({ line: o.line, at: Math.min(other.n - 1, o.s / other.h), w: 1, run: 0 })
      }
    }
  }
  // One deck clears what any part of it has under it. And a road that has to be
  // up at a bridge just past the node cannot come down to a street that is not:
  // the node stands as high as its steepest way down leaves it.
  for (let t = lines.length - 1; t >= 0; t--) {
    const l = lines[t], drop = gradeLimit(l.rank, l.link) * 1.25 * l.h, owed = l.low.slice()
    for (let k = 1; k < l.n; k++) owed[k] = Math.max(owed[k], owed[k - 1] - drop)
    for (let k = l.n - 2; k >= 0; k--) owed[k] = Math.max(owed[k], owed[k + 1] - drop)
    l.ties.forEach((ties, k) => {
      for (const { line, at, run } of ties) if (run < l.h && owed[k] > l.ground[k] + 0.3) {
        const o = lines[line], i = Math.round(at)
        if (!o.fixed[i]) o.low[i] = Math.max(o.low[i], owed[k])
      }
    })
    l.ties.forEach((ties, k) => {
    for (const { line, at, w } of ties) {
      if (w < 0.6 || !(lines[t].low[k] > lines[t].ground[k] + 0.5)) continue
      const o = lines[line]
      for (const i of [Math.floor(at), Math.ceil(at)]) if (i < o.n && !o.fixed[i]) o.low[i] = Math.max(o.low[i], lines[t].low[k])
    }
    })
  }

  const at = (o: Line, f: number): number => {
    const i = Math.max(0, Math.min(o.n - 2, Math.floor(f))), t = Math.max(0, Math.min(1, f - i))
    return o.z[i] + (o.z[i + 1] - o.z[i]) * t
  }
  for (const [t, line] of lines.entries()) {
    yield
    const { n, h } = line, raw = line.z.slice(), limit = gradeLimit(line.rank, line.link)
    const cut = line.link ? LINK_CUT_M : CUT_M[Math.min(4, line.rank)], stiff = (cut / (2 * Math.PI)) ** 4 / h ** 4
    const raised = Array.from(raw, (z, k) => !line.fixed[k] && Math.max(z, ...line.ties[k].map((q) => (q.w > 0.5 ? at(lines[q.line], q.at) : -Infinity))) - line.ground[k] > RAISED_M)
    // How far each place is from where the road is off the ground.
    const off = new Float64Array(n).fill(Infinity)
    for (let k = 0; k < n; k++) off[k] = raised[k] ? 0 : k ? off[k - 1] + h : Infinity
    for (let k = n - 2; k >= 0; k--) off[k] = Math.min(off[k], off[k + 1] + h)
    const held = new Map<number, number>()
    for (const { key, s } of line.nodes) if (grounded.has(key)) { const k = Math.max(0, Math.min(n - 1, Math.round(s / h))); held.set(k, raw[k]) }
    // The carriageway beside it that is settled already, where they are about level.
    const twin = new Float64Array(n).fill(NaN)
    for (let o = 0; o < t; o++) {
      const other = lines[o]
      if (other.link !== line.link || other.rank !== line.rank) continue
      for (let k = 0; k < n; k += 2) {
        if (line.ties[k].length || !raised[k]) continue
        // A coarse look first: most lines are nowhere near.
        let i = -1, d = 400
        for (let j = 0; j < other.n; j += 8) { const e = Math.hypot(other.x[j] - line.x[k], other.y[j] - line.y[k]); if (e < d) { d = e; i = j } }
        if (i < 0 || d > 45) continue
        const near = nearest(other, line.x[k], line.y[k], i * other.h, 9 * other.h), u = heading(line, k), v = heading(other, near.at)
        if (Math.abs(u.x * v.x + u.y * v.y) < 0.96 || near.d - line.half[k] - other.half[Math.round(near.at)] > TWIN_GAP_M) continue
        const z = at(other, near.at)
        if (Math.abs(z - raw[k]) < TWIN_LEVEL_M) twin[k] = z
      }
    }
    let best: { z: Float64Array; steep: number } | null = null
    for (const [reach, together] of [...REACH_M.map((r) => [r, Infinity]), ...TOGETHER_M.map((m) => [REACH_M[2], m])]) {
      if (together < Infinity && best!.steep <= limit * TOO_STEEP) break
      const level = new Float64Array(n), weight = new Float64Array(n), firm = new Uint8Array(n)
      for (let k = 0; k < n; k++) {
        level[k] = raw[k]
        weight[k] = raised[k] ? 0.3 : 1 + 60 * smooth((off[k] - reach) / (reach + 20)) + (off[k] > 2 * reach + 20 ? 1000 : 0)
        if (twin[k] === twin[k]) { level[k] = (raw[k] * 0.3 + twin[k] * 3) / 3.3; weight[k] = 3.3 }
        if (line.fixed[k]) { weight[k] = HOLD; firm[k] = 1; continue }
        let sum = 0, all = 0, most = 0
        for (const tie of line.ties[k]) { if (tie.run > together) continue; const w = tie.w ** 6; sum += at(lines[tie.line], tie.at) * w; all += w; most = Math.max(most, tie.w) }
        if (all > 0) {
          const w = HOLD * most ** 6
          level[k] = ((sum / all) * w + level[k] * weight[k]) / (w + weight[k])
          weight[k] += w
          if (most > 0.6) firm[k] = 1
        } else if (held.has(k)) { level[k] = held.get(k)!; weight[k] = HOLD; firm[k] = 1 }
      }
      const base = { level: level.slice(), weight: weight.slice() }
      // Bounds: what is broken is held at its bound, what no longer pushes on it is let go.
      const on = new Int8Array(n)
      let z = fairProfile(level, weight, stiff)
      for (let pass = 0; pass < 14; pass++) {
        let changed = false
        for (let k = 0; k < n; k++) {
          if (firm[k]) continue
          const low = Math.max(line.low[k], line.ground[k]), high = Math.max(low, line.high[k]), spare = line.ties[k].length ? Infinity : Math.max(low, raw[k]) + SPARE_M
          if (on[k] === 0 && z[k] < low - 0.01) { on[k] = -1; level[k] = low; weight[k] = 1e4; changed = true }
          else if (on[k] === 0 && z[k] > high + 0.01) { on[k] = 1; level[k] = high; weight[k] = 1e4; changed = true }
          else if (on[k] === 0 && z[k] > spare + 0.01) { on[k] = 2; level[k] = spare; weight[k] = base.weight[k] + 5; changed = true }
          else if (on[k] === 2 && z[k] > high + 0.01) { on[k] = 1; level[k] = high; weight[k] = 1e4; changed = true }
          else if ((on[k] === 2 && z[k] < spare - 0.01) || (on[k] === -1 && z[k] > low + 1e-3) || (on[k] === 1 && z[k] < high - 1e-3)) { on[k] = 0; level[k] = base.level[k]; weight[k] = base.weight[k]; changed = true }
        }
        if (!changed) break
        z = fairProfile(level, weight, stiff)
      }
      for (let k = 0; k < n; k++) if (!firm[k]) z[k] = Math.max(z[k], line.low[k], line.ground[k])
      let steep = 0
      for (let k = 1; k < n; k++) if (!line.fixed[k] && !line.fixed[k - 1]) steep = Math.max(steep, Math.abs(z[k] - z[k - 1]) / h)
      if (!best || steep < best.steep - (together < Infinity ? 0.015 : 0.002)) best = { z, steep }
      if (steep <= limit) break
    }
    line.z.set(best!.z)
  }

  // ── Back to the ways, and one height at every node ─────────────────────────
  const settled = new Map<string, number>()
  for (const line of lines) {
    yield
    for (const { way, reversed, from } of line.ways) {
      const w = ways[way], m = w.points.length, total = w.stationM[m - 1]
      for (let i = 0; i < m; i++) if (!w.fixed[i]) w.levelM[i] = at(line, (from + (reversed ? total - w.stationM[i] : w.stationM[i])) / line.h)
    }
    for (const { key, s } of line.nodes) if (!settled.has(key)) settled.set(key, at(line, s / line.h))
  }
  const done = new Set(lines.flatMap((l) => l.ways.map((w) => w.way)))
  ways.forEach((w, way) => {
    const m = w.points.length, total = w.stationM[m - 1]
    // A street that lay on the ground and now meets a road set out over it goes
    // up to it over some length, and not in its last yard.
    if (!done.has(way)) for (const end of [0, m - 1]) {
      const z = settled.get(keyOf(w.points[end]))
      if (z === undefined || w.fixed[end]) continue
      const off = z - w.levelM[end], long = Math.min(total, Math.max(20, Math.abs(off) / 0.05))
      for (let i = 0; i < m; i++) if (!w.fixed[i]) w.levelM[i] += off * (1 - smooth(Math.abs(w.stationM[i] - w.stationM[end]) / long))
    }
    w.points.forEach((p, i) => {
      const z = w.fixed[i] ? undefined : settled.get(keyOf(p))
      if (z !== undefined && Math.abs(z - w.levelM[i]) < 1.5) w.levelM[i] = z
    })
  })
}
