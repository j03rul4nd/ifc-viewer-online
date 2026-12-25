// ─── road-context ─────────────────────────────────────────────────────────────
// A SUNK ROAD READ AS ONE ROAD, NOT WAY BY WAY.
//
// A ring road goes down, runs open between two walls, passes under a square and
// a few bridges and comes up two kilometres on. The map cuts it into thirty
// ways, and says "tunnel" on the covered ones and, often, nothing on the open
// ones: an open cutting has no tag that people use. Read one at a time, the
// ways with nothing were streets at grade in a valley, with grass banks; the
// ones with `layer=-1` were dug 4.5 m into the bottom of that same valley.
//
// So the road is followed. From every way that the map has under the street it
// goes on along the same carriageway for as long as the elevation shows that it
// lies between two banks, or as long as it cannot have come up and gone down
// again before the next tunnel. Each stretch gets a name (`Stretch`) and a
// level: where the survey saw the cutting, the level it saw; where it did not,
// the usual depth. Then the valley is taken out of the ground (relief-cut), so
// what is dug is the road's own trench, once.
//
// An untagged cutting is one only where a street runs along the top of it: that
// is what walls are built for. Between the banks of an interchange, or in open
// country, the sides are earth, and the ground as measured is right.
//
// What it leaves alone: a low place that streets lead into (it is low, and
// that is all), a road on a hillside with a bank on one side only, and every
// bore deep under a hill.
//
// Levels read from the elevation are estimates to a metre or so; without a
// cutting in it they are the usual depth. Neither is a survey of the road.
//
// PURE: metres in a local frame. No scene, no map.

import { runToEnd, type Steps } from './steps'
import { reliefFillSteps, FLANK_REACH_M, FLANK_SLOPE, type P2, type ReliefFill, type SunkLine } from './relief-cut'
import { DEFAULT_TRENCH_DEPTH_M, type StructureType } from './vertical'

export interface ContextWay {
  id: string
  points: ReadonlyArray<P2>
  halfWidthM: number
  structure: StructureType
  layer: number
  /** A road that can be the ring road itself: tertiary or more, slip roads too. */
  main: boolean
  link?: boolean
  /** Carries vehicles. The others only count as what passes over. */
  driven: boolean
  /** A street of the town: neither a motorway nor a slip road. */
  street?: boolean
}

/** What a sunk road is doing at a place. */
export type Stretch = 'grade' | 'down' | 'open' | 'covered' | 'up' | 'viaduct'

export interface SunkStation extends P2 {
  /** Metres along the way. */
  s: number
  /** Level of the road, metres; NaN where it is the solver's to find (a bore, a way at grade). */
  roadM: number
  /** Level of the streets beside it: the ground with the cutting taken out. */
  streetM: number
  stretch: Stretch
  /** Does the elevation show the cutting here? */
  shown: boolean
}

export interface RoadContext {
  /** Every way that is sunk somewhere along it. */
  ways: ReadonlyMap<string, SunkStation[]>
  /** Ways mapped `covered` that are one more roof over the sunk road. */
  roofs: ReadonlySet<string>
  /** What the ground is raised by to be the streets' again; null when nothing is. */
  fill: ReliefFill | null
  /** Level of the sunk road at a point ON its line, going along (ux, uy): NaN when there is none. */
  bedAt(x: number, y: number, ux: number, uy: number): number
}

