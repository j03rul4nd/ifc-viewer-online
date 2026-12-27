// ─── rail-cutting ─────────────────────────────────────────────────────────────
// A RAILWAY'S CUTTING THAT THE ELEVATION DOES NOT SHOW, DUG BACK INTO THE GROUND.
//
// A single track runs through a hillside town at the bottom of a cutting fifteen metres wide.
// A grid of ten to twenty five metres reads it as a dent, or not at all, and the map has no tag
// that people use for it. So the track lay level with the streets, the street bridges over it had
// to climb seven metres between two junctions twenty metres apart, and the tunnel beside them
// began at the bottom of a pit.
//
// The map does say it, by what it crosses. A bridge whose street has a junction at its end cannot
// climb: it is level with that street, so the track is down. The mouth of a tunnel under a street
// is down as well. From each of those places the track comes up at the slope a railway has, which
// is little, so between two of them it stays down. The ground is then lowered to it, with a floor
// and two banks of earth, and everything that reads the ground (bridges, portals, trees, the
// grass) finds the cutting there.
//
// Left alone: where streets or houses stand too near for banks (a town's walled trench is
// earthworks'), at level crossings and stations, and wherever the measured ground is already low.
//
// The depth is an ESTIMATE from headroom, never a survey. PURE: metres in, metres out.

import { latLonToNormalized, metresToNormalized } from './geo-math'
import type { OsmFeature } from './osm-features'
import type { StructureType } from './vertical'

export interface P { x: number; y: number }

export interface CutWay {
  kind: 'rail' | 'street' | 'walk'
  structure: StructureType
  points: ReadonlyArray<P>
  halfWidthM: number
  /** A motorway or a slip road: it climbs on its own banks and others join it up there. */
  banked?: boolean
}

/** From the rails to the street over them: the wires, the clearance and the deck, metres. */
export const RAIL_UNDER_M = 7.6
/** Slope a railway comes up at when nothing stops it, and the most it is given before a level crossing. */
const RISE = 0.02, STEEPEST = 0.035
/** A longer bridge has room to climb by itself, metres. */
const LONG_DECK_M = 90
/** A street with a junction this near its bridge has no room for a ramp, metres. */
const HELD_WITHIN_M = 45
/** Flat ground beside the track: the ditch and the path of the line, metres. */
const VERGE_M = 1.6
/** Run of the bank for each metre it goes up. */
export const CUT_RUN = 1.25
/** Pavement and edge of a street that stay as they are, metres. */
const STREET_ROOM_M = 1.8
/** A bank may stand this much steeper where a street is near: three metres up for two across. */
const TIGHT_RUN = 0.8
/** Share of the deep stretch that may lack room for its banks. */
const CROWDED = 0.3
/** Less than this is no cutting, metres. */
const WORTH_M = 1.5
const STEP_M = 5
/** Tracks this near each other share one floor: there is no room for a bank between them, metres. */
const SIDE_M = 9
/** More tracks than this abreast lie in a cutting as wide as the elevation's grid: it shows there, if it is one. */
const ABREAST = 3, ABREAST_M = 16
/** Looked at so far inside a mouth for the street it goes under; a hill higher than this is a hill. */
const INSIDE_M = 25, HILL_WITHIN_M = 150, HILL_RISE_M = 18, HILL_BORE_M = 120

const hyp = Math.hypot
const key = (p: P): string => `${Math.round(p.x * 5)}:${Math.round(p.y * 5)}`

export interface RailCut {
  /** Track in the cutting with the level it runs at. */
  lines: ReadonlyArray<{ path: ReadonlyArray<P & { z: number }>; halfM: number; bored: boolean }>
  /** The ground at a point, given what it is without the cutting. */
  at(x: number, y: number, h: number): number
}

function along(points: ReadonlyArray<P>, step = STEP_M): Array<P & { s: number; own: number }> {
  const out = [{ x: points[0].x, y: points[0].y, s: 0, own: 0 }]
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], l = hyp(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(l / step)), s = out[out.length - 1].s
    for (let k = 1; k <= n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n, s: s + (l * k) / n, own: k === n ? i : -1 })
  }
  return out
}

function toSegment(x: number, y: number, a: P, b: P): { d: number; t: number } {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / l2)) : 0
  return { d: hyp(x - a.x - dx * t, y - a.y - dy * t), t }
}

