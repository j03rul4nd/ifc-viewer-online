// ─── terrain-grading ──────────────────────────────────────────────────────────
// STREETS CUT THEIR OWN BENCH INTO THE HILLSIDE.
//
// ── The defect ────────────────────────────────────────────────────────────────
//
// A carriageway is level from kerb to kerb: the vertical solver gives every way
// one elevation per station, taken along its centreline, and the ribbon is
// built flat across at that height. The ground under it is not. The relief
// comes from a raster of 10–30 m cells sampled onto a mesh of ~7–10 m, which
// has never heard of the street: on a hillside it simply carries on sloping
// straight through the road.
//
// So the uphill half of every street on a slope sat INSIDE the hill, and the
// downhill half hung over it. Measured on El Carmel (Barcelona, a district of
// steep streets), 4 m either side of the centreline of 442 ground-level roads:
// the hillside stood above the carriageway at 77 % of the samples by more than
// 15 cm, at 39 % by more than half a metre, and by up to 1.5 m. A road is
// lifted 25 cm to clear the ground it lies on — so two thirds of those streets
// were being eaten along one edge, and read as torn strips of asphalt.
//
// ── The correction ────────────────────────────────────────────────────────────
//
// This is the same kind of statement beach-carve makes: where the MAP knows
// something the raster cannot resolve, the ground is corrected to agree with
// it. A street is a graded surface. Under it, and for a shoulder either side,
// the ground takes the street's own level; beyond the shoulder it returns to
// the measured hillside over a bank whose width follows the height it has to
// make up — a cut on the uphill side, a fill on the downhill one, at a slope a
// real embankment could stand at. Flat ground is untouched, because there the
// street and the raster already agree.
//
// The levels are designed, not read (street-levels): one smooth long profile
// per street, and at a junction every arm reaches the level of the street that
// goes on through it. The solver then runs on the graded ground and finds,
// under each way, the bench that was cut for it.
//
// ── What it does not do ───────────────────────────────────────────────────────
//
// It never moves a bridge, a tunnel or a covered way: those are not on the
// ground, and bending the ground to them is a different decision (see the
// tunnel note in osm-scene). The caller hands over ground-level ways only.
//
// PURE: metres in a local planar frame in, a height function out. No THREE, no
// map, no terrain patch.

import { streetLevelSteps, type StreetLine, type StreetPoint } from './street-levels'
import { runToEnd, type Steps } from './steps'

export interface GradedWay extends StreetLine {
  /** Pavement either side that keeps the street's level, metres. */
  pavementM?: number
}

export interface StreetGrading {
  (x: number, y: number, measuredM: number): number
  /**
   * Every point of the carriageways, close enough together that no triangle of
   * the ground can come up between two, with the level there.
   */
  asphalt(visit: (x: number, y: number, levelM: number) => void): Steps<void>
}

export interface StreetGradingOptions {
  /** The ground BEFORE grading, metres, at a local position. */
  groundM: (x: number, y: number) => number
  /**
   * Spacing of the mesh the correction will be applied to, metres. The bench
   * is widened by a share of it: a correction narrower than the mesh it is
   * sampled on does not exist once sampled.
   */
  spacingM: number
  /**
   * Outlines of the car parks. Inside one the ground is as level as the aisles
   * that run in it: nobody parks on a bank. Without this the bank of a street
   * higher up came down over the bays, and the edge of the asphalt climbed it.
   */
  pads?: ReadonlyArray<GroundPad>
}

/** Ground held level with the ways that run in it, or with the one named (ramp-approach). */
export interface GroundPad {
  ring: ReadonlyArray<StreetPoint>
  /** Index of the way it belongs to; without one, every way inside it. */
  owner?: number
  /** How far from the way it holds, metres. */
  reachM?: number
}

/** Horizontal run of bank per metre of height made up — a 1 : 1.5 embankment. */
export const BANK_RUN = 1.5
/** A bank is never wider than this, metres: a street does not regrade a hill. */
export const MAX_BANK_M = 18
/**
 * Share of the mesh spacing added to each side of the street as shoulder.
 *
 * More than one cell, by geometry. The ground is only ever read at the mesh's
 * vertices, so a point on the carriageway takes its height from the four
 * corners of the cell it is in — and the far corner of a cell that a diagonal
 * street merely clips is most of a cell beyond the kerb. The shoulder has to
 * hold every corner that weighs on the asphalt, or the bank starts inside it.
 */
export const SHOULDER_PER_SPACING = 1.1
/** Shoulder on a mesh so fine it needs none, metres — a kerb and a gutter. */
export const MIN_SHOULDER_M = 1.5

/**
 * How much a way's level counts against its neighbours', from its half-width:
 * the fourth power, so an 8 m street outweighs a 2 m path 256 to 1 where both
 * are at full strength. The pavement follows the carriageway, never the reverse.
 */