const STEP_M = 6
/** A bank each side at least this high for an untagged road to be in a cutting, metres. */
const BANKS_M = 0.9
/** A mapped cutting is as deep as measured from here on: less may be the noise of the survey, metres. */
const SHOWN_M = 1.5
/** The banks may be missing for this long: a slip road leaves there, metres. */
const GAP_M = 48
/** Between two tunnels nearer than this a road cannot come up and go down again, metres. */
const BETWEEN_M = 150
/** Past the open end of a tunnel the ground was dug and filled again for so long; deeper in it is bored, metres. */
const DUG_M = 250
/** Farther in only a slot with walls is believed: this deep, metres, within `SLOT_M` of the asphalt. */
const SLOT_DEEP_M = 5
const SLOT_M = 14
/** And no more than this over where the road can be, rising this much from its mouths, metres. */
const SLOT_OVER_M = 3
const BORE_RISE = 0.04
/** A street along the top of a cutting is this near its edge, metres. */
const BESIDE_M = 45
/** Widest floor looked across for the bank: two carriageways and their verge, metres. */
const FLOOR_M = 46
/** Slope of a road coming up to the street where nothing measures it. */
const RISE = 0.065
/** Steepest road that is believed of the elevation. */
const STEEPEST = 0.085
/** Room for a vehicle and a slab under what passes over, metres. */
const UNDER_M = 5.4
/** The survey is not corrected by more than this to make that room, metres. */
const UNDER_MORE_M = 0.8
const CELL_M = 24

const key = (p: P2): string => `${Math.round(p.x * 5)}:${Math.round(p.y * 5)}`
const len = (a: P2, b: P2): number => Math.hypot(b.x - a.x, b.y - a.y)

/** Points along a line, its own vertices among them. */
function stations(points: ReadonlyArray<P2>): Array<P2 & { s: number }> {
  const out = [{ x: points[0].x, y: points[0].y, s: 0 }]
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], l = len(a, b), n = Math.max(1, Math.ceil(l / STEP_M)), s = out[out.length - 1].s
    if (l < 1e-6) continue
    for (let k = 1; k <= n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n, s: s + (l * k) / n })
  }
  return out
}

const heading = (line: ReadonlyArray<P2>, i: number): P2 => {
  const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = len(a, b) || 1
  return { x: (b.x - a.x) / l, y: (b.y - a.y) / l }
}

/**
 * How deep the ground lies below both its banks at a point of a road, metres:
 * the lower bank counts, so a road along a hillside is not in a cutting.
 */
export function banksM(p: P2, u: P2, halfWidthM: number, groundAt: (x: number, y: number) => number): number {
  const at = (v: number): number => groundAt(p.x - u.y * v, p.y + u.x * v)
  const inner = halfWidthM * 0.7, bed = Math.min(at(-inner), at(0), at(inner))
  let lower = Infinity
  for (const side of [-1, 1]) {
    // Over the floor, the other carriageway's too, to the foot of the bank…
    let v = halfWidthM + 1, z = at(side * v)
    while (v < halfWidthM + FLOOR_M && z <= bed + 0.8) { v += 4; z = at(side * v) }
    // …and up it, to where it goes flat.
    let top = z
    for (let r = 4; r <= FLANK_REACH_M; r += 4) {
      const next = at(side * (v + r))
      if (next < top + FLANK_SLOPE * 4 * 0.5 && r > 4) { top = Math.max(top, next); break }
      top = Math.max(top, next)
    }
    lower = Math.min(lower, top - bed)
  }
  return lower
}

interface Link { way: number; forward: boolean }

const isSunk = (w: ContextWay): boolean => w.structure === 'tunnel' || w.structure === 'trench'

export const roadContext = (...args: Parameters<typeof roadContextSteps>): RoadContext | null => runToEnd(roadContextSteps(...args))

/**
 * `measured`: the elevation is a survey of the bare ground, so a valley in it is
 * a valley. Of a radar surface a street between buildings is one too: there only
 * what the map says counts, and nothing is filled.
 */