/** Past the end `e` of a line that comes from `from`, and near it. */
const behind = (x: number, y: number, e: P, from: P): boolean =>
  (x - e.x) * (e.x - from.x) + (y - e.y) * (e.y - from.y) > 0 && hyp(x - e.x, y - e.y) < 40

/** Where two segments cross, as the share along the first, or null. */
function crossAt(a: P, b: P, c: P, d: P): number | null {
  const rx = b.x - a.x, ry = b.y - a.y, sx = d.x - c.x, sy = d.y - c.y, den = rx * sy - ry * sx
  if (Math.abs(den) < 1e-9) return null
  const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / den, u = ((c.x - a.x) * ry - (c.y - a.y) * rx) / den
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null
}

/** Does the street that leaves a bridge at `end` meet another before it could have come down? */
function heldAt(end: P, from: P, at: ReadonlyMap<string, Array<{ w: CutWay; i: number }>>, bridge: CutWay): boolean {
  let p = end, u = { x: end.x - from.x, y: end.y - from.y }, run = 0
  let was: CutWay = bridge
  for (let hop = 0; hop < 8 && run < HELD_WITHIN_M; hop++) {
    const l = hyp(u.x, u.y) || 1
    u = { x: u.x / l, y: u.y / l }
    let on: { w: CutWay; i: number; to: number } | null = null, straight = 0.8
    for (const { w, i } of at.get(key(p)) ?? []) {
      if (w === was && w === bridge) continue
      for (const to of [i - 1, i + 1]) {
        const q = w.points[to]
        if (!q) continue
        const d = hyp(q.x - p.x, q.y - p.y) || 1, dot = ((q.x - p.x) * u.x + (q.y - p.y) * u.y) / d
        // A street leaves sideways: it is at its own level, and so is this one.
        // On another bridge, up on the bank of a motorway or at the head of a stair, that says nothing.
        if (dot > -0.8 && dot < 0.8 && w.kind === 'street' && w.structure === 'ground' && !w.banked) return true
        if (dot >= straight) { straight = dot; on = { w, i, to } }
      }
    }
    if (!on || on.w.structure !== 'ground') return false
    const q = on.w.points[on.to]
    u = { x: q.x - p.x, y: q.y - p.y }
    run += hyp(u.x, u.y)
    was = on.w
    p = q
  }
  return false
}

/**
 * The cuttings of a district, or null where there are none. `solid`: outlines the banks stay
 * clear of. `cellM`: spacing of the ground's own mesh, which a mouth needs one of to stand in.
 */
