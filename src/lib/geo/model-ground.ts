// ─── model-ground ─────────────────────────────────────────────────────────────
// HOW A MODEL MEETS THE STREET, read from its own geometry.
//
// A plan is not a volume. A station has the plan of a block and touches the
// street only where its stairs come up; a house has the same plan and replaces
// all the ground it stands on. The outline alone cannot tell them apart, so the
// model is looked at from above, cell by cell, against the ground it stands in:
//
//   floor   its own surface is the street here (ground floor, paving): the
//           mapped ground goes, or it would lie over the model's
//   open    nothing of the model covers a stair, a ramp, a light well or a road
//           in its cutting that comes up to the street: the ground is open here
//   above   something of it stands over the ground
//   below   something of it lies under the ground
//
// Everything else stays the city's. The answer is rings in WORLD x/z.
//
// PURE: triangles and a ground height in, rings out. No scene, no materials.

import { simplifyRing, traceRings, type Pt } from './footprint/project-footprint'
import { axisLength, middleLine, type AxisPoint } from './tunnel-axis'

export type GroundZone = 'floor' | 'open'
export interface GroundRing {
  zone: GroundZone
  /** What opens it: stairs and escalators, a ramp, or a yard that lets light down. */
  by: 'floor' | 'stairs' | 'ramp' | 'well'
  outer: Pt[]
  holes: Pt[][]
  areaM2: number
}
export interface ModelGround {
  rings: GroundRing[]
  /** Where a stair, an escalator or a ramp down starts at the street. */
  mouths: Pt[]
  /** Outlines of what stands over the ground, and of what lies under it. */
  above: Pt[][]
  below: Pt[][]
  /** Outlines of all that is its own at the street or over it: a garden in terraces is seldom level with the map. */
  own?: Pt[][]
  /** Highest and lowest point against the ground under them, metres. */
  topM: number
  bottomM: number
  /** World height of the lowest point. */
  minY: number
  /** The model's box in the direction it is drawn in: four corners. */
  box: Pt[]
  /** Level the model has at a point, world Y: its highest surface at or under the street. */
  surfaceAt(x: number, z: number): number | null
  /** The highest thing the model has there, however far over the ground. */
  peakAt?(x: number, z: number): number | null
  /** The model has solid matter through the street level here: a wall, a parapet. */
  solidAt(x: number, z: number): boolean
  /**
   * Where the model has a road in a tube that goes into the hill: world Y the ground should have
   * there at least, so that no lining stands out of the slope. Null elsewhere. See overBore.
   */
  hillAt?(x: number, z: number): number | null
  /** World Y of the road inside a model's own tube, a couple of metres past its edges too. Null elsewhere. */
  boreRoadAt?(x: number, z: number): number | null
  /** The middle of each road that goes through a tube of the model, its open approach too: see tunnel-axis. */
  boreLines?: AxisPoint[][]
  /** It brings the ground it stands on: layers of earth, or what was put back and dug out. */
  earth?: boolean
  /** Share of its plan that is wholly under the ground, 0 to 1. */
  buried?: number
}

/** At most this far over the ground a surface still is the ground. */
const LEVEL_M = 0.6
/** And so much more where the ground under it rises, at most. */
const SLOPE_LEVEL_M = 0.9
/** A step or a ramp this close to the street comes up to it. */
const REACHES_M = 0.8
/** The same where its parapets come out of the pavement: the street slopes and the model does not. */
const REACHES_HELD_M = 1.8
/** Under a roof this large a stair is inside a building, and nobody's way in from the street. */
const INDOORS_M2 = 60
const CIRCULATION = /^IFC(STAIR|STAIRFLIGHT|RAMP|RAMPFLIGHT|TRANSPORTELEMENT)$/
const RAMP = /^IFCRAMP/
/** Drawn in a file, but nothing anyone stands on or under. */
export const NO_MATTER = /^IFC(SITE|SPACE|OPENINGELEMENT|ANNOTATION|GRID|BUILDING|BUILDINGSTOREY|PROJECT|VIRTUALELEMENT|GEOGRAPHICELEMENT|SPATIALZONE)$/i

/** A carriageway: under the open sky it is its own ground, however deep it is cut. */
const ROADBED = /^IFC(PAVEMENT|COURSE)$/
/** A cutting this deep needs its own sides in the model; without them it is a road in a tunnel nobody drew. */
const CUT_ALONE_M = 3

/** The same in a file that has no such class, once it is known to be a road or a tunnel. */
const ROADBED_LOOSE = /^IFC(SLAB|BUILDINGELEMENTPROXY|CIVILELEMENT|PLATE)$/
/** Under this much over the carriageway nobody has a tube, metres; and so much hill makes it a tunnel and not a canopy. */
const BORE_CLEAR_M = 4, BORE_HILL_M = 3

/** Ground a file brings with it, with what is dug out of it. Beside a road or a tunnel a fill is only a part of the works. */
const STRATUM = /^IFC(GEOTECHNICALSTRATUM|SOLIDSTRATUM|VOIDSTRATUM|GEOMODEL|GEOSLICE)$/
const EARTHWORKS = /^IFC(EARTHWORKSFILL|EARTHWORKSCUT|REINFORCEDSOIL)$/
/** At its edge the relief of the map stays where it lies this much over the file's, for this far in: a rim that runs out under the grass. */
const RIM_UNDER_M = 0.2, RIM_M = 1.5

const F_UP = 1, F_WAY = 2, F_RAMP = 4, F_SLAB = 8, F_ROAD = 16, F_EARTH = 32
const CELL_M = 0.2
const MAX_CELLS = 900_000

/** The two directions a drawing is made in: edge lengths, folded to a quarter turn. */
export function drawingAngle(tris: ArrayLike<number>): number {
  const Q = Math.PI / 2, N = 180, bins = new Float64Array(N)
  const each = (use: (a: number, l: number) => void): void => {
    for (let i = 0; i + 8 < tris.length; i += 9) for (const [p, q] of [[0, 3], [3, 6], [6, 0]] as const) {
      const dx = tris[i + q] - tris[i + p], dz = tris[i + q + 2] - tris[i + p + 2], l = Math.hypot(dx, dz)
      if (l < 0.3 || Math.abs(tris[i + q + 1] - tris[i + p + 1]) > l * 0.01) continue
      use((((Math.atan2(dz, dx) % Q) + Q) % Q), l)
    }
  }
  each((a, l) => { bins[Math.floor((a / Q) * N) % N] += l })
  let best = 0
  for (let i = 1; i < N; i++) if (bins[i] > bins[best]) best = i
  if (bins[best] === 0) return 0
  const mid = ((best + 0.5) / N) * Q
  let sum = 0, w = 0
  each((a, l) => {
    let d = a - mid
    if (d > Q / 2) d -= Q; else if (d < -Q / 2) d += Q
    if (Math.abs(d) < (1.5 / N) * Q) { sum += d * l; w += l }
  })
  return mid + (w > 0 ? sum / w : 0)
}

