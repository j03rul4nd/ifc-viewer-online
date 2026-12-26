// ─── road-paint ───────────────────────────────────────────────────────────────
// Everything painted on one carriageway, decided in one place.
//
// lane-markings and stop-lines say what the DATA supports (how many lanes, which
// way, which turns). This says how a street is painted with it: where a line is
// solid and where it is broken, one row of arrows before a junction instead of a
// carpet of them, the stop line behind the crossing and not on it. Paint that
// would fall on another road's asphalt is left out — a crossroads has none.
//
// PURE: metres in, quads out.

import * as THREE from 'three'
import {
  arrowOffsets, laneDividers, offsetByFraction, parseTurnLanes,
  turnArrowQuads, turnsForOffset, TURN_ANGLES,
  ARROW_LENGTH_M, ARROW_STEM_M, ARROW_WIDTH_M,
} from './lane-markings'
import { faceUp, roadWord } from './bus-paint'

type P2 = { x: number; y: number }

export type PaintTone = 'white' | 'cycle' | 'yellow'

export interface PaintQuad { quad: P2[]; tone: PaintTone }

export type Hold = 'stop' | 'yield'

export interface PaintRoad {
  centre: ReadonlyArray<P2>
  halfWidths: ReadonlyArray<number>
  lanes?: number
  oneway: boolean
  /** Traffic runs against the way as drawn (`oneway=-1`). */
  reverse: boolean
  /** `turn:lanes` in the direction of the way, and against it. */
  turns?: string
  turnsBack?: string
  /** A line between the two directions. */
  centreLine: boolean
  /** A line along the edge of the asphalt: wide or fast roads. */
  edgeLines: boolean
  /** What traffic meets at each end, and how far back it waits, metres. */
  start: { junction: boolean; hold?: Hold; back: number }
  end: { junction: boolean; hold?: Hold; back: number }
  drivesLeft: boolean
  /** Bus lanes, counted from the left in the direction of the way. */
  busLanes?: ReadonlyArray<number>
  /** What is written in them where it is not BUS: Japan paints it down the lane. */
  busWord?: string
  /** Cycle lanes at the kerb, left and right of the way: their width, or 0. */
  cycle?: readonly [number, number]
}

/** Lines, metres: wider than painted, so they survive at map scale. */
const LINE_M = 0.2
const LANE_LINE_M = 0.18
const DASH_M = 3
const DASH_GAP_M = 5
/** A dashed line turns solid this far from where traffic waits. */
const SOLID_BEFORE_M = 14
const EDGE_INSET_M = 0.35
/** Arrows stand this far behind the stop line. */
const ARROW_BACK_M = 8
/** On a long street the arrows come again after this much. */
const ARROW_REPEAT_M = 120
const ARROW_MIN_ROAD_M = 26
const STOP_M = 0.45
const YIELD_DASH_M = 0.5
const YIELD_GAP_M = 0.35
/** A shorter piece of cycle lane is a blot in a junction. */
const MIN_CYCLE_M = 18
/** What is left of a line between two junctions has to be worth a line. */
const MIN_STROKE_M = 3
/** Longest piece of a solid line asked about at once. */
const PIECE_M = 4
/** Bus letters: height along the road, width, stroke. */
const LETTER_M = 2.6
const LETTER_W_M = 0.85
const STROKE_M = 0.18
const LETTER_GAP_M = 0.28
const WORD_M = 3 * LETTER_W_M + 2 * LETTER_GAP_M
/** What the word takes of its lane: the rest is room beside the lines. */
const WORD_SHARE = 0.62
const BUS_REPEAT_M = 70

/** Is this point of the road free to be painted by it? */
export type Owns = (x: number, y: number) => boolean

interface Rail { line: THREE.Vector2[]; cum: number[]; total: number }