export function railCuttings(ways: ReadonlyArray<CutWay>, groundM: (x: number, y: number) => number, solid: ReadonlyArray<ReadonlyArray<P>> = [], cellM = 3.6): RailCut | null {
  const rails = ways.filter((w) => w.kind === 'rail' && w.structure === 'ground' && w.points.length > 1)
  if (!rails.length) return null
  const line = rails.map((w) => along(w.points)), bed = line.map((l) => new Float64Array(l.length).fill(Infinity))
  const nodes = new Map<string, Array<{ w: CutWay; i: number }>>()
  for (const w of ways) if (w.kind !== 'rail' && w.points.length > 1) w.points.forEach((p, i) => { const k = key(p), l = nodes.get(k); if (l) l.push({ w, i }); else nodes.set(k, [{ w, i }]) })
  const ends = new Map<string, Array<{ r: number; i: number }>>()
  line.forEach((l, r) => { for (const i of [0, l.length - 1]) { const k = key(l[i]), e = ends.get(k); if (e) e.push({ r, i }); else ends.set(k, [{ r, i }]) } })
  // A level crossing is a point the track shares with a street.
  const crossing = line.map((l) => l.map((p) => p.own >= 0 && (nodes.get(key(p)) ?? []).some(({ w }) => w.structure === 'ground')))

  /** Along the track both ways from a place. */
  const walk = (r0: number, i0: number, d0: number, reach: number, visit: (r: number, i: number, d: number) => boolean): void => {
    const done = new Set<string>(), queue = [{ r: r0, i: i0, d: d0, by: 1 }, { r: r0, i: i0, d: d0, by: -1 }]
    while (queue.length) {
      const q = queue.shift()!, l = line[q.r]
      for (let i = q.i, d = q.d; i >= 0 && i < l.length; i += q.by) {
        if (i !== q.i) d += Math.abs(l[i].s - l[i - q.by].s)
        if (d > reach || !visit(q.r, i, d)) break
        if (i !== (q.by > 0 ? l.length - 1 : 0)) continue
        for (const e of ends.get(key(l[i])) ?? []) {
          const k = `${e.r}:${e.i}`
          if (e.r === q.r || done.has(k)) continue
          done.add(k)
          queue.push({ r: e.r, i: e.i, d, by: e.i === 0 ? 1 : -1 })
        }
      }
    }
  }

  // ── What is known to be down ───────────────────────────────────────────────
  const seeds: Array<{ r: number; i: number; z: number; ground: number }> = []
  for (const w of ways) {
    // A footbridge climbs by its stairs, whatever it is over.
    if (w.kind !== 'street' || w.structure !== 'bridge' || w.banked || w.points.length < 2) continue
    const deck = along(w.points), total = deck[deck.length - 1].s, first = w.points[0], last = w.points[w.points.length - 1]
    if (total > LONG_DECK_M || total < 6) continue
    if (!heldAt(first, w.points[1], nodes, w) && !heldAt(last, w.points[w.points.length - 2], nodes, w)) continue
    const g0 = groundM(first.x, first.y), g1 = groundM(last.x, last.y)
    line.forEach((l, r) => {
      for (let i = 1; i < l.length; i++) for (let k = 1; k < deck.length; k++) {
        const t = crossAt(deck[k - 1], deck[k], l[i - 1], l[i])
        if (t === null) continue
        const s = (deck[k - 1].s + (deck[k].s - deck[k - 1].s) * t) / total, street = g0 + (g1 - g0) * s
        seeds.push({ r, i, z: street - RAIL_UNDER_M, ground: groundM(l[i].x, l[i].y) })
      }
    })
  }
  const mouths: Array<{ r: number; i: number; path: P[] }> = []
  // The dark under a viaduct is mapped as a tunnel too, one for each deck. What is over it stands
  // on piers, and the track runs on where it was.
  const underDecks = (bore: CutWay): boolean => {
    const x0 = Math.min(...bore.points.map((p) => p.x)), x1 = Math.max(...bore.points.map((p) => p.x)), y0 = Math.min(...bore.points.map((p) => p.y)), y1 = Math.max(...bore.points.map((p) => p.y))
    let deck = false
    for (const w of ways) {
      if (w.kind === 'rail' || w.structure === 'tunnel') continue
      for (let i = 1; i < w.points.length; i++) {
        const a = w.points[i - 1], b = w.points[i]
        if (Math.max(a.x, b.x) < x0 || Math.min(a.x, b.x) > x1 || Math.max(a.y, b.y) < y0 || Math.min(a.y, b.y) > y1) continue
        if (!bore.points.some((p, k) => k > 0 && crossAt(bore.points[k - 1], p, a, b) !== null)) continue
        if (w.structure !== 'bridge') return false
        deck = true
      }
    }
    return deck
  }
  for (const w of ways) {
    if (w.kind !== 'rail' || w.structure !== 'tunnel' || w.points.length < 2) continue
    if (w.points.reduce((s, p, i) => (i ? s + hyp(p.x - w.points[i - 1].x, p.y - w.points[i - 1].y) : 0), 0) < HILL_BORE_M && underDecks(w)) continue
    for (const bore of [along(w.points), along([...w.points].reverse())]) {
      const total = bore[bore.length - 1].s
      for (const e of ends.get(key(bore[0])) ?? []) {
        const ground = groundM(bore[0].x, bore[0].y)
        let inside = -Infinity, hill = -Infinity
        for (const p of bore) { const g = groundM(p.x, p.y); if (p.s <= INSIDE_M) inside = Math.max(inside, g); if (p.s <= HILL_WITHIN_M) hill = Math.max(hill, g) }
        // Into a hill the track goes in level, and the hill is there already (tunnel-ground).
        if (total >= HILL_BORE_M && hill - ground >= HILL_RISE_M) continue
        seeds.push({ r: e.r, i: e.i, z: inside - RAIL_UNDER_M, ground })
        mouths.push({ r: e.r, i: e.i, path: bore.filter((p) => p.s <= Math.min(total / 2, cellM * 1.2 + 1)) })
      }
    }
  }
  if (!seeds.length) return null

  // ── What the banks may not reach ───────────────────────────────────────────
  interface Kept { a: P; b: P; half: number }
  const kept = new Map<string, Kept[]>(), CELL = 24, REACH = 30
  const keep = (a: P, b: P, half: number): void => {
    for (let x = Math.floor((Math.min(a.x, b.x) - REACH) / CELL); x <= Math.floor((Math.max(a.x, b.x) + REACH) / CELL); x++) {
      for (let y = Math.floor((Math.min(a.y, b.y) - REACH) / CELL); y <= Math.floor((Math.max(a.y, b.y) + REACH) / CELL); y++) {
        const k = `${x}:${y}`, l = kept.get(k)
        if (l) l.push({ a, b, half }); else kept.set(k, [{ a, b, half }])
      }
    }
  }
  const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }
  for (const l of line) for (const p of l) { box.x0 = Math.min(box.x0, p.x - 60); box.x1 = Math.max(box.x1, p.x + 60); box.y0 = Math.min(box.y0, p.y - 60); box.y1 = Math.max(box.y1, p.y + 60) }
  const by = (a: P, b: P): boolean => Math.max(a.x, b.x) >= box.x0 && Math.min(a.x, b.x) <= box.x1 && Math.max(a.y, b.y) >= box.y0 && Math.min(a.y, b.y) <= box.y1
  for (const w of ways) if (w.kind !== 'rail' && w.structure === 'ground') {
    const cuts = w.points
    for (let i = 1; i < cuts.length; i++) if (by(cuts[i - 1], cuts[i])) keep(cuts[i - 1], cuts[i], w.halfWidthM + (w.kind === 'street' ? STREET_ROOM_M : 0.4))
  }
  for (const r of solid) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (by(r[j], r[i])) keep(r[j], r[i], 0.8)
  const clearM = (x: number, y: number): number => {
    let best = REACH
    for (const k of kept.get(`${Math.floor(x / CELL)}:${Math.floor(y / CELL)}`) ?? []) best = Math.min(best, toSegment(x, y, k.a, k.b).d - k.half)
    return best
  }

  const spots = new Map<string, Array<{ r: number; i: number }>>()
  const spot = (x: number, y: number): string => `${Math.floor(x / SIDE_M)}:${Math.floor(y / SIDE_M)}`
  const level = line.map((l) => l.map((p) => groundM(p.x, p.y)))
  line.forEach((l, r) => l.forEach((p, i) => { const k = spot(p.x, p.y), at = spots.get(k); if (at) at.push({ r, i }); else spots.set(k, [{ r, i }]) }))
  /** Is this one track of a yard or a station's throat? */
  const wide = line.map((l) => new Int8Array(l.length))
  const inYard = (r: number, i: number): boolean => {
    if (wide[r][i]) return wide[r][i] > 0
    const l = line[r], p = l[i], a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], len = hyp(b.x - a.x, b.y - a.y) || 1, ux = (b.x - a.x) / len, uy = (b.y - a.y) / len
    const cx = Math.floor(p.x / SIDE_M), cy = Math.floor(p.y / SIDE_M), off: number[] = []
    for (let x = cx - 2; x <= cx + 2; x++) for (let y = cy - 2; y <= cy + 2; y++) for (const q of spots.get(`${x}:${y}`) ?? []) {
      const o = line[q.r][q.i], dx = o.x - p.x, dy = o.y - p.y, side = dy * ux - dx * uy
      if (Math.abs(dx * ux + dy * uy) <= STEP_M && Math.abs(side) <= ABREAST_M) off.push(side)
    }
    off.sort((m, n) => m - n)
    let tracks = 0, last = -Infinity
    for (const d of off) if (d - last > 2.5) { tracks++; last = d }
    wide[r][i] = tracks > ABREAST ? 1 : -1
    return tracks > ABREAST
  }

  // ── How it comes up again ──────────────────────────────────────────────────
  for (const s of seeds) {
    let z = s.z, rise = RISE
    if (s.ground - z < 0.3) continue
    walk(s.r, s.i, 0, 420, (r, i, d) => {
      if (!crossing[r][i]) return true
      // Up again by the level crossing, or not as deep.
      const g = groundM(line[r][i].x, line[r][i].y)
      rise = Math.min(STEEPEST, Math.max(rise, (g - z) / Math.max(1, d)))
      z = Math.max(z, g - rise * d)
      return false
    })
    if (s.ground - z < WORTH_M) continue
    let deep = 0, tight = 0
    walk(s.r, s.i, 0, 110, (r, i, d) => {
      const p = line[r][i], down = groundM(p.x, p.y) - z - rise * d
      if (down < WORTH_M) return true
      deep++
      const a = line[r][Math.max(0, i - 1)], b = line[r][Math.min(line[r].length - 1, i + 1)], l = hyp(b.x - a.x, b.y - a.y) || 1, floor = rails[r].halfWidthM + VERGE_M
      // Room on both sides at the foot of the bank, unless it is the bridge itself that is near.
      const clear = Math.min(...[-1, 1].map((q) => clearM(p.x - ((b.y - a.y) / l) * q * floor, p.y + ((b.x - a.x) / l) * q * floor)))
      if (d > 14 && clear < down * TIGHT_RUN * 0.8) tight++
      return true
    })
    if (tight > deep * CROWDED) continue
    let yard = false
    walk(s.r, s.i, 0, 420, (r, i, d) => {
      if (yard || (d > 0 && crossing[r][i])) return false
      yard = level[r][i] - z - rise * d > 0.5 && inYard(r, i)
      return !yard
    })
    if (yard) continue
    walk(s.r, s.i, 0, 420, (r, i, d) => {
      const level = z + rise * d
      if (d > 0 && crossing[r][i]) return false
      bed[r][i] = Math.min(bed[r][i], level)
      return true
    })
  }

  // ── Side by side ───────────────────────────────────────────────────────────
  // The tracks of a yard lie on one floor. Each dug by itself, one went down and the next did not,
  // and the bank between them came up through the ballast of both.
  const todo: Array<{ r: number; i: number }> = []
  line.forEach((l, r) => l.forEach((_, i) => { if (bed[r][i] < level[r][i]) todo.push({ r, i }) }))
  const lower = (r: number, i: number, z: number): void => {
    if (crossing[r][i] || z > bed[r][i] - 0.02 || z > level[r][i] - 0.05) return
    bed[r][i] = z
    todo.push({ r, i })
  }
  // Levels only go down, by two centimetres or more, so this ends.
  for (let n = 0; n < todo.length; n++) {
    const { r, i } = todo[n], l = line[r], p = l[i], z = bed[r][i], a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], len = hyp(b.x - a.x, b.y - a.y) || 1
    for (const j of [i - 1, i + 1]) if (l[j]) lower(r, j, z + STEEPEST * Math.abs(l[j].s - p.s))
    if (i === 0 || i === l.length - 1) for (const e of ends.get(key(p)) ?? []) lower(e.r, e.i, z)
    const cx = Math.floor(p.x / SIDE_M), cy = Math.floor(p.y / SIDE_M)
    for (let x = cx - 1; x <= cx + 1; x++) for (let y = cy - 1; y <= cy + 1; y++) for (const q of spots.get(`${x}:${y}`) ?? []) {
      if (q.r === r) continue
      const o = line[q.r][q.i], dx = o.x - p.x, dy = o.y - p.y
      if (dx * dx + dy * dy < SIDE_M * SIDE_M) lower(q.r, q.i, z + STEEPEST * Math.abs(dx * (b.x - a.x) + dy * (b.y - a.y)) / len)
    }
  }

  const lines: Array<{ path: Array<P & { z: number }>; halfM: number; bored: boolean; shut: [boolean, boolean] }> = []
  const fronts = new Set(mouths.map((m) => key(line[m.r][m.i])))
  line.forEach((l, r) => {
    let run: Array<P & { z: number }> = []
    const flush = (): void => { if (run.length > 1) lines.push({ path: run, halfM: rails[r].halfWidthM + VERGE_M, bored: false, shut: [fronts.has(key(run[0])), fronts.has(key(run[run.length - 1]))] }); run = [] }
    l.forEach((p, i) => {
      const here = groundM(p.x, p.y) - bed[r][i] > 0.05
      if (here) run.push({ x: p.x, y: p.y, z: bed[r][i] }); else flush()
    })
    flush()
  })
  if (!lines.length) return null
  // The ground's own mesh needs a cell behind the front, or it would stand in the mouth.
  for (const m of mouths) {
    const z = bed[m.r][m.i]
    if (Number.isFinite(z) && m.path.length > 1) lines.push({ path: m.path.map((p) => ({ x: p.x, y: p.y, z })), halfM: rails[m.r].halfWidthM + 0.6, bored: true, shut: [false, false] })
  }
  const boxes = lines.map(({ path, halfM }) => {
    const by = halfM + 18
    return { x0: Math.min(...path.map((p) => p.x)) - by, x1: Math.max(...path.map((p) => p.x)) + by, y0: Math.min(...path.map((p) => p.y)) - by, y1: Math.max(...path.map((p) => p.y)) + by }
  })
  return {
    lines,
    at(x, y, h) {
      let low = h, clear = NaN
      for (let k = 0; k < lines.length; k++) {
        const b = boxes[k]
        if (x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1) continue
        const { path, halfM, bored, shut } = lines[k], n = path.length - 1
        // Over the bore, behind the front, there is no bank: that ground holds the front.
        if ((shut[0] && behind(x, y, path[0], path[1])) || (shut[1] && behind(x, y, path[n], path[n - 1]))) continue
        for (let i = 1; i < path.length; i++) {
          const p = path[i - 1], q = path[i], { d, t } = toSegment(x, y, p, q), z = p.z + (q.z - p.z) * t
          if (z >= low) continue
          const out = Math.max(0, d - halfM)
          // Behind the front only the mouth itself: over it is the street.
          if (bored) { if (out < 0.2) low = Math.min(low, z); continue }
          let bank = z + out / CUT_RUN
          if (bank >= low) continue
          if (out > 0) {
            // A street beside it keeps its edge: the bank is steeper there, or stops at its foot.
            if (Number.isNaN(clear)) clear = Math.max(0, clearM(x, y))
            bank = Math.max(bank, h - clear / TIGHT_RUN)
          }
          low = Math.min(low, bank)
        }
      }
      return low
    },
  }
}

