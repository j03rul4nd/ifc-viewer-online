// ─── rail-tracks ──────────────────────────────────────────────────────────────
// Mapped rails as lines a train can run along.
//
// OSM cuts a track at every bridge, switch and change of tag, so one track
// through a station is a dozen ways. Here they are joined end to end into one
// line with its height, and any distance along it gives a place and a heading.
// Which way trains run on it is mapped on few tracks; where it is not, it
// follows from the pair: with left-hand running the track that comes the other
// way lies on the right.
//
// PURE. Metres: x east, y north, z up.

export interface P3 { x: number; y: number; z: number }

export interface RailWay {
  id: string
  pts: P3[]
  /** The line as mapped (`name`). */
  line?: string
  /** The line's mapped colour, `#rrggbb`. */
  colour?: string
  /** `railway=*`: rail, subway, tram… */
  system?: string
  /** Siding, yard or crossover. */
  service?: boolean
  tunnel?: boolean
  /** Which way trains run on it, when mapped. */
  runs?: 1 | -1
  /** Length of one car on it, where somebody gave it. */
  carM?: number
  /** Between its rails, metres, where mapped. */
  gauge?: number
  /** It has a wire over it. */
  wire?: boolean
  /** A high-speed line. */
  fast?: boolean
  /** Its height was given by a scene, whose model lights it. */
  given?: boolean
}

export interface Track {
  id: string
  ways: string[]
  line?: string
  colour?: string
  system?: string
  pts: P3[]
  /** Distance along at each point. */
  s: number[]
  length: number
  /** Metres of it that are in tunnel, and where. */
  tunnelM: number
  under: Array<[number, number]>
  /** +1 along its points, −1 against them. */
  runs: 1 | -1
  /** Length of one car, when given: a small-profile metro runs smaller trains. */
  carM?: number
  gauge?: number
  wire?: boolean
  fast?: boolean
  /** Part of it runs through the model of a scene. */
  given?: boolean
}

/** Two ends this close are one node. */
const NODE_M = 0.08
/** A train does not turn more than this from one way to the next. */
const MAX_TURN = (32 * Math.PI) / 180
/** Tracks of a pair, middle to middle. */
const PAIR_MIN_M = 2.6, PAIR_MAX_M = 16

interface End { way: number; last: boolean; dx: number; dy: number }

function lengths(pts: ReadonlyArray<P3>): number[] {
  const s = [0]
  for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y))
  return s
}

/** The way out of an end, looking 12 m along so that one short crooked piece does not decide. */
function leaving(pts: ReadonlyArray<P3>, last: boolean): { dx: number; dy: number } {
  const at = last ? pts[pts.length - 1] : pts[0]
  let to = at
  for (let k = 1; k < pts.length; k++) {
    to = last ? pts[pts.length - 1 - k] : pts[k]
    if (Math.hypot(to.x - at.x, to.y - at.y) > 12) break
  }
  const l = Math.hypot(to.x - at.x, to.y - at.y) || 1
  return { dx: (to.x - at.x) / l, dy: (to.y - at.y) / l }
}