/**
 * The model from above. Feed it triangles (`add`), then ask (`finish`).
 * `bounds` in world metres; `angle` from `drawingAngle`.
 */
/** Ground left standing within an opening is no smaller than this. */
const ISLAND_M2 = 4

export class ModelGroundRaster {
  private readonly c: number
  private readonly s: number
  private readonly cell: number
  private readonly u0: number
  private readonly v0: number
  readonly w: number
  readonly h: number
  /** Highest surface at or under the street, and what it is. */
  private readonly hi: Float32Array
  private readonly flag: Uint8Array
  /** Lowest surface over it, and whether that one faces up (the top of something solid). */
  private readonly lo: Float32Array
  private readonly loUp: Uint8Array
  private readonly low: Float32Array
  /** The same with the feet of upright walls; only for a road or a tunnel. */
  private readonly foot: Float32Array | null
  /** Highest surface of all, and the carriageway: the lowest of its class that faces up. */
  private readonly peak: Float32Array
  private readonly bed: Float32Array
  private readonly ground: Float32Array
  /** Top of the earth the model brings; null while there is none. */
  private earth: Float32Array | null = null
  /** Where the drawing really has edges, to put the traced outline back on them. */
  private readonly us = new Set<number>()
  private readonly vs = new Set<number>()
  private minY = Infinity
  private topM = -Infinity
  private bottomM = Infinity

