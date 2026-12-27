// ─── sunk-ways ────────────────────────────────────────────────────────────────
// HOW FAR BELOW THE STREET A SUNK WAY RUNS, AND WHERE IT COMES BACK UP.
//
// OSM says a way is in a tunnel or in a cutting. It does not say how deep. The
// old answer (seven metres, plus five and a half per `layer`) had two faults
// that could be seen: `layer=-4` put a city underpass 23 m down, so its ramps
// needed 235 m and swallowed every street round the mouth; and the descent was
// spread INSIDE the bore, so at the mouth itself the road was still near the
// street and there was no mouth to draw.
//
// What decides the depth is what has to fit: at the mouth, a vehicle's headroom
// plus the slab above it; under a street that crosses the cutting, the same. So
// the depth is asked for exactly there, and the ramp follows from it: a cone of
// legal grade spread over the road network from each of those points
// (Dijkstra), until it reaches the ground.
//
// The ramp may not pull down a street that is plainly at grade. A node where a
// side street or a footpath joins HOLDS the ramp: it has to be back up by
// there, and gets steeper if that is what it takes.
//
// Every number that comes out is an ESTIMATE, never a survey.
//
// PURE: metres in, metres out.

import { CROSSING_CLEARANCE_M, DEFAULT_TRENCH_DEPTH_M, DEFAULT_TUNNEL_DEPTH_M,
  type FunctionalType, type StructureType } from './vertical'
import { CAR_ROOF_M, type CarParkWay } from './parking-access'
import { bedOf } from './road-context'

/** Steepest a road is taken through a mountain from mouth to mouth. */
const MOUNTAIN_GRADE = 0.055
/** A bore this long, with this much hill over it within so many metres of its mouth, goes in level. */
const HILL_BORE_M = 120, HILL_RISE_M = 18, HILL_WITHIN_M = 150
/** Slab over a sunk way: what lies between the headroom and the street, metres. */
export const ROOF_M = 0.9
/** Grades of an approach: what is wanted, and the most a held one may take. */
export const RAMP_GRADE: Record<FunctionalType, { want: number; max: number }> = {
  road: { want: 0.09, max: 0.17 },
  railway: { want: 0.035, max: 0.07 },
  pedestrian: { want: 0.25, max: 0.25 },
  water: { want: 0.02, max: 0.02 },
}
/** The ramp of a car park: steep, because cars crawl down it and its site is short. */
const CAR_RAMP_GRADE = { want: 0.145, max: 0.21 }
/** From one floor of a car park to the next, metres. */
const CAR_STOREY_M = 3
/** Farther than this from the mouth a node no longer matters to its ramp, metres. */
const HOLD_SEARCH_M = 160
/** A cutting the elevation already shows is not dug a second time, metres. */
const SHOWN_CUT_M = 2
/** A mouth may stand this far under the road as measured outside it, to let a lorry in, metres. */
const MOUTH_UNDER_M = 1.6
/** And never less than this from the road to the street over the mouth, metres. */
const LEAST_COVER_M = 4.8
/** Share of its grade by which a ramp up a hillside gains on the hill. */
const GAIN = 0.6
/** Where the banks of a cutting are read, each side of the way, metres. */
const FLANK_M = 16

export interface SunkWay {
  functional: FunctionalType
  structure: StructureType
  /** Densified plan points, metres in any planar frame. */
  points: ReadonlyArray<{ x: number; y: number }>
  stationM: ReadonlyArray<number>
  groundM: ReadonlyArray<number>
  /** Topological node of each point: shared vertices share an id. */
  node: ReadonlyArray<number>
  /** Stations where a way AT GROUND LEVEL passes over this one, metres. */
  underGroundWayAt: ReadonlyArray<number>
  /** Sunk ways that pass over this one: index, station along them and along this. */
  underSunk?: ReadonlyArray<{ way: number; stationM: number; underStationM: number }>
  layer?: number
  carPark?: CarParkWay
}