export function* roadContextSteps(
  ways: ReadonlyArray<ContextWay>, groundAt: (x: number, y: number) => number, measured: boolean,
): Steps<RoadContext | null> {
  const usable = (w: ContextWay): boolean => w.driven && w.points.length > 1
  if (!ways.some((w) => usable(w) && isSunk(w) && w.main)) return null

  // ── What joins what ────────────────────────────────────────────────────────
  const ends = new Map<string, Link[]>(), inner = new Map<string, number[]>()
  ways.forEach((w, k) => {
    if (!usable(w)) return
    const add = (p: P2, forward: boolean): void => { const l = ends.get(key(p)); if (l) l.push({ way: k, forward }); else ends.set(key(p), [{ way: k, forward }]) }
    add(w.points[0], true)
    add(w.points[w.points.length - 1], false)
    for (let i = 1; i < w.points.length - 1; i++) { const l = inner.get(key(w.points[i])); if (l) l.push(k); else inner.set(key(w.points[i]), [k]) }
  })
  /** Does a street meet the road here? Slip roads and the road's own pieces do not count. */
  const streetAt = (p: P2, u: P2, self: number): boolean => {
    const on = [...(ends.get(key(p)) ?? []).map((l) => l.way), ...(inner.get(key(p)) ?? [])]
    return on.some((k) => {
      const w = ways[k]
      if (k === self || w.link || isSunk(w) || w.structure === 'covered') return false
      let i = 0
      for (let q = 1; q < w.points.length; q++) if (len(w.points[q], p) < len(w.points[i], p)) i = q
      const v = heading(w.points, i)
      return Math.abs(v.x * u.x + v.y * u.y) < 0.75
    })
  }

  const line = ways.map((w) => (usable(w) ? stations(w.points) : []))
  /** Pieces of street, by cell. */
  const streets = new Map<string, Array<[P2, P2, number]>>()
  if (measured) ways.forEach((w, k) => {
    if (!w.street || !usable(w) || (w.structure !== 'ground' && w.structure !== 'bridge')) return
    for (let i = 1; i < line[k].length; i++) {
      const a = line[k][i - 1], b = line[k][i], at = `${Math.floor((a.x + b.x) / 2 / BESIDE_M)}:${Math.floor((a.y + b.y) / 2 / BESIDE_M)}`, l = streets.get(at)
      if (l) l.push([a, b, k]); else streets.set(at, [[a, b, k]])
    }
  })
  /** Does a street run along here, up on the bank? */
  const streetBeside = (k: number, p: P2, u: P2): boolean => {
    const reach = ways[k].halfWidthM + BESIDE_M, bed = groundAt(p.x, p.y), n = Math.ceil(reach / BESIDE_M), cx = Math.floor(p.x / BESIDE_M), cy = Math.floor(p.y / BESIDE_M)
    for (let x = cx - n; x <= cx + n; x++) for (let y = cy - n; y <= cy + n; y++) for (const [a, b, o] of streets.get(`${x}:${y}`) ?? []) {
      if (o === k) continue
      const q = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, l = len(a, b) || 1
      if (len(p, q) <= reach && Math.abs((b.x - a.x) * u.x + (b.y - a.y) * u.y) / l > 0.8 && groundAt(q.x, q.y) >= bed + BANKS_M) return true
    }
    return false
  }

  // ── The road goes on from every open end of what is mapped as sunk ─────────
  /** How far along an untagged way it is still down, from its start and from its end. */
  const downTo = new Map<number, { from: number; to: number }>()
  const inCutting = (k: number, i: number): boolean => {
    const p = line[k][i], u = heading(line[k], i)
    return measured && banksM(p, u, ways[k].halfWidthM, groundAt) >= BANKS_M && streetBeside(k, p, u)
  }
  const next = (k: number, forward: boolean): Link | null => {
    const w = ways[k], n = w.points.length
    const p = forward ? w.points[n - 1] : w.points[0], q = forward ? w.points[n - 2] : w.points[1]
    const u = { x: (p.x - q.x) / (len(p, q) || 1), y: (p.y - q.y) / (len(p, q) || 1) }
    let best: Link | null = null, straight = 0.8
    for (const l of ends.get(key(p)) ?? []) {
      const o = ways[l.way]
      if (l.way === k || !o.main) continue
      const a = l.forward ? o.points[0] : o.points[o.points.length - 1], b = l.forward ? o.points[1] : o.points[o.points.length - 2]
      const dot = ((b.x - a.x) * u.x + (b.y - a.y) * u.y) / (len(a, b) || 1) - (o.link && !w.link ? 0.1 : 0)
      if (dot > straight) { straight = dot; best = l }
    }
    return best
  }
  for (let k = 0; k < ways.length; k++) {
    if (!line[k].length || !isSunk(ways[k]) || !ways[k].main) continue
    for (const forward of [true, false]) {
      yield
      let at = next(k, forward), run = 0, lastShown = 0
      const seen = new Set<number>([k]), path: Array<{ way: number; i: number; run: number }> = []
      walk: while (at && !seen.has(at.way)) {
        const w = ways[at.way], l = line[at.way], here = at
        seen.add(at.way)
        if (isSunk(w)) {
          // Another tunnel, and no room to have come up in between.
          if (run <= BETWEEN_M) lastShown = run
          break
        }
        if (w.structure !== 'ground' && w.structure !== 'covered') break
        for (let n = 0; n < l.length; n++) {
          const i = here.forward ? n : l.length - 1 - n, d = here.forward ? l[i].s : l[l.length - 1].s - l[i].s
          if (n > 0 && streetAt(l[i], heading(l, i), here.way)) break walk
          path.push({ way: here.way, i, run: run + d })
          if (inCutting(here.way, i)) lastShown = run + d
          // Unshown for longer than a slip road's mouth: either it is up, or a tunnel comes at once.
          if (run + d - lastShown > (lastShown > 0 || run + d > BETWEEN_M ? GAP_M : BETWEEN_M)) break walk
        }
        run += l[l.length - 1].s
        at = next(here.way, here.forward)
      }
      for (const q of path) {
        if (q.run > lastShown) break
        const s = line[q.way][q.i].s, had = downTo.get(q.way)
        if (had) { had.from = Math.min(had.from, s); had.to = Math.max(had.to, s) } else downTo.set(q.way, { from: s, to: s })
      }
    }
  }
  for (const [k, r] of downTo) if (r.to - r.from < 1 && ways[k].structure === 'ground') downTo.delete(k)

  // ── The ground of the streets ──────────────────────────────────────────────
  const roofs = new Set<string>()
  for (const k of downTo.keys()) if (ways[k].structure === 'covered') roofs.add(ways[k].id)
  const covered = (k: number): boolean => ways[k].structure === 'tunnel' || roofs.has(ways[k].id)
  let fill: ReliefFill | null = null
  if (measured) {
    const lines: SunkLine[] = []
    /** Along the tunnels, from where they open. */
    const inFrom = new Map<string, number>()
    for (const [node, l] of ends) if (l.some((q) => ways[q.way].structure === 'tunnel') && l.some((q) => ways[q.way].structure !== 'tunnel')) inFrom.set(node, 0)
    /** The highest the road can be at a node of a tunnel, from where it opens: a slot well over that is the hill's. */
    const atMost = new Map<string, number>()
    for (const node of inFrom.keys()) {
      const l = ends.get(node)![0], w = ways[l.way], p = l.forward ? w.points[0] : w.points[w.points.length - 1]
      atMost.set(node, groundAt(p.x, p.y))
    }
    for (const queue = [...atMost.keys()]; queue.length;) {
      const node = queue.shift()!
      for (const l of ends.get(node) ?? []) {
        const w = ways[l.way]
        if (w.structure !== 'tunnel') continue
        const other = key(l.forward ? w.points[w.points.length - 1] : w.points[0]), z = atMost.get(node)! + BORE_RISE * line[l.way][line[l.way].length - 1].s
        if (z < (atMost.get(other) ?? Infinity) - 0.01) { atMost.set(other, z); queue.push(other) }
      }
    }
    for (let queue = [...inFrom.keys()]; queue.length;) {
      const more: string[] = []
      for (const node of queue) for (const l of ends.get(node) ?? []) {
        const w = ways[l.way]
        if (w.structure !== 'tunnel') continue
        const other = key(l.forward ? w.points[w.points.length - 1] : w.points[0]), d = inFrom.get(node)! + line[l.way][line[l.way].length - 1].s
        if (d < DUG_M && d < (inFrom.get(other) ?? Infinity)) { inFrom.set(other, d); more.push(other) }
      }
      queue = more
    }
    const take = (k: number, from: number, to: number): void => {
      const points = line[k].filter((p) => p.s >= from - 0.01 && p.s <= to + 0.01)
      if (points.length > 1) lines.push({ points, halfWidthM: ways[k].halfWidthM })
    }
    ways.forEach((w, k) => {
      const l = line[k]
      if (!l.length || !w.main) return
      const total = l[l.length - 1].s, r = downTo.get(k)
      if (w.structure === 'trench') take(k, 0, total)
      else if (r) take(k, r.from, r.to)
      else if (w.structure === 'tunnel') {
        const a = DUG_M - (inFrom.get(key(w.points[0])) ?? Infinity), b = total - DUG_M + (inFrom.get(key(w.points[w.points.length - 1])) ?? Infinity)
        if (a >= b) take(k, 0, total)
        else {
          // Farther in, a hill has valleys of its own. A slot between walls is not one of them.
          let from = Math.max(0, a), to = from
          const za = atMost.get(key(w.points[0])) ?? -Infinity, zb = atMost.get(key(w.points[w.points.length - 1])) ?? -Infinity
          const flush = (): void => { if (to > from) take(k, from, to) }
          for (let i = 0; i < l.length; i++) {
            const u = heading(l, i), at = (v: number): number => groundAt(l[i].x - u.y * v, l[i].y + u.x * v), half = w.halfWidthM
            if (l[i].s <= from || l[i].s >= b) continue
            const bed = Math.min(at(-half / 2), at(0), at(half / 2))
            if (Math.min(...[-1, 1].map((q) => Math.max(at(q * (half + SLOT_M / 2)), at(q * (half + SLOT_M))))) - bed < SLOT_DEEP_M || bed > SLOT_OVER_M + Math.min(za + BORE_RISE * l[i].s, zb + BORE_RISE * (total - l[i].s))) continue
            if (l[i].s - 40 > to) { flush(); from = l[i].s - 40 }
            to = l[i].s + 40
          }
          flush()
          if (a > 0) take(k, 0, a)
          if (b < total) take(k, b, total)
        }
      }
    })
    fill = yield* reliefFillSteps(lines, groundAt)
  }

  // ── How deep, along the whole run of open pieces ───────────────────────────
  const over = passes(ways, line)
  const out = new Map<string, SunkStation[]>()
  const open = (k: number): boolean => !covered(k) && ways[k].main && line[k].length > 0 && (ways[k].structure === 'trench' || downTo.has(k))
  const used = new Set<number>()
  interface At { way: number; i: number; run: number; mapped: boolean; street: number; shown: number; need: number }
  const joinOf = (k: number, forward: boolean): Link | null => { const n = next(k, forward); return n && open(n.way) ? n : null }
  for (let seed = 0; seed < ways.length; seed++) {
    if (!open(seed) || used.has(seed)) continue
    yield
    // To the end of the run backwards, then along it once.
    let first: Link = { way: seed, forward: true }
    for (const seen = new Set([seed]); ;) {
      const b = joinOf(first.way, !first.forward)
      if (!b || seen.has(b.way) || used.has(b.way)) break
      seen.add(b.way)
      first = { way: b.way, forward: !b.forward }
    }
    const run: At[] = []
    let from = 0, last: Link = first
    for (let at: Link | null = first; at && !used.has(at.way); at = joinOf(at.way, at.forward)) {
      const { way: k, forward } = at, l = line[k], total = l[l.length - 1].s, r = downTo.get(k)
      used.add(k)
      last = at
      for (let n = 0; n < l.length; n++) {
        const i = forward ? n : l.length - 1 - n, p = l[i]
        if (r && (p.s < r.from - 0.01 || p.s > r.to + 0.01)) continue
        const u = heading(l, i), half = ways[k].halfWidthM * 0.7
        const on = (v: number): P2 => ({ x: p.x - u.y * v, y: p.y + u.x * v }), across = [-half, 0, half].map(on)
        // A lane past its edge too: the line on the map and the slot in the survey are seldom in one place.
        const bed = Math.min(...[-half - 5, -half, 0, half, half + 5].map((v) => { const q = on(v); return groundAt(q.x, q.y) }))
        const street = across.reduce((s, q) => s + groundAt(q.x, q.y) + (fill?.(q.x, q.y) ?? 0), 0) / 3
        run.push({ way: k, i, run: from + (forward ? p.s : total - p.s), mapped: ways[k].structure === 'trench', street, shown: measured ? street - bed : 0, need: over(k, p.s) ? UNDER_M : 0 })
      }
      from += total
    }
    if (run.length < 2) continue
    /** Is there a bore, or another sunk way, past this end of the run? */
    const goesOn = (l: Link, forward: boolean): boolean => {
      const n = next(l.way, forward)
      return !!n && (isSunk(ways[n.way]) || roofs.has(ways[n.way].id))
    }
    const down = goesOn(first, !first.forward), on = goesOn(last, last.forward)
    const joined = (l: Link, forward: boolean): boolean => (ends.get(key(forward ? ways[l.way].points[ways[l.way].points.length - 1] : ways[l.way].points[0])) ?? []).length > 1
    // A way that only stops, at the edge of what was fetched, does not come up there.
    const upA = !down && joined(first, !first.forward), upB = !on && joined(last, last.forward)

    const depth = depthsOf(run, down && on)
    const end = run[run.length - 1].run
    // The solver finds the mouths; what the road does between them is measured or usual.
    run.forEach((q, j) => {
      if (upA) depth[j] = Math.min(depth[j], (q.run - run[0].run) * RISE * (measured && q.shown > SHOWN_M ? 2 : 1))
      if (upB) depth[j] = Math.min(depth[j], (end - q.run) * RISE * (measured && q.shown > SHOWN_M ? 2 : 1))
    })
    const roadM = smoothed(run.map((q) => q.run), run.map((q, j) => q.street - Math.max(0, depth[j])))
    run.forEach((q, j) => {
      const p = line[q.way][q.i], street = q.street, deep = street - roadM[j]
      const before = roadM[Math.max(0, j - 2)] - run[Math.max(0, j - 2)].street, after = roadM[Math.min(run.length - 1, j + 2)] - run[Math.min(run.length - 1, j + 2)].street
      const list = out.get(ways[q.way].id) ?? []
      if (!list.length) out.set(ways[q.way].id, list)
      list.push({ x: p.x, y: p.y, s: p.s, roadM: roadM[j], streetM: street, shown: q.shown >= SHOWN_M,
        stretch: deep < 0.15 ? 'grade' : deep > 3 ? 'open' : after < before - 0.05 ? 'down' : after > before + 0.05 ? 'up' : 'open' })
    })
  }
  for (const l of out.values()) l.sort((a, b) => a.s - b.s)
  // The covered pieces, for whoever asks what the road does there: their level is the solver's.
  ways.forEach((w, k) => {
    if (!line[k].length || !w.main) return
    if (covered(k)) out.set(w.id, line[k].map((p) => ({ ...p, roadM: NaN, streetM: groundAt(p.x, p.y) + (fill?.(p.x, p.y) ?? 0), stretch: 'covered', shown: false })))
    else if (w.structure === 'bridge') out.set(w.id, line[k].map((p) => ({ ...p, roadM: NaN, streetM: groundAt(p.x, p.y) + (fill?.(p.x, p.y) ?? 0), stretch: 'viaduct', shown: false })))
  })

  // ── Asked at a point ───────────────────────────────────────────────────────
  const cells = new Map<string, Array<[SunkStation, SunkStation]>>()
  for (const l of out.values()) for (let i = 1; i < l.length; i++) {
    const a = l[i - 1], b = l[i]
    if (Number.isNaN(a.roadM) || Number.isNaN(b.roadM) || b.s - a.s > 3 * STEP_M) continue
    for (let x = Math.floor((Math.min(a.x, b.x) - 1) / CELL_M); x <= Math.floor((Math.max(a.x, b.x) + 1) / CELL_M); x++) {
      for (let y = Math.floor((Math.min(a.y, b.y) - 1) / CELL_M); y <= Math.floor((Math.max(a.y, b.y) + 1) / CELL_M); y++) {
        const c = cells.get(`${x}:${y}`)
        if (c) c.push([a, b]); else cells.set(`${x}:${y}`, [[a, b]])
      }
    }
  }
  return {
    ways: out, roofs, fill,
    bedAt(x, y, ux, uy) {
      let best = 0.4, z = NaN
      for (const [a, b] of cells.get(`${Math.floor(x / CELL_M)}:${Math.floor(y / CELL_M)}`) ?? []) {
        const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy)
        if (l < 1e-6 || Math.abs((dx * ux + dy * uy) / l) < 0.85) continue
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (l * l))), d = Math.hypot(x - a.x - dx * t, y - a.y - dy * t)
        if (d < best) { best = d; z = a.roadM + (b.roadM - a.roadM) * t }
      }
      return z
    },
  }
}