  constructor(
    readonly angle: number, plan: ReadonlyArray<{ x: number; z: number }>,
    groundAt: (x: number, z: number) => number | null, fallbackY: number,
    /** What the triangles and the plan are relative to: far-off grids do not fit in a float. */
    private readonly origin: { x: number; z: number } = { x: 0, z: 0 },
    /** What a carriageway may be written as in this file. */
    private readonly roadbed: RegExp = ROADBED,
    /** The file is known to be of a road or a tunnel. */
    private readonly works: boolean = false,
  ) {
    this.c = Math.cos(angle); this.s = Math.sin(angle)
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity
    for (const p of plan) {
      const u = p.x * this.c + p.z * this.s, v = -p.x * this.s + p.z * this.c
      u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v)
    }
    let cell = CELL_M
    while (((u1 - u0) / cell + 6) * ((v1 - v0) / cell + 6) > MAX_CELLS) cell *= 1.4
    this.cell = cell; this.u0 = u0 - 3 * cell; this.v0 = v0 - 3 * cell
    this.w = Math.ceil((u1 - u0) / cell) + 6; this.h = Math.ceil((v1 - v0) / cell) + 6
    const n = this.w * this.h
    this.hi = new Float32Array(n).fill(-Infinity); this.flag = new Uint8Array(n)
    this.lo = new Float32Array(n).fill(Infinity); this.loUp = new Uint8Array(n)
    this.low = new Float32Array(n).fill(Infinity); this.foot = works ? new Float32Array(n).fill(Infinity) : null
    this.peak = new Float32Array(n).fill(-Infinity); this.bed = new Float32Array(n).fill(Infinity)
    // The ground bends over metres, not over cells: ask it every two metres.
    const step = Math.max(1, Math.round(2 / cell)), gw = Math.ceil(this.w / step) + 2, gh = Math.ceil(this.h / step) + 2
    const g = new Float32Array(gw * gh)
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
      const p = this.world(u0 + (i * step - 3) * cell, v0 + (j * step - 3) * cell), y = groundAt(p.x, p.y)
      g[j * gw + i] = y !== null && Number.isFinite(y) ? y : fallbackY
    }
    this.ground = new Float32Array(n)
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
      const a = (i + 0.5) / step, b = (j + 0.5) / step, p = Math.floor(a), q = Math.floor(b), f = a - p, k = b - q, o = q * gw + p
      this.ground[j * this.w + i] = (g[o] * (1 - f) + g[o + 1] * f) * (1 - k) + (g[o + gw] * (1 - f) + g[o + gw + 1] * f) * k
    }
  }

  private world(u: number, v: number): Pt { return { x: this.origin.x + u * this.c - v * this.s, y: this.origin.z + u * this.s + v * this.c } }
  private cellAt(wx: number, wz: number): number {
    const x = wx - this.origin.x, z = wz - this.origin.z
    const i = Math.floor((x * this.c + z * this.s - this.u0) / this.cell), j = Math.floor((-x * this.s + z * this.c - this.v0) / this.cell)
    return i < 0 || j < 0 || i >= this.w || j >= this.h ? -1 : j * this.w + i
  }

  /** Triangles in world metres, nine numbers each, of one element. */
  add(ifcClass: string, tris: ArrayLike<number>): void {
    const cls = ifcClass.toUpperCase()
    if (NO_MATTER.test(cls)) return
    const kind = (CIRCULATION.test(cls) ? F_WAY : 0) | (RAMP.test(cls) ? F_RAMP : 0) | (/^IFC(SLAB|COVERING|PAVEMENT|COURSE|FOOTING|PLATE)$/.test(cls) ? F_SLAB : 0) | (this.roadbed.test(cls) ? F_ROAD : 0)
      | (STRATUM.test(cls) || (!this.works && EARTHWORKS.test(cls)) ? F_EARTH : 0)
    if (kind & F_EARTH) this.earth ??= new Float32Array(this.w * this.h).fill(-Infinity)
    const { c, s, cell, w, h } = this
    for (let t = 0; t + 8 < tris.length; t += 9) {
      const x = [0, 3, 6].map((k) => (tris[t + k] * c + tris[t + k + 2] * s - this.u0) / cell)
      const y = [0, 3, 6].map((k) => (-tris[t + k] * s + tris[t + k + 2] * c - this.v0) / cell)
      const ya = tris[t + 1], yb = tris[t + 4], yc = tris[t + 7]
      this.minY = Math.min(this.minY, ya, yb, yc)
      const area = (x[1] - x[0]) * (y[2] - y[0]) - (y[1] - y[0]) * (x[2] - x[0])
      if (!Number.isFinite(area)) continue
      if (this.us.size < 40_000) for (let k = 0; k < 3; k++) { this.us.add(Math.round(x[k] * cell * 100)); this.vs.add(Math.round(y[k] * cell * 100)) }
      if (Math.abs(area) < 1e-6) {
        for (let k = 0; k < 3; k++) this.reach(x[k], y[k], tris[t + k * 3 + 1])
        if (this.foot) this.wallFoot(x, y, [ya, yb, yc])
        continue
      }
      // Seen from above with x east and z south, up is clockwise.
      const up = area < 0 ? F_UP : 0
      const i0 = Math.max(0, Math.floor(Math.min(x[0], x[1], x[2]) - 0.5)), i1 = Math.min(w - 1, Math.ceil(Math.max(x[0], x[1], x[2]) - 0.5))
      const j0 = Math.max(0, Math.floor(Math.min(y[0], y[1], y[2]) - 0.5)), j1 = Math.min(h - 1, Math.ceil(Math.max(y[0], y[1], y[2]) - 0.5))
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const px = i + 0.5, py = j + 0.5
        const a = ((x[1] - px) * (y[2] - py) - (y[1] - py) * (x[2] - px)) / area
        const b = ((x[2] - px) * (y[0] - py) - (y[2] - py) * (x[0] - px)) / area
        const d = 1 - a - b
        if (a < -1e-6 || b < -1e-6 || d < -1e-6) continue
        this.surface(j * w + i, a * ya + b * yb + d * yc, up | kind)
      }
    }
  }

  /** An upright face has no plan, but it says how low the wall goes, all along it. */
  private wallFoot(x: number[], y: number[], z: number[]): void {
    for (const [a, b] of [[0, 1], [1, 2], [2, 0]] as const) {
      const n = Math.max(1, Math.ceil((Math.hypot(x[b] - x[a], y[b] - y[a]) * this.cell) / 2))
      for (let i = 0; i <= n; i++) {
        const f = i / n, u = Math.floor(x[a] + (x[b] - x[a]) * f), v = Math.floor(y[a] + (y[b] - y[a]) * f), h = z[a] + (z[b] - z[a]) * f
        if (u >= 0 && v >= 0 && u < this.w && v < this.h) { const k = v * this.w + u; if (h < this.foot![k]) this.foot![k] = h }
      }
    }
  }

  private reach(i: number, j: number, y: number): void {
    const k = Math.min(this.h - 1, Math.max(0, Math.floor(j))) * this.w + Math.min(this.w - 1, Math.max(0, Math.floor(i)))
    const d = y - this.ground[k]
    if (d > this.topM) this.topM = d
    if (d < this.bottomM) this.bottomM = d
  }

  private surface(k: number, y: number, f: number): void {
    const d = y - this.ground[k]
    if (d > this.topM) this.topM = d
    if (d < this.bottomM) this.bottomM = d
    if (y < this.low[k]) this.low[k] = y
    if (y > this.peak[k]) this.peak[k] = y
    if (f & F_ROAD && f & F_UP && y < this.bed[k]) this.bed[k] = y
    if (f & F_EARTH && y > this.earth![k]) this.earth![k] = y
    if (d <= LEVEL_M) {
      // Two faces of one level: the one that faces up is the one that is seen.
      if (y > this.hi[k] + 0.004 || (y > this.hi[k] - 0.004 && f & F_UP)) { this.hi[k] = y; this.flag[k] = f }
    } else if (y < this.lo[k]) { this.lo[k] = y; this.loUp[k] = f & F_UP }
  }

  finish(): ModelGround {
    const { hi, flag, lo, loUp, ground, w, h, cell } = this, n = w * h, m2 = cell * cell
    const depth = (k: number): number => hi[k] - ground[k]
    const has = (k: number): boolean => hi[k] > -Infinity
    // Matter through the street level: the first face above is a top, or the first below an underside.
    const solid = (k: number): boolean => (lo[k] < Infinity && loUp[k] !== 0) || (has(k) && !(flag[k] & F_UP))
    const around = [1, -1, w, -w]
    const flood = (seeds: number[], join: (from: number, to: number) => boolean, seen: Uint8Array): number[] => {
      const out: number[] = []
      for (const k of seeds) if (!seen[k]) { seen[k] = 1; out.push(k) }
      for (let q = 0; q < out.length; q++) for (const d of around) {
        const k = out[q] + d
        if (k >= 0 && k < n && !seen[k] && join(out[q], k)) { seen[k] = 1; out.push(k) }
      }
      return out
    }
    /** Share of a region's border on which the model comes up to the street. */
    const enclosed = (cells: number[]): number => {
      const mine = new Set(cells)
      let edge = 0, held = 0
      for (const k of cells) for (const d of around) {
        const o = k + d
        if (mine.has(o)) continue
        edge++
        if (o >= 0 && o < n && (solid(o) || (has(o) && Math.abs(depth(o)) <= LEVEL_M))) held++
      }
      return edge ? held / edge : 0
    }

    /** Share of a region's border held by walls that come out of the ground, up to two cells off. */
    const parapets = (cells: number[]): number => {
      const mine = new Set(cells)
      let edge = 0, held = 0
      for (const k of cells) for (const d of around) {
        if (mine.has(k + d)) continue
        edge++
        for (let q = 1; q <= 3; q++) { const o = k + d * q; if (o >= 0 && o < n && (solid(o) || (has(o) && !way(o) && depth(o) > -0.15))) { held++; break } }
      }
      return edge ? held / edge : 0
    }

    let plan = 0, hidden = 0
    for (let k = 0; k < n; k++) if (this.peak[k] > -Infinity) { plan++; if (this.peak[k] < ground[k] - 0.3) hidden++ }
    if (this.works) this.roadUnderLining()

    // ── A road in its tube ──
    const { peak, bed } = this, bore = new Uint8Array(n), bores: Array<{ cells: number[]; crownM: number }> = []
    {
      const seen = new Uint8Array(n), covered = (k: number): boolean => bed[k] < Infinity && peak[k] - bed[k] > BORE_CLEAR_M
      for (let k = 0; k < n; k++) {
        if (seen[k] || !covered(k)) continue
        const cells = flood([k], (_, b) => covered(b), seen)
        if (cells.length * m2 < 60 || !cells.some((q) => ground[q] - peak[q] > BORE_HILL_M)) continue
        for (const q of cells) bore[q] = 1
        // Over most of its length, not over the coping of its front.
        const up = cells.map((q) => peak[q] - bed[q]).sort((a, b) => a - b)
        bores.push({ cells, crownM: up[Math.floor(up.length * 0.8)] })
      }
    }

    // ── What comes up to the street ──
    const zone = new Uint8Array(n) // 1 floor, 2 stairs, 3 ramp, 4 well
    const way = (k: number): boolean => has(k) && (flag[k] & (F_UP | F_WAY)) === (F_UP | F_WAY)
    const seeds: number[] = [], mouths: Pt[] = []
    for (let k = 0; k < n; k++) if (way(k) && depth(k) >= -REACHES_M) seeds.push(k)
    {
      const seen = new Uint8Array(n)
      for (const k of seeds) seen[k] = 1
      for (let k = 0; k < n; k++) {
        if (seen[k] || !way(k) || depth(k) < -REACHES_HELD_M) continue
        const flight = flood([k], (a, b) => way(b) && Math.abs(hi[a] - hi[b]) <= 0.6, seen)
        // Its own upper half, looked at with what holds it: walls on both sides that cross the street.
        const top = flight.reduce((a, q) => Math.max(a, hi[q]), -Infinity)
        if (parapets(flight.filter((q) => hi[q] > top - 1.5)) >= 0.35) seeds.push(...flight.filter((q) => hi[q] > top - 0.3))
      }
    }
    const roofed = new Uint8Array(n)
    {
      const seen = new Uint8Array(n)
      for (let k = 0; k < n; k++) if (!seen[k] && lo[k] < Infinity) {
        const roof = flood([k], (_, b) => lo[b] < Infinity, seen)
        if (roof.length * m2 >= INDOORS_M2) for (const q of roof) roofed[q] = 1
      }
    }
    /** How high the model's own stairs end, against the ground: where IT has the street. */
    let ends = -Infinity
    if (seeds.length) {
      const seen = new Uint8Array(n)
      const run: number[] = []
      for (const seed of seeds) {
        if (seen[seed]) continue
        const flight = flood([seed], (a, b) => way(b) && Math.abs(hi[a] - hi[b]) <= 0.6, seen)
        // A plinth or a kerb ramp goes nowhere; a way down does.
        let down = 0, up = -Infinity, x = 0, y = 0, top = 0, inside = 0
        for (const k of flight) up = Math.max(up, hi[k])
        for (const k of flight) { down = Math.min(down, depth(k)); if (hi[k] >= up - REACHES_M) { const i = k % w; x += i; y += (k - i) / w; top++; inside += roofed[k]; if (hi[k] >= up - 0.1) ends = Math.max(ends, depth(k)) } }
        if (down < -1.6 && inside * 2 < top) mouths.push(this.world(this.u0 + (x / top + 0.5) * cell, this.v0 + (y / top + 0.5) * cell))
        run.push(...flight)
      }
      // Its landings lead to another flight, or are a yard; else only what lies beside the flight.
      const tried = seen.slice()
      for (let q = 0; q < run.length; q++) for (const d of around) {
        const o = run[q] + d
        if (o < 0 || o >= n || tried[o] || !has(o) || !(flag[o] & F_UP) || depth(o) >= -LEVEL_M || Math.abs(hi[o] - hi[run[q]]) > 0.25) continue
        const land = flood([o], (a, b) => has(b) && !!(flag[b] & F_UP) && !way(b) && Math.abs(hi[a] - hi[b]) <= 0.05 && depth(b) < -LEVEL_M, tried)
        const next: number[] = []
        for (const k of land) for (const e of around) if (k + e >= 0 && k + e < n && !seen[k + e] && way(k + e) && Math.abs(hi[k + e] - hi[k]) <= 0.25) next.push(k + e)
        if (next.length && land.length * m2 <= 40) run.push(...flood(next, (a, b) => way(b) && Math.abs(hi[a] - hi[b]) <= 0.6, seen))
        else if (land.length * m2 < 8 || enclosed(land) < 0.6) continue
        for (const k of land) zone[k] = 2
      }
      for (const k of run) zone[k] = flag[k] & F_RAMP ? 3 : 2
      // One opening, not one per flight: what lies between a flight and its wall is open too.
      const r = Math.max(1, Math.round(0.4 / cell))
      this.close(zone, r, (k) => !solid(k) && !(has(k) && depth(k) > -LEVEL_M))
    }

    // ── A road in its open cutting ──
    // Followed from its paving over what lies beside it at the same level (verges, gutters, banks), never under a roof
    // and never into the hill: there the highest thing under the ground is the back of the lining, not the road.
    {
      const seen = new Uint8Array(n)
      for (let k = 0; k < n; k++) if (zone[k]) seen[k] = 1
      const open = (k: number): boolean => has(k) && !!(flag[k] & F_UP) && !roofed[k] && depth(k) < LEVEL_M
      const from: number[] = []
      for (let k = 0; k < n; k++) if (flag[k] & F_ROAD && open(k) && depth(k) < -LEVEL_M) from.push(k)
      for (const k of from) {
        if (seen[k]) continue
        const all = flood([k], (a, b) => open(b) && depth(b) < -LEVEL_M / 2 && Math.abs(hi[a] - hi[b]) <= Math.max(0.3, cell * 1.6), seen)
        const deep = all.filter((q) => depth(q) < -CUT_ALONE_M)
        const keep = deep.length === 0 || parapets(deep) >= 0.4 ? all : all.filter((q) => depth(q) >= -CUT_ALONE_M)
        if (keep.length * m2 < 4) continue
        for (const q of keep) zone[q] = 3
        // A post, a sign or a gully on it is no island of ground: the hole goes on under it.
        const tried = new Uint8Array(n)
        for (const q of keep) for (const d of around) {
          if (zone[q + d] || tried[q + d]) continue
          const spot: number[] = [q + d]
          let held = true
          tried[q + d] = 1
          for (let i = 0; i < spot.length; i++) for (const e of around) {
            const o = spot[i] + e
            if (o < 0 || o >= n) { held = false; continue }
            if (zone[o] || tried[o]) continue
            if (spot.length * m2 > 3) { held = false; break }
            tried[o] = 1; spot.push(o)
          }
          if (held && spot.length * m2 <= 3) for (const o of spot) zone[o] = 3
        }
      }
    }

    // ── Yards that let light down ──
    {
      const seen = new Uint8Array(n)
      for (let k = 0; k < n; k++) if (zone[k]) seen[k] = 1
      const deep = (k: number): boolean => has(k) && lo[k] === Infinity && !!(flag[k] & F_UP) && depth(k) < -1
      for (let k = 0; k < n; k++) {
        if (seen[k] || !deep(k)) continue
        const yard = flood([k], (_, b) => deep(b), seen)
        if (yard.length * m2 >= 1 && enclosed(yard) >= 0.75) for (const q of yard) zone[q] = 4
      }
    }

    // ── What is the street itself ──
    {
      const seen = new Uint8Array(n)
      for (let k = 0; k < n; k++) if (zone[k]) seen[k] = 1
      const flat = (k: number): boolean => !bore[k] && has(k) && !!(flag[k] & F_UP) && depth(k) >= -LEVEL_M
      for (let k = 0; k < n; k++) {
        if (seen[k] || !flat(k)) continue
        // Followed at its own level, also where a slope covers it.
        const floor = flood([k], (a, b) => !bore[b] && has(b) && !!(flag[b] & F_UP) && Math.abs(hi[a] - hi[b]) <= 0.06, seen)
        if (floor.length * m2 < 0.5) continue
        let level = 0, under = 0, at = 0
        for (const q of floor) { at += depth(q); if (Math.abs(depth(q)) <= 0.35) level++; if (lo[q] < Infinity) under++ }
        // Its stairs go on above it: this is the roof of the hall, and the paving lies on it.
        if (under / floor.length < 0.5 && at / floor.length < ends - 0.25) continue
        // A roof just under the street is not the street; a floor with a house on it is.
        if (level / floor.length < 0.5 && under / floor.length < 0.5) continue
        for (const q of floor) zone[q] = 1
      }
      this.close(zone, 1, (k) => solid(k), 1)
    }
    // ── The earth it brings ──
    // Level by level as above, a slope is found nowhere: a hillside of the file kept the grass and the trees of the map on it.
    let brings = false
    if (this.earth) {
      const top = this.earth, seen = new Uint8Array(n), rim = Math.round(RIM_M / cell)
      for (let k = 0; k < n; k++) {
        if (seen[k] || top[k] === -Infinity) continue
        const plot = flood([k], (_, b) => top[b] > -Infinity, seen)
        // Its top is the ground here, and not a layer far under a street: the rest of it may be dug.
        // On a slope a metre aside is half a metre up: the hillside of a file lay 0.7 m under the map's
        // and was its own ground in one load and not in the next.
        let least = Infinity, most = -Infinity
        for (const q of plot) { least = Math.min(least, ground[q]); most = Math.max(most, ground[q]) }
        const near = LEVEL_M + Math.min(SLOPE_LEVEL_M, (most - least) * 0.15)
        if (plot.length * m2 < 4 || plot.filter((q) => Math.abs(top[q] - ground[q]) <= near).length < plot.length * 0.35) continue
        brings = true
        // In from its edge, while it lies under the map, the map stays.
        const under = new Uint8Array(n), low = (q: number): boolean => top[q] - ground[q] < -RIM_UNDER_M
        let ring = plot.filter((q) => low(q) && around.some((d) => top[q + d] === -Infinity))
        for (const q of ring) under[q] = 1
        for (let i = 1; i < rim && ring.length > 0; i++) {
          const next: number[] = []
          for (const q of ring) for (const d of around) if (!under[q + d] && top[q + d] > -Infinity && low(q + d)) { under[q + d] = 1; next.push(q + d) }
          ring = next
        }
        // Where the file stands higher as well: dig it there, or hide what was dug, and the grass of the map lay in the hole.
        for (const q of plot) if (!zone[q] && !under[q] && !bore[q]) zone[q] = 1
      }
    }
    // Walls and parapets that hold an opening or a floor go with it.
    const reach = Math.round(0.6 / cell)
    for (let pass = 0; pass < reach; pass++) {
      const add: Array<[number, number]> = []
      for (let k = w; k < n - w; k++) if (!zone[k] && solid(k)) for (const d of around) if (zone[k + d]) { add.push([k, zone[k + d]]); break }
      if (!add.length) break
      for (const [k, z] of add) zone[k] = z
    }

    const rings: GroundRing[] = []
    // Side by side they are one hole in the ground: traced together, told apart by what is most of it.
    for (const { outer, holes: left } of this.trace((k) => zone[k] !== 0)) {
      // A bed or a sofa on a floor is no island of ground: it stood in the room as a pillar of hillside.
      const holes = left.filter((q) => Math.abs(area(q)) >= ISLAND_M2)
      const areaM2 = area(outer) - holes.reduce((a, q) => a + Math.abs(area(q)), 0)
      if (areaM2 < 0.6) continue
      const count = [0, 0, 0, 0, 0]
      this.within(outer, (k) => { count[zone[k]]++ })
      const by = count[2] || count[3] ? (count[2] * 2 >= count[3] ? 'stairs' : 'ramp') : count[4] ? 'well' : 'floor'
      rings.push({ zone: by === 'floor' ? 'floor' : 'open', by, outer, holes, areaM2 })
    }
    const standing = (k: number): boolean => lo[k] < Infinity
    const buried = (k: number): boolean => this.low[k] - ground[k] < -1
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity
    for (let k = 0; k < n; k++) if (has(k) || lo[k] < Infinity) {
      const i = k % w, j = (k - i) / w
      u0 = Math.min(u0, i); u1 = Math.max(u1, i + 1); v0 = Math.min(v0, j); v1 = Math.max(v1, j + 1)
    }
    // A stair and the escalator beside it are one way in.
    const ways: Array<{ x: number; y: number; n: number }> = []
    for (const m of mouths) {
      const by = ways.find((q) => Math.hypot(q.x - m.x, q.y - m.y) < 3.5)
      if (by) { by.x = (by.x * by.n + m.x) / (by.n + 1); by.y = (by.y * by.n + m.y) / (by.n + 1); by.n++ } else ways.push({ ...m, n: 1 })
    }
    return {
      rings, mouths: ways.map(({ x, y }) => ({ x, y })),
      above: this.trace(standing).filter((r) => area(r.outer) > 0.5).map((r) => r.outer),
      below: this.trace(buried).filter((r) => area(r.outer) > 0.5).map((r) => r.outer),
      own: this.trace((k) => standing(k) || (has(k) && !!(flag[k] & F_UP) && depth(k) >= -LEVEL_M)).filter((r) => area(r.outer) > 20).map((r) => r.outer),
      topM: this.topM, bottomM: this.bottomM, minY: this.minY, buried: plan ? hidden / plan : 0,
      box: ([[u0, v0], [u1, v0], [u1, v1], [u0, v1]] as const).map(([a, b]) => this.world(this.u0 + a * cell, this.v0 + b * cell)),
      peakAt: (x, z) => { const k = this.cellAt(x, z); return k >= 0 && this.peak[k] > -Infinity ? this.peak[k] : null },
      surfaceAt: (x, z) => { const k = this.cellAt(x, z); return k >= 0 && has(k) ? hi[k] : null },
      solidAt: (x, z) => { const k = this.cellAt(x, z); return k >= 0 && solid(k) },
      ...(brings ? { earth: true } : {}),
      ...(bores.length > 0 ? {
        hillAt: this.overBore(bores, bore, zone),
        boreLines: this.roadLines(bore),
        // Its pavements and walls are not carriageway: the nearest of it within reach of an eye.
        boreRoadAt: (x: number, z: number) => {
          for (const r of [0, 1.2, 2.4]) for (let a = 0; a < (r ? 8 : 1); a++) {
            const k = this.cellAt(x + r * Math.cos((a * Math.PI) / 4), z + r * Math.sin((a * Math.PI) / 4))
            if (k >= 0 && bore[k]) return bed[k]
          }
          return null
        },
      } : {}),
    }
  }

  /**
   * A lining handed over without its road: where a vault hangs in the hill the road is taken
   * to lie at the foot of its walls. An estimate, and only while no file has the road.
   */
  private roadUnderLining(): void {
    const { w, h, cell, bed, low, peak, ground } = this, n = w * h, all = this.foot!.map((y, k) => Math.min(y, low[k])), r = Math.max(1, Math.round(8 / cell))
    for (let k = 0; k < n; k++) if (bed[k] < Infinity) return
    // The lowest of the model within reach, rows first and then columns.
    const pass = (src: Float32Array, count: number, len: number, step: number, jump: number): Float32Array => {
      const out = new Float32Array(n).fill(Infinity), q = new Int32Array(len)
      for (let c = 0; c < count; c++) {
        let a = 0, b = 0
        for (let i = 0; i < len + r; i++) {
          if (i < len) { const y = src[c * jump + i * step]; while (b > a && src[c * jump + q[b - 1] * step] >= y) b--; q[b++] = i }
          const at = i - r
          if (at < 0) continue
          while (a < b && q[a] < at - r) a++
          if (a < b) out[c * jump + at * step] = src[c * jump + q[a] * step]
        }
      }
      return out
    }
    const foot = pass(pass(all, h, w, 1, w), w, h, w, 1)
    for (let k = 0; k < n; k++) if (low[k] < Infinity && ground[k] - peak[k] > 0.5 && low[k] - foot[k] > BORE_CLEAR_M && low[k] - foot[k] < 14) bed[k] = foot[k]
  }

  /** The carriageway that goes into each tube, with what of it lies outside, as a line. */
  private roadLines(bore: Uint8Array): AxisPoint[][] {
    const { w, cell, bed } = this, n = w * this.h, seen = new Uint8Array(n), jump = Math.max(1, Math.round(0.8 / cell)), out: AxisPoint[][] = []
    for (let k = 0; k < n; k++) {
      if (seen[k] || !bore[k]) continue
      seen[k] = 1
      const run = [k], cells: AxisPoint[] = []
      for (let q = 0; q < run.length; q++) {
        const o = run[q], i = o % w, j = (o - i) / w
        if (i % jump === 0 && j % jump === 0) { const p = this.world(this.u0 + (i + 0.5) * cell, this.v0 + (j + 0.5) * cell); cells.push({ x: p.x, y: bed[o], z: p.y }) }
        // Over a joint of the paving, not down from a bridge.
        for (const t of [1, -1, w, -w, 3, -3, 3 * w, -3 * w]) { const b = o + t; if (b >= 0 && b < n && !seen[b] && bed[b] < Infinity && Math.abs(bed[b] - bed[o]) < 0.5) { seen[b] = 1; run.push(b) } }
      }
      const line = middleLine(cells)
      if (axisLength(line) > 15) out.push(line)
    }
    return out
  }

  /**
   * THE EARTH OVER A MODEL'S OWN TUBE. An elevation of ten metres a cell has no step at a
   * portal, so where the file ends its cutting and begins its lining the tube often stands
   * out of the slope: what the builders filled over it is given back, as tunnel-ground does
   * for a tunnel of the map. From behind its front, over the crown, and down both sides.
   * An ESTIMATE; it only says how high, and whoever asks never lowers the ground to it.
   */
  private overBore(bores: ReadonlyArray<{ cells: number[]; crownM: number }>, bore: Uint8Array, zone: Uint8Array): (x: number, z: number) => number | null {
    const { w, cell, bed } = this, EARTH_M = 1, SIDE = 1 / 1.5, REACH_M = 15, BEHIND_M = 3.5
    const at = (k: number): Pt => { const i = k % w; return { x: this.u0 + (i + 0.5) * cell, y: this.v0 + ((k - i) / w + 0.5) * cell } }
    let u0 = Infinity, v0 = Infinity, u1 = -Infinity, v1 = -Infinity
    for (const b of bores) for (const k of b.cells) { const p = at(k); u0 = Math.min(u0, p.x); u1 = Math.max(u1, p.x); v0 = Math.min(v0, p.y); v1 = Math.max(v1, p.y) }
    u0 -= REACH_M; v0 -= REACH_M; u1 += REACH_M; v1 += REACH_M
    let step = Math.max(0.8, cell)
    while (((u1 - u0) / step) * ((v1 - v0) / step) > 300_000) step *= 1.3
    const gw = Math.ceil((u1 - u0) / step) + 1, gh = Math.ceil((v1 - v0) / step) + 1, top = new Float32Array(gw * gh).fill(-Infinity)
    for (const b of bores) for (const k of b.cells) { const p = at(k), q = Math.round((p.y - v0) / step) * gw + Math.round((p.x - u0) / step); top[q] = Math.max(top[q], bed[k] + b.crownM + EARTH_M) }
    // Down its sides, a pass each way.
    const D = Math.SQRT2
    for (const back of [false, true]) for (let n = 0; n < top.length; n++) {
      const k = back ? top.length - 1 - n : n, i = k % gw, j = (k - i) / gw, s = back ? -1 : 1
      for (const [di, dj, l] of [[-1, 0, 1], [0, -1, 1], [-1, -1, D], [1, -1, D]] as const) {
        const a = i + di * s, c = j + dj * s
        if (a >= 0 && c >= 0 && a < gw && c < gh) top[k] = Math.max(top[k], top[c * gw + a] - l * step * SIDE)
      }
    }
    // The fronts: where the tube looks at its own cutting, and which way in is.
    const fronts: Array<{ p: Pt; to: Pt }> = [], n = w * this.h, seen = new Uint8Array(n)
    const edge = (k: number): boolean => bore[k] === 1 && [1, -1, w, -w].some((d) => { for (let q = 1; q * cell < 1.6; q++) if (zone[k + d * q] === 3 || zone[k + d * q] === 1) return true; return false })
    for (const b of bores) for (const k of b.cells) {
      if (seen[k] || !edge(k)) continue
      const run = [k]
      seen[k] = 1
      for (let q = 0; q < run.length; q++) for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) { const o = run[q] + dj * w + di; if (o >= 0 && o < n && !seen[o] && edge(o)) { seen[o] = 1; run.push(o) } }
      if (run.length * cell < 3) continue
      const c = run.map(at).reduce((a, p) => ({ x: a.x + p.x / run.length, y: a.y + p.y / run.length }), { x: 0, y: 0 })
      // Towards the bulk of the bore a few metres round it.
      let x = 0, y = 0
      for (const o of b.cells) { const p = at(o), d = Math.hypot(p.x - c.x, p.y - c.y); if (d < 12) { x += p.x - c.x; y += p.y - c.y } }
      const l = Math.hypot(x, y)
      if (l > 0) fronts.push({ p: c, to: { x: x / l, y: y / l } })
    }
    return (wx, wz) => {
      const x = wx - this.origin.x, z = wz - this.origin.z, u = x * this.c + z * this.s, v = -x * this.s + z * this.c
      const a = (u - u0) / step, b = (v - v0) / step, i = Math.floor(a), j = Math.floor(b)
      if (i < 0 || j < 0 || i + 1 >= gw || j + 1 >= gh) return null
      for (const f of fronts) { const e = (u - f.p.x) * f.to.x + (v - f.p.y) * f.to.y; if (e < BEHIND_M && e > -40 && Math.abs(-(u - f.p.x) * f.to.y + (v - f.p.y) * f.to.x) < 40) return null }
      const k = j * gw + i, y = (top[k] * (1 - a + i) + top[k + 1] * (a - i)) * (1 - b + j) + (top[k + gw] * (1 - a + i) + top[k + gw + 1] * (a - i)) * (b - j)
      return Number.isFinite(y) ? y : null
    }
  }

  /** Fill gaps narrower than two `r` cells between marked ones, where allowed. */
  private close(zone: Uint8Array, r: number, may: (k: number) => boolean, only?: number): void {
    const { w, h } = this, add: Array<[number, number]> = []
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const k = j * w + i
      if (zone[k] || !may(k)) continue
      for (const [d, at, end] of [[1, i, w], [w, j, h]] as const) {
        let a = 0, b = 0
        for (let q = 1; q <= r * 2; q++) {
          if (!a && at - q >= 0 && zone[k - q * d]) a = q
          if (!b && at + q < end && zone[k + q * d]) b = q
        }
        if (!a || !b || a + b > r * 2 + 1) continue
        const z = zone[k - a * d]
        if (only && (z !== only || zone[k + b * d] !== only)) continue
        add.push([k, z]); break
      }
    }
    for (const [k, z] of add) zone[k] = z
  }

  private within(ring: ReadonlyArray<Pt>, use: (k: number) => void): void {
    const p = ring.map((q) => {
      const x = q.x - this.origin.x, z = q.y - this.origin.z
      return [(x * this.c + z * this.s - this.u0) / this.cell, (-x * this.s + z * this.c - this.v0) / this.cell] as const
    })
    const j0 = Math.max(0, Math.floor(Math.min(...p.map((q) => q[1])))), j1 = Math.min(this.h - 1, Math.ceil(Math.max(...p.map((q) => q[1]))))
    for (let j = j0; j <= j1; j++) {
      const y = j + 0.5, x: number[] = []
      for (let i = 0, o = p.length - 1; i < p.length; o = i++) {
        const [ax, ay] = p[i], [bx, by] = p[o]
        if ((ay > y) !== (by > y)) x.push(((bx - ax) * (y - ay)) / (by - ay) + ax)
      }
      x.sort((a, b) => a - b)
      for (let q = 0; q + 1 < x.length; q += 2) for (let i = Math.max(0, Math.ceil(x[q] - 0.5)); i + 0.5 < x[q + 1] && i < this.w; i++) use(j * this.w + i)
    }
  }

  private trace(on: (k: number) => boolean): Array<{ outer: Pt[]; holes: Pt[][] }> {
    const grid = new Uint8Array(this.w * this.h)
    let any = false
    for (let k = 0; k < grid.length; k++) if (on(k)) { grid[k] = 1; any = true }
    if (!any) return []
    const us = [...this.us].sort((a, b) => a - b), vs = [...this.vs].sort((a, b) => a - b)
    // Back from the cells to the lines that were drawn, when one is within a cell.
    const snap = (at: number, lines: number[]): number => {
      const cm = at * this.cell * 100
      let a = 0, b = lines.length
      while (a < b) { const m = (a + b) >> 1; if (lines[m] < cm) a = m + 1; else b = m }
      const near = [lines[a - 1], lines[a]].filter((q) => q !== undefined).sort((p, q) => Math.abs(p - cm) - Math.abs(q - cm))[0]
      return near !== undefined && Math.abs(near - cm) <= this.cell * 75 ? near / 100 : at * this.cell
    }
    const outers: Array<{ outer: Pt[]; holes: Pt[][] }> = [], holes: Pt[][] = []
    for (const r of traceRings(grid, this.w, this.h)) {
      const cells = r.map(([i, j]) => ({ x: i, y: j }))
      // Square to the drawing, as most openings are: straight sides, not a slant over every jog.
      const square = squared(cells)
      const simple = square.length <= 24 ? square : simplifyRing(cells, 1.05)
      const ring = simple.map((p) => this.world(this.u0 + snap(p.x, us), this.v0 + snap(p.y, vs)))
      const a = area(ring)
      if (Math.abs(a) < 0.04) continue
      if (a > 0) outers.push({ outer: ring, holes: [] }); else holes.push(ring)
    }
    for (const q of holes) {
      // A hole narrower than a person is a seam of the drawing.
      if (Math.abs(area(q)) < 0.6) continue
      outers.filter((o) => insideRing(q[0], o.outer)).sort((a, b) => area(a.outer) - area(b.outer))[0]?.holes.push(q)
    }
    return outers
  }
}