export interface SunkSolution {
  /** Target elevation per point, NaN where the way keeps the ground. */
  elevationM: Float64Array[]
  /** Steepest grade each way was given, 0 where it has no ramp. */
  grade: number[]
}

const isSunk = (s: StructureType): boolean => s === 'tunnel' || s === 'trench'
const gradeOf = (w: SunkWay): { want: number; max: number } => (w.carPark ? CAR_RAMP_GRADE : RAMP_GRADE[w.functional])
/** Headroom and slab: what has to fit between the road and the street over it. */
const fitM = (w: SunkWay): number => (w.carPark ? w.carPark.headroomM + CAR_ROOF_M : CROSSING_CLEARANCE_M[w.functional] + ROOF_M)
const isDriven = (f: FunctionalType): boolean => f === 'road' || f === 'railway'

interface Seed { node: number; way: number; at: number; z: number; ground: number }

export function solveSunkWays(
  ways: ReadonlyArray<SunkWay>,
  groundAt: (x: number, y: number) => number,
): SunkSolution {
  const elevationM = ways.map((w) => new Float64Array(w.points.length).fill(NaN))
  const grade = ways.map(() => 0)
  if (!ways.some((w) => isSunk(w.structure))) return { elevationM, grade }

  /** Every (way, point) at a node, driven and walked ways alike. */
  const at = new Map<number, Array<{ w: number; i: number }>>()
  ways.forEach((w, k) => {
    for (let i = 0; i < w.node.length; i++) {
      const list = at.get(w.node[i])
      if (list) list.push({ w: k, i }); else at.set(w.node[i], [{ w: k, i }])
    }
  })
  /** The other ways of the same kind at a way's end, by how they are carried. */
  const joins = (k: number, i: number): { sunk: boolean; open: boolean } => {
    const out = { sunk: false, open: false }
    for (const o of at.get(ways[k].node[i]) ?? []) {
      if (o.w === k || ways[o.w].functional !== ways[k].functional) continue
      if (isSunk(ways[o.w].structure)) out.sunk = true; else out.open = true
      if (ways[o.w].structure === 'trench') out.open = true
    }
    return out
  }
  // ── What the road is already known to do (road-context) ────────────────────
  /** Level per point where the sunk road was followed there, NaN elsewhere. */
  const followed = ways.map((w): Float64Array | null => {
    if (w.functional !== 'road' || w.structure === 'tunnel' || w.carPark || w.points.length < 2) return null
    const z = w.points.map((p, i) => {
      const a = w.points[Math.max(0, i - 1)], b = w.points[Math.min(w.points.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1
      return bedOf(groundAt, p.x, p.y, { x: (b.x - a.x) / l, y: (b.y - a.y) / l })
    })
    return z.some((v, i) => !Number.isNaN(v) && (!Number.isNaN(z[i - 1]) || !Number.isNaN(z[i + 1]))) ? Float64Array.from(z) : null
  })
  const lower = (k: number, i: number, z: number): void => {
    const e = elevationM[k]
    if (!(e[i] <= z)) e[i] = z
  }

  const seeds: Seed[] = []
  const seed = (k: number, i: number, z: number): void => {
    const g = ways[k].groundM[i]
    if (g - z < 0.3) return
    seeds.push({ node: ways[k].node[i], way: k, at: i, z, ground: g })
  }

  // ── What has to fit, and where ─────────────────────────────────────────────
  /** Mouth elevation per tunnel end: [first point, last point], NaN = no mouth. */
  const mouths = new Map<number, [number, number]>()
  ways.forEach((w, k) => {
    const n = w.points.length, total = w.stationM[n - 1]
    if (n < 2 || !isSunk(w.structure)) return
    const need = fitM(w)
    if (w.structure === 'tunnel') {
      const ends: [number, number] = [NaN, NaN]
      for (const e of [0, 1] as const) {
        const i = e === 0 ? 0 : n - 1
        // Behind a garage door the descent is inside the building.
        if (!joins(k, i).open || w.carPark?.door?.[e]) continue
        const g0 = w.groundM[i]
        if (!isDriven(w.functional)) { ends[e] = g0; continue }
        // The roof has to fit just INSIDE the mouth: into a hillside the road
        // goes in level, under a square it has to go down first.
        let inside = -Infinity, hill = -Infinity
        for (let j = 0; j < n; j++) {
          const d = e === 0 ? w.stationM[j] : total - w.stationM[j]
          if (d <= 22) inside = Math.max(inside, w.groundM[j])
          if (d <= HILL_WITHIN_M) hill = Math.max(hill, w.groundM[j])
        }
        // Where a hill rises behind it, the earth is on the vault and not the road in the
        // earth, however gently it begins: the relief gets the rest of it (tunnel-ground).
        const intoHill = total >= HILL_BORE_M && hill - g0 >= HILL_RISE_M
        ends[e] = intoHill ? g0 : Math.min(g0, inside - need)
        if (intoHill) { seed(k, i, g0); continue }
        // Where the road outside was measured, the mouth goes with it, as far as
        // a vehicle still gets in.
        for (const o of at.get(w.node[i]) ?? []) {
          const known = followed[o.w]?.[o.i]
          if (known !== undefined && !Number.isNaN(known)) ends[e] = Math.min(g0, known, inside - LEAST_COVER_M, Math.max(ends[e], known - MOUTH_UNDER_M))
        }
        seed(k, i, ends[e])
      }
      mouths.set(k, ends)
    } else if (isDriven(w.functional)) {
      for (const s of w.underGroundWayAt) {
        let j = 0
        while (j < n - 2 && w.stationM[j + 1] < s) j++
        // A road that was followed already has room there, or comes up to that street.
        if (followed[k] && !Number.isNaN(followed[k]![j]) && !Number.isNaN(followed[k]![j + 1])) continue
        for (const i of [j, j + 1]) seed(k, i, w.groundM[i] - need)
      }
    }
  })

  // ── The ramps ──────────────────────────────────────────────────────────────
  // A slip road leaves a sunk road at the level that has there, and climbs.
  ways.forEach((w, k) => {
    const own = followed[k]
    if (!own) return
    for (let i = 0; i < own.length; i++) {
      if (!(w.groundM[i] - own[i] > 0.4)) continue
      for (const o of at.get(w.node[i]) ?? []) {
        const s = ways[o.w].structure
        if (o.w !== k && !followed[o.w] && ways[o.w].functional === 'road' && (s === 'ground' || s === 'covered')) seed(o.w, o.i, own[i])
      }
    }
  })
  const passable = (k: number, f: FunctionalType): boolean => {
    const w = ways[k]
    return w.functional === f && (w.structure === 'ground' || w.structure === 'covered' || w.structure === 'trench')
  }
  const dirFrom = (k: number, i: number, j: number): { x: number; y: number } => {
    const a = ways[k].points[i], b = ways[k].points[j]
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1
    return { x: (b.x - a.x) / l, y: (b.y - a.y) / l }
  }
  /** Does the street at this node stay where it is? 2 surely, 1 if it can, 0 no. */
  const holds = (node: number, f: FunctionalType, from: { w: number; i: number }, v: { x: number; y: number }): number => {
    let hold = 0
    for (const o of at.get(node) ?? []) {
      const w = ways[o.w]
      if (isSunk(w.structure)) { if (w.structure === 'tunnel') return 0; continue }
      if (w.functional !== f) { hold = 2; continue }
      for (const j of [o.i - 1, o.i + 1]) {
        if (j < 0 || j >= w.points.length || (o.w === from.w && j === from.i)) continue
        const a = dirFrom(o.w, o.i, j), dot = a.x * v.x + a.y * v.y
        if (Math.abs(dot) < 0.64) hold = 2
        else if (dot < 0) hold = Math.max(hold, 1)
      }
    }
    return hold
  }
  type Visit = { w: number; i: number; d: number }
  /** Walk the open network from a seed, nearest first. `visit` false = no farther. */
  const walk = (s: Pick<Seed, 'node' | 'way' | 'at'>, f: FunctionalType, reach: number,
    visit: (v: Visit, dir: { x: number; y: number } | null, from: { w: number; i: number }) => boolean,
    along: (k: number, f: FunctionalType) => boolean = passable): void => {
    const done = new Set<number>()
    const queue: Array<Visit & { dir: { x: number; y: number } | null; from: { w: number; i: number } }> =
      [{ w: s.way, i: s.at, d: 0, dir: null, from: { w: -1, i: -1 } }]
    while (queue.length) {
      let q = 0
      for (let k = 1; k < queue.length; k++) if (queue[k].d < queue[q].d) q = k
      const here = queue.splice(q, 1)[0]
      const node = ways[here.w].node[here.i]
      if (done.has(node)) continue
      done.add(node)
      if (!visit(here, here.dir, here.from)) continue
      for (const o of at.get(node) ?? []) {
        if (!along(o.w, f)) continue
        for (const j of [o.i - 1, o.i + 1]) {
          if (j < 0 || j >= ways[o.w].points.length) continue
          const d = here.d + Math.abs(ways[o.w].stationM[j] - ways[o.w].stationM[o.i])
          if (d <= reach && !done.has(ways[o.w].node[j])) {
            queue.push({ w: o.w, i: j, d, dir: dirFrom(o.w, o.i, j), from: { w: o.w, i: o.i } })
          }
        }
      }
    }
  }
  for (const s of seeds) {
    const f = ways[s.way].functional
    const { want, max } = gradeOf(ways[s.way])
    let sure = Infinity, maybe = Infinity
    walk(s, f, HOLD_SEARCH_M, (v, dir, from) => {
      if (!dir) return true
      const h = holds(ways[v.w].node[v.i], f, from, dir)
      if (h === 2) sure = Math.min(sure, v.d)
      else if (h === 1) maybe = Math.min(maybe, v.d)
      return h !== 2
    })
    // Of a car park it is known where its drive leaves the street (parking-seat).
    const run = ways[s.way].carPark?.runM?.[s.at === 0 ? 0 : 1]
    if (run) { sure = run; maybe = Infinity }
    const rise = s.ground - s.z
    // A split that is far enough away is where the lane starts to go down.
    const stop = Math.min(sure, rise / maybe <= (want + max) / 2 ? maybe : Infinity)
    const g = Math.min(max, Math.max(want, rise / stop))
    const z = Math.max(s.z, s.ground - g * stop)
    if (z !== s.z) {
      // No room to get that deep: the mouth stands higher than it should.
      const m = mouths.get(s.way)
      if (m) m[s.at === 0 ? 0 : 1] = z
    }
    walk(s, f, rise / g + 40, (v) => {
      const w = ways[v.w]
      // Out of a passage into rising ground a road climbs with the hill, as steep as a ramp may be:
      // at the grade of a level place it never caught up, and ran on between walls for ever.
      const uphill = f === 'road' && v.d > 0 ? Math.min(z + max * v.d, w.groundM[v.i] - Math.max(0, rise - g * GAIN * v.d)) : -Infinity
      const level = Math.max(z + g * v.d, uphill)
      if (level >= w.groundM[v.i] - 0.02) return v.d === 0
      for (const o of at.get(w.node[v.i]) ?? []) {
        if (!passable(o.w, f)) continue
        lower(o.w, o.i, level)
        grade[o.w] = Math.max(grade[o.w], v.d > 0 ? Math.min(max, Math.max(g, (level - z) / v.d)) : g)
      }
      return true
    })
  }
  for (let k = 0; k < ways.length; k++) {
    const own = followed[k], w = ways[k]
    if (!own) continue
    let steep = 0
    for (let i = 0; i < own.length; i++) {
      if (Number.isNaN(own[i])) continue
      if (i && !Number.isNaN(own[i - 1])) steep = Math.max(steep, Math.abs(own[i] - own[i - 1]) / Math.max(1, w.stationM[i] - w.stationM[i - 1]))
      if (w.groundM[i] - own[i] > 0.05) lower(k, i, own[i])
    }
    grade[k] = Math.max(grade[k], RAMP_GRADE.road.want, steep * 1.05)
  }

  // ── The bores ──────────────────────────────────────────────────────────────
  // Level inside, as deep as what they pass under asks for, and never so deep
  // near a mouth that the road could not get down there: the mouth is what is
  // seen, so it is the bore that gives way.
  const inBore = (k: number, f: FunctionalType): boolean => ways[k].functional === f && ways[k].structure === 'tunnel'
  const highest = ways.map((w) => new Float64Array(w.points.length).fill(Infinity))
  const deepest = ways.map((w) => new Float64Array(w.points.length).fill(-Infinity))
  const spread = (k: number, i: number, reach: number, set: (w: number, i: number, d: number) => void): void => {
    walk({ node: ways[k].node[i], way: k, at: i }, ways[k].functional, reach, (v) => {
      for (const o of at.get(ways[v.w].node[v.i]) ?? []) if (inBore(o.w, ways[k].functional)) set(o.w, o.i, v.d)
      return true
    }, inBore)
  }
  for (const [k, ends] of mouths) for (const e of [0, 1] as const) {
    const m = ends[e], { max } = gradeOf(ways[k])
    if (!Number.isFinite(m)) continue
    spread(k, e === 0 ? 0 : ways[k].points.length - 1, 24 / max, (w, i, d) => {
      highest[w][i] = Math.min(highest[w][i], m + max * d)
      deepest[w][i] = Math.max(deepest[w][i], m - max * d)
    })
  }
  const bed = ways.map((w) => {
    if (w.structure !== 'tunnel') return NaN
    const low = [...w.groundM].sort((a, b) => a - b)[w.points.length >> 2]
    if (w.carPark) return low - fitM(w) - 0.6 - CAR_STOREY_M * Math.max(0, -(w.layer ?? 0) - 1)
    return low - (isDriven(w.functional) ? DEFAULT_TUNNEL_DEPTH_M : CROSSING_CLEARANCE_M.pedestrian + ROOF_M)
  })
  // THROUGH A MOUNTAIN IT GOES FROM MOUTH TO MOUTH. What is over it says nothing of how high
  // it runs: read from the hill, the road tunnel of Envalira lay a hundred metres over both
  // its ends, and the road outside climbed a wall to reach it. An end that nothing meets is
  // where the download stops, not the road: it comes out about there, as low as the ground is.
  const straight = ways.map((w) => new Float64Array(w.points.length).fill(Infinity))
  {
    const near = ways.map((w) => w.points.map(() => ({ z: 0, by: 0 }))), loose: Array<{ k: number; i: number; z: number }> = []
    for (let k = 0; k < ways.length; k++) {
      const w = ways[k], n = w.points.length
      if (w.structure !== 'tunnel' || w.carPark || !isDriven(w.functional) || n < 2) continue
      for (const e of [0, 1] as const) {
        const i = e === 0 ? 0 : n - 1, j = joins(k, i)
        const m = mouths.get(k)?.[e] ?? NaN
        if (Number.isFinite(m)) spread(k, i, Infinity, (o, p, d) => { const q = near[o][p], by = 1 / Math.max(0.5, d); q.z += m * by; q.by += by })
        else if (!j.sunk && !j.open) loose.push({ k, i, z: w.groundM[i] - fitM(w) })
      }
    }
    // …unless no road could climb to it: then it is the hill, cut by the edge of the map.
    for (const { k, i, z } of loose) {
      const q = near[k][i]
      if (q.by > 0 && Math.abs(z - q.z / q.by) * q.by < MOUNTAIN_GRADE) spread(k, i, Infinity, (o, p, d) => { const r = near[o][p], by = 1 / Math.max(0.5, d); r.z += z * by; r.by += by })
    }
    for (const [k, list] of near.entries()) list.forEach((q, i) => { if (q.by > 0) straight[k][i] = q.z / q.by })
    // Only a line with a mouth that is seen: of a metro cut at the edge nothing is known.
    const seen = new Set<number>()
    for (const [k, ends] of mouths) for (const e of [0, 1] as const) if (Number.isFinite(ends[e])) spread(k, e === 0 ? 0 : ways[k].points.length - 1, Infinity, (o) => { seen.add(o) })
    for (let k = 0; k < ways.length; k++) if (!seen.has(k)) straight[k].fill(Infinity)
  }
  const bedAt = (k: number, i: number): number => Math.min(bed[k], straight[k][i])
  const boreZ = (k: number, i: number): number => Math.max(deepest[k][i], Math.min(highest[k][i], bedAt(k, i)))
  // From the top down, so what passes under a bore finds it already in place.
  const order = ways.map((_, k) => k).sort((a, b) => (ways[b].layer ?? 0) - (ways[a].layer ?? 0) || a - b)
  for (const k of order) {
    const w = ways[k]
    if (w.structure !== 'tunnel') continue
    const { max } = gradeOf(w)
    for (const o of w.underSunk ?? []) {
      let j = 0
      while (j < ways[o.way].stationM.length - 1 && ways[o.way].stationM[j + 1] < o.stationM) j++
      const over = ways[o.way].structure === 'tunnel' ? boreZ(o.way, j) : ways[o.way].groundM[j] - DEFAULT_TRENCH_DEPTH_M
      const need = over - fitM(w)
      let i = 0
      while (i < w.stationM.length - 1 && w.stationM[i + 1] < o.underStationM) i++
      if (need >= bedAt(k, i)) continue
      for (const at of [i, Math.min(i + 1, w.points.length - 1)]) spread(k, at, (bedAt(k, i) - need) / max + 1, (v, n, d) => {
        highest[v][n] = Math.min(highest[v][n], need + max * d)
      })
    }
  }

  // ── The sunk ways themselves ───────────────────────────────────────────────
  ways.forEach((w, k) => {
    const n = w.points.length, total = w.stationM[n - 1]
    if (n < 2) return
    const { want, max } = gradeOf(w)
    if (w.structure === 'tunnel') {
      const [a, b] = mouths.get(k) ?? [NaN, NaN]
      for (let i = 0; i < n; i++) elevationM[k][i] = boreZ(k, i)
      // Both ends exactly: two mouths closer than the grade allows still meet
      // the roads they belong to.
      if (Number.isFinite(a)) elevationM[k][0] = a
      if (Number.isFinite(b)) elevationM[k][n - 1] = b
      grade[k] = Math.max(max, Number.isFinite(a) && Number.isFinite(b) && total > 0 ? Math.abs(a - b) / total : 0)
      return
    }
    if (w.structure !== 'trench') return
    grade[k] = Math.max(grade[k], want)
    if (!isDriven(w.functional)) return
    // A cutting comes up to the street inside its own length, unless the way
    // it joins is sunk too, or the map simply ends there.
    const ramp = [0, n - 1].map((i) => { const j = joins(k, i); return j.open && !j.sunk })
    for (let i = 0; i < n; i++) {
      if (followed[k] && !Number.isNaN(followed[k]![i])) { lower(k, i, w.groundM[i]); continue }
      const p = w.points[i], q = w.points[Math.min(n - 1, i + 1)], o = w.points[Math.max(0, i - 1)]
      const l = Math.hypot(q.x - o.x, q.y - o.y) || 1
      const nx = -(q.y - o.y) / l, ny = (q.x - o.x) / l
      const banks = Math.min(groundAt(p.x + nx * FLANK_M, p.y + ny * FLANK_M), groundAt(p.x - nx * FLANK_M, p.y - ny * FLANK_M))
      const shown = Math.max(0, banks - w.groundM[i])
      let depth = shown >= SHOWN_CUT_M ? 0 : (w.carPark ? fitM(w) : DEFAULT_TRENCH_DEPTH_M) - shown
      if (ramp[0]) depth = Math.min(depth, want * w.stationM[i])
      if (ramp[1]) depth = Math.min(depth, want * (total - w.stationM[i]))
      lower(k, i, w.groundM[i] - depth)
    }
  })
  return { elevationM, grade }
}