/** Depth at each station of a run: measured where the survey shows it, else carried on, else the usual. */
function depthsOf(run: ReadonlyArray<{ run: number; shown: number; mapped: boolean; need: number }>, usual: boolean): number[] {
  const n = run.length, depth = new Array<number>(n).fill(NaN)
  // A slot read every few metres is never read too deep, only too shallow:
  // what counts is the deeper part of what is seen near a place.
  for (let j = 0; j < n; j++) {
    const near: number[] = []
    for (let i = j; i >= 0 && run[j].run - run[i].run <= 22; i--) near.push(run[i].shown)
    for (let i = j + 1; i < n && run[i].run - run[j].run <= 22; i++) near.push(run[i].shown)
    near.sort((a, b) => a - b)
    const seen = near[Math.floor((near.length - 1) * 0.75)]
    if (seen >= SHOWN_M || !run[j].mapped) depth[j] = seen
  }
  // The rest of a mapped cutting: between two measured places if they are near, else the usual depth.
  for (let j = 0; j < n; j++) {
    if (!Number.isNaN(depth[j])) continue
    let b = j
    while (b < n && Number.isNaN(depth[b])) b++
    const a = j - 1, from = a >= 0 ? depth[a] : NaN, to = b < n ? depth[b] : NaN
    const gap = (b < n ? run[b].run : run[n - 1].run) - (a >= 0 ? run[a].run : run[0].run), between = a >= 0 && b < n && gap < 60
    for (let i = j; i < b; i++) {
      const da = a >= 0 ? run[i].run - run[a].run : Infinity, db = b < n ? run[b].run - run[i].run : Infinity
      depth[i] = between ? from + ((to - from) * da) / gap
        : da < 30 && da <= db ? from + ((DEFAULT_TRENCH_DEPTH_M - from) * da) / 30 : db < 30 ? to + ((DEFAULT_TRENCH_DEPTH_M - to) * db) / 30 : DEFAULT_TRENCH_DEPTH_M
    }
    j = b
  }
  // An untagged gap between two tunnels has no banks to read: as deep as they make it.
  const deep = Math.max(...depth)
  if (deep < SHOWN_M) return usual || run.some((q) => q.mapped) ? depth.map(() => DEFAULT_TRENCH_DEPTH_M) : depth
  // Under what passes over there has to be room.
  const read = [...depth]
  for (let j = 0; j < n; j++) {
    if (!run[j].need) continue
    for (let i = 0; i < n; i++) {
      const want = run[j].need - Math.max(0, Math.abs(run[i].run - run[j].run) - 6) * 0.05
      depth[i] = Math.max(depth[i], Math.min(want, read[i] + UNDER_MORE_M))
    }
  }
  return depth
}