/**
 * The corners of a ring of cell sides. One at a time: a slit a cell wide folds onto itself, and
 * taking all the points in line at once took its ends as well, and left a slant across the ring.
 */
function corners(ring: ReadonlyArray<Pt>): Pt[] {
  const line = (a: Pt, b: Pt, c: Pt): boolean => (a.x === b.x && b.x === c.x) || (a.y === b.y && b.y === c.y)
  const out: Pt[] = []
  for (const q of ring) {
    while (out.length > 1 && line(out[out.length - 2], out[out.length - 1], q)) out.pop()
    if (out.length === 0 || out[out.length - 1].x !== q.x || out[out.length - 1].y !== q.y) out.push(q)
  }
  for (let on = true; on && out.length > 3;) {
    const n = out.length, last = out[n - 1]
    on = true
    if ((last.x === out[0].x && last.y === out[0].y) || line(out[n - 2], last, out[0])) out.pop()
    else if (line(last, out[0], out[1])) out.shift()
    else on = false
  }
  return out
}

/** A ring of cell sides with its jogs of a cell or two straightened: the longer side keeps its line. */
export function squared(ring: ReadonlyArray<Pt>, jog = 2): Pt[] {
  let p = ring.map((q) => ({ ...q }))
  for (let guard = 0; guard < 4000; guard++) {
    p = corners(p)
    const n = p.length
    if (n <= 4) break
    let best = -1, len = jog + 0.01
    for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n], l = Math.abs(a.x - b.x) + Math.abs(a.y - b.y); if (l < len) { len = l; best = i } }
    if (best < 0) break
    const o = p[(best + n - 1) % n], a = p[best], b = p[(best + 1) % n], e = p[(best + 2) % n], flat = a.y === b.y
    const before = Math.abs(o.x - a.x) + Math.abs(o.y - a.y), after = Math.abs(e.x - b.x) + Math.abs(e.y - b.y)
    // The side before and the side after come onto one line.
    if (flat) { if (before >= after) { b.x = a.x; e.x = a.x } else { a.x = b.x; o.x = b.x } }
    else if (before >= after) { b.y = a.y; e.y = a.y } else { a.y = b.y; o.y = b.y }
  }
  return p
}