/** Railways that lie in cuttings like these; trams and undergrounds have walls. */
const HEAVY = new Set(['rail', 'narrow_gauge', 'light_rail'])

/** The same on the map's own plane, for the ground correction; null where nothing is cut. */
export function railCutGround(
  features: ReadonlyArray<OsmFeature>, measuredM: (nx: number, ny: number) => number, anchorLat: number, anchorLon: number, cellM: number,
): ((nx: number, ny: number, h: number) => number) | null {
  if (!features.some((f) => f.kind === 'rail' && HEAVY.has(f.style.railSystem ?? ''))) return null
  const o = latLonToNormalized(anchorLat, anchorLon), k = metresToNormalized(anchorLat)
  const local = (p: { lat: number; lon: number }): P => { const n = latLonToNormalized(p.lat, p.lon); return { x: (n.nx - o.nx) / k, y: (n.ny - o.ny) / k } }
  const ways: CutWay[] = [], solid: P[][] = []
  for (const f of features) {
    if (!f.ring || f.ring.length < 2) continue
    if (f.kind === 'building') { if ((f.height.minHeightM ?? 0) < 2 && !f.style.openCanopy) solid.push(f.ring.map(local)); continue }
    if ((f.kind !== 'road' && f.kind !== 'rail') || !f.vertical || f.widthM === undefined || f.style.crossing || f.style.accessKind) continue
    if (f.kind === 'rail' && (f.style.railKind === 'platform' || !HEAVY.has(f.style.railSystem ?? ''))) continue
    ways.push({ kind: f.kind === 'rail' ? 'rail' : f.style.roadClass === 'vehicular' ? 'street' : 'walk', structure: f.vertical.structure, points: f.ring.map(local), halfWidthM: f.widthM / 2, banked: !!f.style.link || /^(motorway|trunk)/.test(f.style.highway ?? '') })
  }
  const cut = railCuttings(ways, (x, y) => measuredM(o.nx + x * k, o.ny + y * k), solid, cellM)
  return cut && ((nx, ny, h) => cut.at((nx - o.nx) / k, (ny - o.ny) / k, h))
}