export function joinTracks(input: ReadonlyArray<RailWay>, opts: { leftHand?: boolean } = {}): Track[] {
  const ways = input.filter((w) => w.pts.length >= 2 && lengths(w.pts)[w.pts.length - 1] > 0.05)
  // Ends by node.
  const nodes = new Map<string, End[]>()
  const near = (p: P3): string => {
    const gx = Math.round(p.x / NODE_M), gy = Math.round(p.y / NODE_M)
    for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      const k = `${gx + i}:${gy + j}`
      if (nodes.has(k)) return k
    }
    return `${gx}:${gy}`
  }
  ways.forEach((w, way) => {
    for (const last of [false, true]) {
      const p = last ? w.pts[w.pts.length - 1] : w.pts[0], k = near(p), e = { way, last, ...leaving(w.pts, last) }
      const had = nodes.get(k)
      if (had) had.push(e); else nodes.set(k, [e])
    }
  })
  // At each node, the straightest pairs first; a change of line or into a siding is a last choice.
  const next = new Map<string, End>()
  const key = (e: { way: number; last: boolean }): string => `${e.way}${e.last ? 'b' : 'a'}`
  for (const ends of nodes.values()) {
    const pairs: Array<{ a: End; b: End; cost: number }> = []
    for (let i = 0; i < ends.length; i++) for (let j = i + 1; j < ends.length; j++) {
      const a = ends[i], b = ends[j]
      if (a.way === b.way) continue
      const turn = Math.acos(Math.max(-1, Math.min(1, -(a.dx * b.dx + a.dy * b.dy))))
      if (turn > MAX_TURN) continue
      const wa = ways[a.way], wb = ways[b.way]
      const cost = turn + (wa.line !== wb.line ? 0.6 : 0) + (!!wa.service !== !!wb.service ? 0.3 : 0) + (wa.system !== wb.system ? 0.3 : 0)
        // A scene names the tracks through its station: at a crossover trains stay on them.
        - (wa.given || wb.given ? 0.3 : 0)
      pairs.push({ a, b, cost })
    }
    const used = new Set<End>()
    for (const p of pairs.sort((x, y) => x.cost - y.cost)) {
      if (used.has(p.a) || used.has(p.b)) continue
      used.add(p.a); used.add(p.b)
      next.set(key(p.a), p.b); next.set(key(p.b), p.a)
    }
  }
  const done = new Set<number>(), out: Track[] = []
  for (let seed = 0; seed < ways.length; seed++) {
    if (done.has(seed)) continue
    // Back to where this line starts (or round to the seed), then along it.
    let at = { way: seed, last: false }
    const back = new Set([seed])
    for (;;) {
      const n = next.get(key(at))
      if (!n || back.has(n.way)) break
      back.add(n.way)
      at = { way: n.way, last: !n.last }
    }
    const pts: P3[] = [], chain: Array<{ way: RailWay; flip: boolean; len: number; first: number }> = []
    let from: { way: number; last: boolean } | undefined = at
    while (from && !done.has(from.way)) {
      done.add(from.way)
      const w: RailWay = ways[from.way], flip: boolean = from.last
      const line = flip ? [...w.pts].reverse() : w.pts, first = Math.max(0, pts.length - 1)
      for (const p of line) {
        const e = pts[pts.length - 1]
        if (e && Math.hypot(e.x - p.x, e.y - p.y) < NODE_M * 1.5) continue
        pts.push(p)
      }
      chain.push({ way: w, flip, len: lengths(w.pts)[w.pts.length - 1], first })
      const n: End | undefined = next.get(key({ way: from.way, last: !from.last }))
      from = n && { way: n.way, last: n.last }
    }
    if (pts.length < 2) continue
    const s = lengths(pts)
    const most = <T,>(of: (w: RailWay) => T | undefined): T | undefined => {
      const by = new Map<T, number>()
      for (const c of chain) { const v = of(c.way); if (v !== undefined) by.set(v, (by.get(v) ?? 0) + c.len) }
      return [...by].sort((a, b) => b[1] - a[1])[0]?.[0]
    }
    const said = chain.reduce((n, c) => n + (c.way.runs ?? 0) * (c.flip ? -1 : 1) * c.len, 0)
    const line = most((w) => (w.service ? undefined : w.line))
    out.push({
      id: chain[0].way.id, ways: chain.map((c) => c.way.id), line,
      colour: most((w) => (w.line === line ? w.colour : undefined)), system: most((w) => w.system), ...((c) => (c ? { carM: c } : {}))(most((w) => w.carM)), ...(chain.some((c) => c.way.given) ? { given: true } : {}),
      ...((c) => (c ? { gauge: c } : {}))(most((w) => w.gauge)), ...(chain.some((c) => c.way.wire) ? { wire: true } : {}), ...(chain.some((c) => c.way.fast) ? { fast: true } : {}),
      pts, s, length: s[s.length - 1], tunnelM: chain.reduce((n, c) => n + (c.way.tunnel ? c.len : 0), 0),
      under: chain.flatMap((c, i): Array<[number, number]> => (c.way.tunnel ? [[s[c.first], s[chain[i + 1]?.first ?? pts.length - 1]]] : [])),
      runs: said < 0 ? -1 : 1, ...(said === 0 ? { guess: true } : {}),
    } as Track)
  }
  // Nobody said which way: the other track of the pair does.
  for (const t of out as Array<Track & { guess?: boolean }>) {
    if (!t.guess) continue
    delete t.guess
    if (!t.line) continue
    let vote = 0
    const mates = out.filter((o) => o !== t && o.line === t.line)
    for (let d = Math.min(20, t.length / 2); d < t.length; d += 40) {
      const p = trackAt(t, d)
      let best = Infinity
      for (const m of mates) {
        const o = across(m, p)
        if (o !== null && Math.abs(o) >= PAIR_MIN_M && Math.abs(o) <= PAIR_MAX_M && Math.abs(o) < Math.abs(best)) best = o
      }
      if (best !== Infinity) vote += best < 0 ? 1 : -1
    }
    // `across` is positive on the left. Left-hand running: the other one is on the right.
    if (vote !== 0) t.runs = (vote > 0) === (opts.leftHand ?? true) ? 1 : -1
  }
  return out
}