export function area(ring: ReadonlyArray<Pt>): number {
  let t = 0
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) t += (ring[j].x - ring[0].x) * (ring[i].y - ring[0].y) - (ring[i].x - ring[0].x) * (ring[j].y - ring[0].y)
  return t / 2
}
export function insideRing(p: Pt, ring: ReadonlyArray<Pt>): boolean {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j]
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit
  }
  return hit
}

/** The parts of one model in world metres, kept so that a new ground can be asked again. */
export class ModelParts {
  origin: { x: number; z: number } | null = null
  readonly parts: Array<{ ifcClass: string; tris: Float32Array }> = []
  vertices = 0
  /** More than is worth keeping: what is missing could be the roof, so nothing is concluded. */
  full = false

  constructor(readonly maxVertices = 2_000_000) {}

  add(ifcClass: string, positions: ArrayLike<number>, indices: ArrayLike<number> | null | undefined, m: ArrayLike<number>): void {
    if (this.full || NO_MATTER.test(ifcClass)) return
    const n = indices?.length ? indices.length - (indices.length % 3) : Math.floor(positions.length / 9) * 3
    if (n === 0) return
    if (this.vertices + n > this.maxVertices) { this.full = true; this.parts.length = 0; return }
    const out = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      const v = (indices?.length ? indices[i] : i) * 3, x = positions[v], y = positions[v + 1], z = positions[v + 2]
      const wx = m[0] * x + m[4] * y + m[8] * z + m[12], wz = m[2] * x + m[6] * y + m[10] * z + m[14]
      this.origin ??= { x: Math.round(wx), z: Math.round(wz) }
      out[i * 3] = wx - this.origin.x
      out[i * 3 + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]
      out[i * 3 + 2] = wz - this.origin.z
    }
    this.vertices += n
    this.parts.push({ ifcClass, tris: out })
  }
}