/** A level that a road could have: no bump of the survey, no more than `STEEPEST`. */
function smoothed(at: ReadonlyArray<number>, z: ReadonlyArray<number>): number[] {
  const n = z.length
  let now = [...z]
  for (let pass = 0; pass < 10; pass++) {
    now = now.map((v, i) => {
      if (i === 0 || i === n - 1) return v
      const a = Math.max(0.5, at[i] - at[i - 1]), b = Math.max(0.5, at[i + 1] - at[i])
      return 0.4 * v + 0.6 * ((now[i - 1] * b + now[i + 1] * a) / (a + b))
    })
  }
  // The middle of the highest road below it and the lowest above it that are not too steep.
  const low = [...now], high = [...now]
  for (let i = 1; i < n; i++) { const d = STEEPEST * (at[i] - at[i - 1]); low[i] = Math.min(low[i], low[i - 1] + d); high[i] = Math.max(high[i], high[i - 1] - d) }
  for (let i = n - 2; i >= 0; i--) { const d = STEEPEST * (at[i + 1] - at[i]); low[i] = Math.min(low[i], low[i + 1] + d); high[i] = Math.max(high[i], high[i + 1] - d) }
  return low.map((v, i) => (v + high[i]) / 2)
}

/** Does something at street level, or a bridge, pass over a way at a station? */
function passes(ways: ReadonlyArray<ContextWay>, line: ReadonlyArray<ReadonlyArray<P2>>): (way: number, s: number) => boolean {
  const cells = new Map<string, Array<[P2, P2, number]>>()
  ways.forEach((w, k) => {
    if (w.structure === 'tunnel' || w.structure === 'trench') return
    for (let i = 1; i < w.points.length; i++) {
      const a = w.points[i - 1], b = w.points[i]
      for (let x = Math.floor(Math.min(a.x, b.x) / CELL_M); x <= Math.floor(Math.max(a.x, b.x) / CELL_M); x++) for (let y = Math.floor(Math.min(a.y, b.y) / CELL_M); y <= Math.floor(Math.max(a.y, b.y) / CELL_M); y++) {
        const c = cells.get(`${x}:${y}`)
        if (c) c.push([a, b, k]); else cells.set(`${x}:${y}`, [[a, b, k]])
      }
    }
  })
  const found = new Map<number, number[]>()
  return (way, s) => {
    let at = found.get(way)
    if (!at) {
      found.set(way, at = [])
      const l = line[way] as ReadonlyArray<P2 & { s: number }>
      for (let i = 1; i < l.length; i++) {
        const a = l[i - 1], b = l[i]
        const near = new Set<string>([a, b].map((p) => `${Math.floor(p.x / CELL_M)}:${Math.floor(p.y / CELL_M)}`))
        for (const c of near) for (const [p, q, k] of cells.get(c) ?? []) {
          // At street level it only passes over what the map has below it: two ways of one layer meet.
          if (k === way || (ways[k].structure !== 'bridge' && ways[k].layer <= ways[way].layer)) continue
          const rx = b.x - a.x, ry = b.y - a.y, sx = q.x - p.x, sy = q.y - p.y, den = rx * sy - ry * sx
          if (Math.abs(den) < 1e-9) continue
          const t = ((p.x - a.x) * sy - (p.y - a.y) * sx) / den, v = ((p.x - a.x) * ry - (p.y - a.y) * rx) / den
          if (t >= 0 && t <= 1 && v >= 0 && v <= 1) at.push(a.s + (b.s - a.s) * t)
        }
      }
    }
    return at.some((q) => Math.abs(q - s) <= STEP_M)
  }
}