export function paintRoad(road: PaintRoad, owns: Owns): PaintQuad[] {
  const out: PaintQuad[] = []
  const centre = road.centre.map((p) => new THREE.Vector2(p.x, p.y))
  if (centre.length < 2) return out
  const width = 2 * Math.min(...road.halfWidths)
  // What cycle lanes take from each side; lanes share the rest.
  const [cl, cr] = road.cycle ?? [0, 0]
  const lo = -1 + (2 * cr) / width, hi = 1 - (2 * cl) / width
  const frac = (f: number): number => lo + ((f + 1) / 2) * (hi - lo)

  const rail = (f: number): Rail => {
    const line = f === 0 ? centre : offsetByFraction(centre, road.halfWidths, f)
    const cum = [0]
    for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + line[i].distanceTo(line[i - 1]))
    return { line, cum, total: cum[cum.length - 1] }
  }
  const pointAt = (r: Rail, s: number): { p: THREE.Vector2; i: number } => {
    let i = 1
    while (i < r.cum.length - 1 && r.cum[i] < s) i++
    const len = r.cum[i] - r.cum[i - 1]
    return { p: r.line[i - 1].clone().lerp(r.line[i], len > 0 ? Math.max(0, Math.min(1, (s - r.cum[i - 1]) / len)) : 0), i }
  }
  /** A stroke along a rail from s0 to s1, wherever the road owns the ground. */
  const stroke = (r: Rail, s0: number, s1: number, w: number, tone: PaintTone = 'white', piece = PIECE_M, least = MIN_STROKE_M): void => {
    s0 = Math.max(0, s0); s1 = Math.min(r.total, s1)
    if (s1 - s0 < 0.3) return
    // Vertices where the rail bends, and often enough to ask who owns it.
    const at = [s0]
    for (const c of r.cum) if (c > s0 + 0.05 && c < s1 - 0.05) at.push(c)
    at.push(s1)
    let run: P2[] = []
    const flush = (): void => {
      let long = 0
      for (let i = 1; i < run.length; i++) long += Math.hypot(run[i].x - run[i - 1].x, run[i].y - run[i - 1].y)
      if (long < Math.min(least, s1 - s0 - 0.01)) run = []
      for (let i = 0; i < run.length - 1; i++) {
        const a = run[i], b = run[i + 1], l = Math.hypot(b.x - a.x, b.y - a.y)
        if (l < 1e-4) continue
        const nx = (-(b.y - a.y) / l) * (w / 2), ny = ((b.x - a.x) / l) * (w / 2)
        out.push({ tone, quad: [
          { x: a.x - nx, y: a.y - ny }, { x: b.x - nx, y: b.y - ny }, { x: b.x + nx, y: b.y + ny }, { x: a.x + nx, y: a.y + ny },
        ] })
      }
      run = []
    }
    for (let k = 0; k < at.length - 1; k++) {
      const n = Math.max(1, Math.ceil((at[k + 1] - at[k]) / piece))
      let open: P2 | null = null
      for (let j = 0; j < n; j++) {
        const a = at[k] + ((at[k + 1] - at[k]) * j) / n, b = at[k] + ((at[k + 1] - at[k]) * (j + 1)) / n
        const m = pointAt(r, (a + b) / 2).p
        if (!owns(m.x, m.y)) { if (open) run.push(open); open = null; flush(); continue }
        if (run.length === 0) run.push(pointAt(r, a).p)
        open = pointAt(r, b).p
      }
      if (open) run.push(open)
    }
    flush()
  }
  const dashed = (r: Rail, s0: number, s1: number, w: number): void => {
    const n = Math.floor((s1 - s0 - DASH_M) / (DASH_M + DASH_GAP_M)) + 1
    if (n < 1 || n > 4000) return
    const first = s0 + (s1 - s0 - (n * DASH_M + (n - 1) * DASH_GAP_M)) / 2
    for (let i = 0; i < n; i++) {
      const s = first + i * (DASH_M + DASH_GAP_M)
      stroke(r, s, s + DASH_M, w, 'white', DASH_M / 2, DASH_M)
    }
  }

  /** Where the paint of the lanes begins and ends: behind each stop line. */
  const from = road.start.junction ? road.start.back + STOP_M : 0
  const to = (r: Rail): number => r.total - (road.end.junction ? road.end.back + STOP_M : 0)
  const waitsAtEnd = road.end.junction && (!road.oneway || !road.reverse)
  const waitsAtStart = road.start.junction && (!road.oneway || road.reverse)

  /** Broken along the street, solid where traffic queues. */
  const laneLine = (f: number, side: 1 | -1 | 0): void => {
    const r = rail(f)
    // On a two-way street each half queues at its own end.
    const forward = side === 0 || (road.drivesLeft ? side > 0 : side < 0)
    const backward = side === 0 || !forward
    const a = from + (waitsAtStart && (road.oneway || backward) ? SOLID_BEFORE_M : 0)
    const b = to(r) - (waitsAtEnd && (road.oneway || forward) ? SOLID_BEFORE_M : 0)
    if (b - a < DASH_M) { stroke(r, from, to(r), LANE_LINE_M); return }
    stroke(r, from, a, LANE_LINE_M)
    stroke(r, b, to(r), LANE_LINE_M)
    dashed(r, a + 1, b - 1, LANE_LINE_M)
  }

  const lanes = road.lanes ?? 0
  for (const f of laneDividers(lanes, road.oneway)) laneLine(frac(f), road.oneway ? 0 : f > 0 ? 1 : -1)

  if (road.centreLine && !road.oneway) {
    const mid = (lo + hi) / 2
    if (lanes >= 4) {
      const off = LINE_M / Math.max(1, width / 2)
      for (const f of [mid - off, mid + off]) { const r = rail(f); stroke(r, from, to(r), LANE_LINE_M) }
    } else {
      const r = rail(mid)
      const a = from + (road.start.junction ? SOLID_BEFORE_M : 0), b = to(r) - (road.end.junction ? SOLID_BEFORE_M : 0)
      if (b - a < DASH_M) stroke(r, from, to(r), LANE_LINE_M)
      else { stroke(r, from, a, LANE_LINE_M); stroke(r, b, to(r), LANE_LINE_M); dashed(r, a + 1, b - 1, LANE_LINE_M) }
    }
  }

  if (road.edgeLines) {
    const inset = 1 - (2 * EDGE_INSET_M) / width
    for (const f of [-inset, inset]) { const r = rail(f); stroke(r, 0, r.total, LINE_M) }
  }

  // Cycle lanes: a tinted strip at the kerb and the line that keeps cars off it.
  for (const [w, sign] of [[cl, 1], [cr, -1]] as const) {
    if (!(w > 0) || to(rail(0)) - from < MIN_CYCLE_M) continue
    const mid = sign * (1 - w / width), line = sign * (1 - (2 * w) / width)
    const strip = rail(mid), edge = rail(line)
    stroke(strip, from, to(strip), w - 0.25, 'cycle')
    stroke(edge, from, to(edge), LANE_LINE_M)
  }

  // Bus lanes: solid lines either side, and the word.
  for (const lane of road.busLanes ?? []) {
    if (lanes < 1 || lane < 0 || lane >= lanes) continue
    // Lane 0 is the leftmost; offsets grow to the left.
    const left = 1 - (2 * lane) / lanes, right = 1 - (2 * (lane + 1)) / lanes
    for (const f of [left, right]) {
      if (Math.abs(f) > 0.999) continue
      const r = rail(frac(f))
      stroke(r, from, to(r), LINE_M * 1.3)
    }
    const r = rail(frac((left + right) / 2))
    const span = to(r) - from
    if (span < 30) continue
    const back = road.reverse || (!road.oneway && (road.drivesLeft ? lane >= lanes / 2 : lane < lanes / 2))
    const n = Math.max(1, Math.round(span / BUS_REPEAT_M))
    for (let i = 0; i < n; i++) busWord(r, from + (span * (i + 0.5)) / n, back, Math.min(1, (width / lanes) * WORD_SHARE / WORD_M))
  }

  function busWord(r: Rail, s: number, back: boolean, k: number): void {
    const { p, i } = pointAt(r, s)
    const d = r.line[i].clone().sub(r.line[i - 1]).normalize()
    if (back) d.negate()
    if (road.busWord && road.busWord !== 'BUS') {
      out.push(...roadWord(road.busWord, (u, v) => ({ x: p.x + d.x * u + d.y * v, y: p.y + d.y * u - d.x * v }), { w: 1.5 * k, h: 2 * k, stroke: STROKE_M }, 'white', owns).map(faceUp))
      return
    }
    // The whole word or none of it: half a letter under a kerb reads as damage.
    for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) {
      const a = (u * LETTER_M * k) / 2, b = (v * WORD_M * k) / 2
      if (!owns(p.x + d.x * a + d.y * b, p.y + d.y * a - d.x * b)) return
    }
    // Read by the driver: up is away along the road, right is the driver's right.
    const put = (x0: number, y0: number, x1: number, y1: number, ox: number): void => {
      const q = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => {
        const u = (y - 0.5) * LETTER_M * k, v = (ox + x * LETTER_W_M) * k
        return { x: p.x + d.x * u + d.y * v, y: p.y + d.y * u - d.x * v }
      })
      out.push({ tone: 'white', quad: q })
    }
    const w = STROKE_M / LETTER_W_M, h = (STROKE_M * 1.7) / LETTER_M
    const step = LETTER_W_M + LETTER_GAP_M, x0 = -WORD_M / 2
    // B
    for (const b of [[0, 0, w, 1], [w, 0, 1 - w * 0.6, h], [w, 0.5 - h / 2, 1 - w * 0.6, 0.5 + h / 2], [w, 1 - h, 1 - w * 0.6, 1], [1 - w, h * 0.6, 1, 0.5 - h * 0.4], [1 - w, 0.5 + h * 0.4, 1, 1 - h * 0.6]]) put(b[0], b[1], b[2], b[3], x0)
    // U
    for (const b of [[0, h * 0.6, w, 1], [1 - w, h * 0.6, 1, 1], [w * 0.6, 0, 1 - w * 0.6, h]]) put(b[0], b[1], b[2], b[3], x0 + step)
    // S
    for (const b of [[0, 0, 1 - w * 0.6, h], [1 - w, h * 0.6, 1, 0.5], [w * 0.6, 0.5 - h / 2, 1 - w * 0.6, 0.5 + h / 2], [0, 0.5, w, 1 - h * 0.6], [w * 0.6, 1 - h, 1, 1]]) put(b[0], b[1], b[2], b[3], x0 + 2 * step)
  }

  // Arrows: one row before the junction, again only on a long street.
  const arrows = (atEnd: boolean, offsets: ReadonlyArray<number>, turns: string | undefined): void => {
    const n = offsets.length
    const perLane = parseTurnLanes(turns, n)
    offsets.forEach((f, i) => {
      const r = rail(frac(f))
      const a = from, b = to(r)
      // Where the way was only cut in two, nothing is decided and nothing is painted.
      const decides = atEnd ? road.end.junction : road.start.junction
      if (b - a < (decides ? ARROW_MIN_ROAD_M : ARROW_REPEAT_M)) return
      const names = perLane ? turnsForOffset(perLane, i, !atEnd) : []
      const angles = names.map((t) => TURN_ANGLES[t]).filter((x) => x !== undefined)
      const rows = Math.min(8, 1 + Math.floor((b - a - ARROW_MIN_ROAD_M) / ARROW_REPEAT_M))
      for (let k = 0; k < rows; k++) {
        const s = atEnd ? b - ARROW_BACK_M - k * ARROW_REPEAT_M : a + ARROW_BACK_M + k * ARROW_REPEAT_M
        const { p, i: seg } = pointAt(r, s)
        if (!owns(p.x, p.y)) continue
        const heading = r.line[seg].clone().sub(r.line[seg - 1]).normalize()
        if (!atEnd) heading.negate()
        // Only the row at the junction says which turn; upstream it is the way ahead.
        for (const quad of turnArrowQuads({ at: p, heading }, ARROW_LENGTH_M * 1.2, ARROW_WIDTH_M, ARROW_STEM_M * 0.8, k === 0 ? angles : [])) {
          out.push({ tone: 'white', quad })
        }
      }
    })
  }
  if (road.oneway) {
    if (road.lanes !== undefined || width >= 3) arrows(!road.reverse, arrowOffsets(road.lanes, true), road.turns)
  } else if (lanes >= 2 && lanes % 2 === 0) {
    // Each direction's own half; arrows only where its turns are mapped.
    const all = arrowOffsets(lanes, true), half = lanes / 2
    const right = all.slice(0, half), left = all.slice(half)
    const [ahead, back] = road.drivesLeft ? [left, right] : [right, left]
    if (road.turns && road.end.junction) arrows(true, ahead, road.turns)
    if (road.turnsBack && road.start.junction) arrows(false, back, road.turnsBack)
  }

  // The line traffic waits behind, across the lanes that arrive there.
  const holdLine = (atEnd: boolean): void => {
    const end = atEnd ? road.end : road.start
    if (!end.hold || !end.junction) return
    const arriving = road.oneway ? (atEnd ? !road.reverse : road.reverse) : true
    if (!arriving) return
    // Facing the junction, traffic keeps to its own side; at the start end it
    // arrives against the way, so its side is the other one of the way's.
    const mid = (lo + hi) / 2
    let a = lo, b = hi
    if (!road.oneway) {
      const onLeft = road.drivesLeft === atEnd
      if (onLeft) a = mid
      else b = mid
    }
    const s = end.back + STOP_M / 2
    const pick = (f: number): P2 => { const r = rail(f); return pointAt(r, atEnd ? r.total - s : s).p }
    const A = pick(a + 0.02), B = pick(b - 0.02), len = Math.hypot(B.x - A.x, B.y - A.y)
    if (len < 1) return
    const d = { x: (B.x - A.x) / len, y: (B.y - A.y) / len }
    const cell = end.hold === 'yield' ? YIELD_DASH_M + YIELD_GAP_M : 1
    const n = Math.max(1, Math.round(len / cell)), step = len / n
    const free: boolean[] = []
    for (let i = 0; i < n; i++) free.push(owns(A.x + d.x * (i + 0.5) * step, A.y + d.y * (i + 0.5) * step))
    // Mostly on somebody else's asphalt, it is not where anybody waits.
    if (free.filter(Boolean).length < n * 0.7) return
    let run = -1
    const put = (u: number, v: number): void => {
      const h = STOP_M / 2
      out.push({ tone: 'white', quad: [
        { x: A.x + d.x * u + d.y * h, y: A.y + d.y * u - d.x * h }, { x: A.x + d.x * v + d.y * h, y: A.y + d.y * v - d.x * h },
        { x: A.x + d.x * v - d.y * h, y: A.y + d.y * v + d.x * h }, { x: A.x + d.x * u - d.y * h, y: A.y + d.y * u + d.x * h },
      ] })
    }
    for (let i = 0; i <= n; i++) {
      const ok = i < n && free[i]
      if (end.hold === 'yield') { if (ok) put(i * step, i * step + YIELD_DASH_M); continue }
      if (ok && run < 0) run = i
      if (!ok && run >= 0) { put(run * step, i * step); run = -1 }
    }
  }
  holdLine(true)
  holdLine(false)
  return out
}