/** Offset to the left of a heading at which a track crosses it, or null. */
function across(t: Track, p: TrackPoint): number | null {
  let best: number | null = null
  for (let i = 1; i < t.pts.length; i++) {
    const a = t.pts[i - 1], b = t.pts[i]
    const sa = (a.x - p.x) * p.ux + (a.y - p.y) * p.uy, sb = (b.x - p.x) * p.ux + (b.y - p.y) * p.uy
    if (sa * sb > 0 || sa === sb) continue
    const k = sa / (sa - sb), x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k, z = a.z + (b.z - a.z) * k
    if (Math.abs(z - p.z) > 6) continue
    const o = -(x - p.x) * p.uy + (y - p.y) * p.ux
    if (best === null || Math.abs(o) < Math.abs(best)) best = o
  }
  return best
}

export interface TrackPoint extends P3 { /** Unit heading in plan. */ ux: number; uy: number }

/** A place and a heading along a track; past its ends it goes straight on. */
export function trackAt(t: Pick<Track, 'pts' | 's'>, s: number): TrackPoint {
  let lo = 1, hi = t.pts.length - 1
  while (lo < hi) { const m = (lo + hi) >> 1; if (t.s[m] < s) lo = m + 1; else hi = m }
  const a = t.pts[lo - 1], b = t.pts[lo], l = t.s[lo] - t.s[lo - 1] || 1e-9
  const k = (s - t.s[lo - 1]) / l, kz = Math.max(0, Math.min(1, k))
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * kz, ux: (b.x - a.x) / l, uy: (b.y - a.y) / l }
}

/** Nearest place on a track to a point in plan. */
export function nearestOnTrack(t: Pick<Track, 'pts' | 's'>, x: number, y: number): { s: number; d: number } {
  let best = { s: 0, d: Infinity }
  for (let i = 1; i < t.pts.length; i++) {
    const a = t.pts[i - 1], b = t.pts[i], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy
    const k = l2 > 0 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / l2)) : 0
    const d = Math.hypot(a.x + dx * k - x, a.y + dy * k - y)
    if (d < best.d) best = { s: t.s[i - 1] + Math.sqrt(l2) * k, d }
  }
  return best
}

export interface CarPose extends P3 { yaw: number; pitch: number; /** Middle of the car, along the track. */ s: number; on: boolean; under: boolean }

/** Between the bogies of a 20 m car. */
export const BOGIE_M = 13.8
export const CAR_M = 20