// ── Handed to the solver ──────────────────────────────────────────────────────
// The solver of the heights (vertical-network) hands sunk-ways the ground as a
// function of a point and nothing else. The context answers through that same
// function while it is being asked, and only then.

let asked: P2 | null = null

/** A ground function that also knows the sunk roads. `nx, ny` in the caller's own unit. */
export function groundWithBeds(
  groundM: (nx: number, ny: number) => number, bed: (nx: number, ny: number, ux: number, uy: number) => number,
): (nx: number, ny: number) => number {
  return (nx, ny) => (asked ? bed(nx, ny, asked.x, asked.y) : groundM(nx, ny))
}

/** The level of the sunk road at a point of its own line, or NaN. Plain ground functions answer NaN. */
export function bedOf(groundAt: (x: number, y: number) => number, x: number, y: number, u: P2): number {
  // Told apart from a plain function by what it says of a place no road can be at.
  asked = u
  try { return knows(groundAt) ? groundAt(x, y) : NaN } finally { asked = null }
}

const FAR = 1e9
const answers = new WeakMap<object, boolean>()
function knows(groundAt: (x: number, y: number) => number): boolean {
  let hit = answers.get(groundAt)
  if (hit === undefined) answers.set(groundAt, hit = Number.isNaN(groundAt(FAR, FAR)))
  return hit
}