/** `ModelGroundRaster` over a whole model, a slice at a time. */
export function* modelGroundSteps(
  model: ModelParts, groundAt: (x: number, z: number) => number | null, fallbackY: number,
  /** The file is known to be of a road or a tunnel: what it drives on may be no more than a slab. */
  road = false,
): Generator<void, ModelGround | null, void> {
  if (model.full || !model.origin || model.parts.length === 0) return null
  const sample: number[] = []
  let work = 0
  const every = Math.max(1, Math.floor(model.vertices / 60_000))
  for (const p of model.parts) {
    for (let i = 0; i + 8 < p.tris.length; i += 9 * every) for (let k = 0; k < 9; k++) sample.push(p.tris[i + k])
    if ((work += p.tris.length) > 200_000) { work = 0; yield }
  }
  const angle = drawingAngle(sample)
  yield
  // The box of the drawing's own directions, not of the world's: a fifth of the cells on a turned one.
  const c = Math.cos(angle), s = Math.sin(angle), b = [Infinity, -Infinity, Infinity, -Infinity]
  for (const p of model.parts) for (let i = 0; i < p.tris.length; i += 3) {
    const u = p.tris[i] * c + p.tris[i + 2] * s, v = -p.tris[i] * s + p.tris[i + 2] * c
    b[0] = Math.min(b[0], u); b[1] = Math.max(b[1], u); b[2] = Math.min(b[2], v); b[3] = Math.max(b[3], v)
  }
  const corners = ([[b[0], b[2]], [b[1], b[2]], [b[1], b[3]], [b[0], b[3]]] as const).map(([u, v]) => ({ x: u * c - v * s, z: u * s + v * c }))
  const raster = new ModelGroundRaster(angle, corners, groundAt, fallbackY, model.origin,
    road && !model.parts.some((p) => ROADBED.test(p.ifcClass.toUpperCase())) ? ROADBED_LOOSE : ROADBED, road)
  yield
  work = 0
  for (const p of model.parts) {
    for (let i = 0; i < p.tris.length; i += 27_000) { raster.add(p.ifcClass, p.tris.subarray(i, i + 27_000)); if ((work += 27_000) > 100_000) { work = 0; yield } }
    work += p.tris.length % 27_000
  }
  yield
  return raster.finish()
}