function precedence(halfWidthM: number): number {
  const w = Math.max(0.5, halfWidthM)
  return w * w * w * w
}

/** What stands on the edge of the asphalt and must clear the ground too, metres. */
const KERB_ROOM_M = 0.5
/** And as much of its pavement as people walk on. */
const PAVED_ROOM_M = 1.8

/** A second pass of the same street counts in full once it has gone this far off, metres. */
const PARTED_M = 1
/** How far from its aisle a car park keeps the aisle's level, metres: a row of bays and some room. */
const PAD_REACH_M = 16
/** How much ground beside an aisle, of its own car park, counts as further off than its asphalt. */
const PAD_FADE = 0.15
/** Side of a cell of the segment index, metres. */
const CELL_M = 16
/** And of the squares in it that keep only the streets which can reach them, metres. */
const SQUARE_M = 4

interface Pad { ring: ReadonlyArray<StreetPoint>; owner: number; reach: number; x0: number; x1: number; y0: number; y1: number }

function padOf({ ring, owner = -1, reachM = PAD_REACH_M }: GroundPad): Pad {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
  for (const p of ring) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y) }
  return { ring, owner, reach: reachM, x0, x1, y0, y1 }
}

/** Metres from a point to a car park, 0 inside it. */
function outsidePad(pad: Pad, x: number, y: number): number {
  let inside = false, best = Infinity // squared: Math.hypot at every edge was a quarter of the time a city took
  for (let i = 0, j = pad.ring.length - 1; i < pad.ring.length; j = i++) {
    const a = pad.ring[j], b = pad.ring[i], dx = b.x - a.x, dy = b.y - a.y, len2 = dx * dx + dy * dy
    if ((a.y > y) !== (b.y > y) && x < a.x + (dx * (y - a.y)) / dy) inside = !inside
    const t = len2 > 0 ? Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / len2)) : 0
    const ex = x - a.x - dx * t, ey = y - a.y - dy * t, d2 = ex * ex + ey * ey
    if (d2 < best) best = d2
  }
  return inside ? 0 : Math.sqrt(best)
}

function smoothstep(t: number): number {
  const k = Math.min(1, Math.max(0, t))
  return k * k * (3 - 2 * k)
}

/**
 * The corrected ground for a set of ground-level ways.
 *
 * Returns `(x, y, measuredM) → metres`, to be applied to the terrain, or null
 * when there is nothing to grade. `measuredM` is the ground at that point
 * before grading — the same surface `opts.groundM` reads. A point no street
 * reaches gives `measuredM` back, untouched.
 *
 * Where several ways reach the same point (a junction, two streets a few
 * metres apart) their levels are averaged by how far outside each one's own
 * edge the point is, and by precedence, and the strongest weight decides how
 * much of that the ground takes: the answer is continuous across the junction,
 * and on a street's own asphalt it is that street's level, whoever's bank
 * reaches it.
 */
export function createStreetGrading(...args: Parameters<typeof streetGradingSteps>): StreetGrading | null {
  return runToEnd(streetGradingSteps(...args))
}