/**
 * Where each car of a train stands. A car is stiff and its two bogies are on
 * the rails, so the train bends at its joints, as a real one does.
 * `head` is the nose; `dir` the way it runs along the track's points.
 */
export function carPoses(t: Track, head: number, dir: 1 | -1, cars: number, carM = CAR_M, bogieM = BOGIE_M): CarPose[] {
  const out: CarPose[] = []
  for (let i = 0; i < cars; i++) {
    const s = head - dir * (i + 0.5) * carM
    const f = trackAt(t, s + (dir * bogieM) / 2), r = trackAt(t, s - (dir * bogieM) / 2)
    const run = Math.hypot(f.x - r.x, f.y - r.y) || 1
    out.push({
      s, x: (f.x + r.x) / 2, y: (f.y + r.y) / 2, z: (f.z + r.z) / 2,
      yaw: Math.atan2(f.y - r.y, f.x - r.x), pitch: Math.atan2(f.z - r.z, run),
      on: s > carM / 2 && s < t.length - carM / 2, under: t.under.some(([a, b]) => s > a && s < b),
    })
  }
  return out
}

// ── Platforms ─────────────────────────────────────────────────────────────────

export interface PlatformStop { /** Middle of the platform along the track. */ s: number; from: number; to: number }

/** Edge of a platform to the middle of the track it serves. */
const EDGE_M = 3.4

export interface Beside { from: number; to: number; /** +1 left of the track as it is mapped, −1 right. */ side: 1 | -1; /** Its top over the rails. */ up: number }

/** Which side of a track has a platform, and where: a stretch for each platform. */
export function platformsBeside(t: Track, platforms: ReadonlyArray<ReadonlyArray<P3>>, reach = 2.6): Beside[] {
  const out: Beside[] = [], step = 5
  for (const r of platforms) {
    if (r.length < 3) continue
    const open: Record<string, Beside | undefined> = {}
    for (let s = 0; s <= t.length; s += step) {
      const p = trackAt(t, s), q = trackAt(t, Math.min(t.length, s + 1)), l = Math.hypot(q.x - p.x, q.y - p.y) || 1, nx = -(q.y - p.y) / l, ny = (q.x - p.x) / l
      const up = r[0].z - p.z
      for (const side of [1, -1] as const) {
        const x = p.x + nx * side * reach, y = p.y + ny * side * reach, had = open[side]
        if (up > 0.15 && up < 1.6 && inside(r, x, y)) { if (had) had.to = s; else out.push(open[side] = { from: s, to: s, side, up }) } else open[side] = undefined
      }
    }
  }
  return out
}

function inside(r: ReadonlyArray<P3>, x: number, y: number): boolean {
  let hit = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i].y > y !== r[j].y > y && x < ((r[j].x - r[i].x) * (y - r[i].y)) / (r[j].y - r[i].y) + r[i].x) hit = !hit
  return hit
}

/** Where a track runs beside a platform long enough to be one of its own. */
export function platformStops(t: Track, platforms: ReadonlyArray<ReadonlyArray<P3>>, leastM = 45): PlatformStop[] {
  const near = platforms.filter((r) => r.length >= 2), out: PlatformStop[] = []
  const step = 5
  let from: number | null = null, last = 0
  const close = (): void => { if (from !== null && last - from >= leastM) out.push({ s: (from + last) / 2, from, to: last }); from = null }
  for (let s = 0; s <= t.length; s += step) {
    const p = trackAt(t, s)
    let beside = false
    for (const r of near) {
      if (Math.abs(r[0].z - p.z) > 4) continue
      for (let i = 0; i < r.length && !beside; i++) {
        const a = r[i], b = r[(i + 1) % r.length], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy
        if (l2 < 1e-6) continue
        const k = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2))
        beside = Math.hypot(a.x + dx * k - p.x, a.y + dy * k - p.y) < EDGE_M
      }
      if (beside) break
    }
    if (beside) { from ??= s; last = s } else if (from !== null && s - last > 30) close()
  }
  close()
  return out
}