/** `createStreetGrading`, handing the main thread back as it goes (see steps). */
export function* streetGradingSteps(
  ways: ReadonlyArray<GradedWay>,
  opts: StreetGradingOptions,
): Steps<StreetGrading | null> {
  const spacing = Math.max(0.5, opts.spacingM)
  const shoulder = Math.max(MIN_SHOULDER_M, spacing * SHOULDER_PER_SPACING)
  const minBank = spacing

  const real = ways.filter((w) => w.points.length >= 2 && w.halfWidthM > 0)
  const lines = yield* streetLevelSteps(real, opts.groundM)
  yield
  // Flat arrays: this is asked at every vertex of the ground.
  const seg: number[] = [], lineOf: number[] = []
  const cells = new Map<number, number[]>()
  const key = (cx: number, cy: number): number => (cx + 32768) * 65536 + (cy + 32768)
  /** By segment: a line runs on through ways of different widths. */
  const core: number[] = [], reaches: number[] = [], half: number[] = [], walk: number[] = [], padsAt: Array<number[] | null> = []
  const pads = (opts.pads ?? []).filter((p) => p.ring.length >= 3).map(padOf)
  lines.forEach((line, l) => {
    for (let i = 1; i < line.points.length; i++) {
      const a = line.points[i - 1], b = line.points[i]
      const index = lineOf.length, way = real[line.wayOf[i]], pave = way.pavementM ?? 0
      half.push(way.halfWidthM)
      core.push(way.halfWidthM + pave + shoulder)
      walk.push(Math.min(PAVED_ROOM_M, pave))
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2
      const own: number[] = []
      let hold = core[index]
      pads.forEach((p, k) => {
        const mine = p.owner < 0
          ? mx >= p.x0 && mx <= p.x1 && my >= p.y0 && my <= p.y1 && outsidePad(p, mx, my) === 0
          : ways[p.owner] === way && Math.max(a.x, b.x) >= p.x0 && Math.min(a.x, b.x) <= p.x1 && Math.max(a.y, b.y) >= p.y0 && Math.min(a.y, b.y) <= p.y1
        if (mine) { own.push(k); hold = Math.max(hold, p.reach + shoulder) }
      })
      padsAt.push(own.length ? own : null)
      const reach = hold + MAX_BANK_M
      reaches.push(reach)
      lineOf.push(l)
      seg.push(a.x, a.y, b.x - a.x, b.y - a.y, line.stationM[i - 1], line.stationM[i])
      for (let cy = Math.floor((Math.min(a.y, b.y) - reach) / CELL_M); cy <= Math.floor((Math.max(a.y, b.y) + reach) / CELL_M); cy++) {
        for (let cx = Math.floor((Math.min(a.x, b.x) - reach) / CELL_M); cx <= Math.floor((Math.max(a.x, b.x) + reach) / CELL_M); cx++) {
          const k = key(cx, cy), list = cells.get(k)
          if (list) list.push(index); else cells.set(k, [index])
        }
      }
    }
  })
  if (lineOf.length === 0) return null

  /** The passes of the street being read: distance, station, and how far off it went before each. */
  const passD: number[] = [], passI: number[] = [], passS: number[] = [], riseTo: number[] = []
  /**
   * The segments of a cell, less the streets that reach nothing of the square the
   * point is in. A street stays whole: how it passes by is read from all of it.
   */
  const squares = new Map<number, number[] | null>()
  const segmentsAt = (x: number, y: number): number[] | null => {
    const sx = Math.floor(x / SQUARE_M), sy = Math.floor(y / SQUARE_M), at = key(sx, sy), known = squares.get(at)
    if (known !== undefined) return known
    const list = cells.get(key(Math.floor(x / CELL_M), Math.floor(y / CELL_M))), kept: number[] = []
    const mx = (sx + 0.5) * SQUARE_M, my = (sy + 0.5) * SQUARE_M, corner = SQUARE_M * Math.SQRT1_2 + 0.01
    for (let n = 0; list && n < list.length;) {
      let end = n, near = false
      for (const line = lineOf[list[n]]; end < list.length && lineOf[list[end]] === line; end++) {
        if (near) continue
        const i = list[end], o = i * 6, dx = seg[o + 2], dy = seg[o + 3], px = mx - seg[o], py = my - seg[o + 1], len2 = dx * dx + dy * dy
        const t = len2 > 0 ? Math.min(1, Math.max(0, (px * dx + py * dy) / len2)) : 0, ex = px - dx * t, ey = py - dy * t, r = reaches[i] + corner
        near = ex * ex + ey * ey < r * r
      }
      if (near) for (let k = n; k < end; k++) kept.push(list[k])
      n = end
    }
    const said = kept.length ? kept : null
    squares.set(at, said)
    return said
  }

  const correct = (x: number, y: number, measuredM: number): number => {
    const list = segmentsAt(x, y)
    if (!list) return measuredM
    let sumW = 0, sumLevel = 0, strongest = 0
    /** One pass of a street by this point: how near, where along it, how much it counts. */
    const add = (line: number, seg: number, d: number, s: number, counts: number): void => {
      let beyond = d - core[seg], off = Infinity
      for (const k of padsAt[seg] ?? []) {
        // On its own pad a way's ground goes on to the edge: of the bays, or of the ramp's wall.
        const pad = pads[k]
        // Further from the pad than from the way itself, it changes nothing.
        const bx = Math.max(pad.x0 - x, 0, x - pad.x1), by = Math.max(pad.y0 - y, 0, y - pad.y1)
        if (bx * bx + by * by >= d * d) continue
        const e = outsidePad(pad, x, y), deep = Math.max(0, d - pad.reach - e)
        beyond = Math.min(beyond, e - shoulder + deep)
        off = Math.min(off, 1 + e + deep + PAD_FADE * Math.min(pad.reach, Math.max(0, d - half[seg])))
      }
      if (beyond >= MAX_BANK_M) return
      const level = lines[line].at(s)
      let w = 1
      if (beyond > 0) {
        // The bank is as wide as the height it makes up needs, and no wider:
        // a shallow correction is over in a mesh cell, a deep cut takes its run.
        const bank = Math.min(MAX_BANK_M, Math.max(minBank, Math.abs(measuredM - level) * BANK_RUN))
        w = 1 - smoothstep(beyond / bank)
        if (w <= 0) return
      }
      // WHOSE GROUND IS THIS? The bank of one street must not argue with the
      // bench of another (the weight, steeply), the wider one sets the level
      // (precedence), and each point belongs to the street whose EDGE is
      // nearest: a shoulder is wider than the gap between two hillside streets,
      // and an even share put the step in the narrower one's carriageway.
      // The pavement goes with its kerb, so it counts as little further off.
      const past = Math.max(0, d - half[seg]), walked = Math.min(past, walk[seg])
      off = Math.min(off, 1 + past - 0.85 * walked)
      const w3 = w * w * w, o3 = off * off * off
      const share = (counts * w3 * w3 * precedence(half[seg])) / (o3 * o3)
      sumW += share
      sumLevel += share * level
      if (w * counts > strongest) strongest = w * counts
    }
    // ONE answer per street — its nearest point — and only then a blend between
    // streets. Averaging every segment in reach smeared a climbing street along
    // its own length, so its bench was no longer level across. A street that
    // comes back (a hairpin) passes twice, and each pass is a street of its own:
    // taking the nearer one alone left a step along the middle of the bend.
    const flush = (line: number): void => {
      let best = Infinity
      for (let i = 0; i < passes; i++) if (passD[i] < best) best = passD[i]
      for (let i = 0; i < passes; i++) {
        // Out of reach, and most streets of a cell are: `add` would say so, after the walk below.
        if (passD[i] - core[passI[i]] >= MAX_BANK_M && !padsAt[passI[i]]) continue
        // How far off the street goes between this pass and a nearer one: a
        // pass that has only just parted from its neighbour counts for little.
        let parted = Infinity
        for (const way of [-1, 1]) {
          let rise = 0
          for (let k = i; k >= 0 && k < passes; k += way) {
            if (k !== i && (passD[k] < passD[i] || (passD[k] === passD[i] && k < i))) { parted = Math.min(parted, rise - passD[i]); break }
            rise = Math.max(rise, way < 0 ? riseTo[k] : k + 1 < passes ? riseTo[k + 1] : 0)
          }
        }
        // As near as the nearest, it counts the same: or the two would swap at once.
        const counts = Math.min(1, Math.max(parted / PARTED_M, 1 - 2 * (passD[i] - best)))
        if (counts > 0) add(line, passI[i], passD[i], passS[i], counts)
      }
      passes = 0
    }
    // A cell's list is in segment order and a street's segments are contiguous,
    // so the streets arrive one after another.
    let passes = 0, line = -1, last = -2, falling = true, before = Infinity
    for (let n = 0; n < list.length; n++) {
      const i = list[n], o = i * 6
      if (lineOf[i] !== line) { if (line >= 0) flush(line); line = lineOf[i]; last = -2 }
      const dx = seg[o + 2], dy = seg[o + 3], px = x - seg[o], py = y - seg[o + 1]
      const len2 = dx * dx + dy * dy
      const t = len2 > 0 ? Math.min(1, Math.max(0, (px * dx + py * dy) / len2)) : 0
      const ex = px - dx * t, ey = py - dy * t, fx = px - dx, fy = py - dy
      const d = Math.sqrt(ex * ex + ey * ey), end = Math.sqrt(fx * fx + fy * fy)
      // A new pass: the street left the cell and came back, or turned towards us.
      if (i !== last + 1 || (!falling && d < before - 1e-6)) {
        riseTo[passes] = i !== last + 1 ? Infinity : before
        passD[passes] = Infinity
        passes++
      }
      if (d < passD[passes - 1]) { passD[passes - 1] = d; passI[passes - 1] = i; passS[passes - 1] = seg[o + 4] + (seg[o + 5] - seg[o + 4]) * t }
      falling = end <= d + 1e-6
      before = end
      last = i
    }
    if (line >= 0) flush(line)
    if (sumW <= 0) return measuredM
    return measuredM + (sumLevel / sumW - measuredM) * strongest
  }
  return Object.assign(correct, {
    *asphalt(visit: (x: number, y: number, levelM: number) => void): Steps<void> {
      for (const line of lines) {
        yield
        for (let i = 1; i < line.points.length; i++) {
          const a = line.points[i - 1], b = line.points[i], len = line.stationM[i] - line.stationM[i - 1]
          if (!(len > 0)) continue
          const way = real[line.wayOf[i]]
          const out = way.halfWidthM + KERB_ROOM_M + Math.min(PAVED_ROOM_M, way.pavementM ?? 0), across = Math.max(2, Math.ceil((2 * out) / 1.6))
          const ux = (b.x - a.x) / len, uy = (b.y - a.y) / len, n = Math.ceil(len / 1.6)
          for (let k = 0; k <= n; k++) {
            const s = (k / n) * len, level = line.at(line.stationM[i - 1] + s)
            for (let c = 0; c <= across; c++) {
              const v = -out + (2 * out * c) / across
              visit(a.x + ux * s - uy * v, a.y + uy * s + ux * v, level)
            }
          }
        }
      }
    },
  })
}
