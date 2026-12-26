// ─── dam-plan ─────────────────────────────────────────────────────────────────
// Where the crest of a dam runs, how high it stands and where its downstream face meets the
// ground: what a dam is, read from the outline and from the relief and the water round it.
//
// The map gives a line along the crest, or the outline of the whole work. It never says which
// side the lake is on. The water does: the side whose water (or ground) stands higher is
// upstream. The crest is as high as the relief has it, and never under the lake; the foot is
// the floor of the valley. So the fall between both is the site's own, and the tagged
// height, which counts the foundations, is only kept in the data.
//
// The floor is not the ground beside the wall. Elevation of five to thirty metres a point
// carries the wall as a ramp, tens of metres long, and a foot set on that ramp hung in mid
// air with the river far below. Down the valley the ramp ends and the ground is itself again
// (`valleyBelow`): the foot stands as high as the ground there, and the ramp is taken away.
//
// The shape between crest and foot is a type: gravity, arch, buttress, embankment, from the
// tags, or from how the crest bows and how long it is for its height. PURE: metres in a
// local plane (x east, y north) and metres of elevation.

import type { Infra } from './infra-tags'

export interface P { x: number; y: number }

export interface DamStation {
  /** Upstream edge of the crest. */
  x: number; y: number
  /** Downstream, unit. */
  nx: number; ny: number
  /** From the upstream edge to the foot, metres. */
  reachM: number
  footM: number
}

export interface DamPlan {
  id: string
  type: 'gravity' | 'arch' | 'embankment' | 'buttress'
  crestM: number
  /** Level of the water held, metres; the ground upstream where none is mapped. */
  heldM: number
  widthM: number
  stations: DamStation[]
  /** Metres from the crest to where the ground is the valley's own again. */
  clearM: number
  /** Stations between which the water goes over, where a river starts right under the dam. */
  spill?: { from: number; to: number; bays: number }
}

/** Between stations, metres. */
const STEP_M = 4
/** Downstream slopes, metres out for each metre down. */
const SLOPE = { gravity: 0.78, arch: 0.24, embankment: 2.3, buttress: 0.75 }
/** What an outline may make of them: past it, it is the outline of the works at the foot. */
const SLOPES = { gravity: [0.6, 0.95], arch: [0.12, 0.75], embankment: [1.5, 3.4], buttress: [0.6, 1] } as const

const dist = (a: P, b: P): number => Math.hypot(b.x - a.x, b.y - a.y)

/** Points every `step` along a line, its ends kept. */
export function resample(line: ReadonlyArray<P>, step: number): P[] {
  let total = 0
  for (let i = 1; i < line.length; i++) total += dist(line[i - 1], line[i])
  const n = Math.max(1, Math.round(total / step)), out: P[] = [{ ...line[0] }]
  let i = 1, gone = 0
  for (let k = 1; k < n; k++) {
    const want = (total * k) / n
    while (i < line.length - 1 && gone + dist(line[i - 1], line[i]) < want) { gone += dist(line[i - 1], line[i]); i++ }
    const l = dist(line[i - 1], line[i]) || 1, t = (want - gone) / l
    out.push({ x: line[i - 1].x + (line[i].x - line[i - 1].x) * t, y: line[i - 1].y + (line[i].y - line[i - 1].y) * t })
  }
  out.push({ ...line[line.length - 1] })
  return out
}

const quantile = (v: number[], q: number): number => { const s = v.filter(Number.isFinite).sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : NaN }

/** A running mean that leaves the ends where they are. */
function smooth<T>(list: T[], get: (t: T) => number, set: (t: T, v: number) => void, half: number): void {
  const v = list.map(get)
  list.forEach((t, i) => {
    const h = Math.min(half, i, list.length - 1 - i)
    let s = 0
    for (let k = -h; k <= h; k++) s += v[i + k]
    set(t, s / (2 * h + 1))
  })
}

/** Straight away from `p` along `d`: how far to the last edge of the ring that is met within `most`. */
function across(ring: ReadonlyArray<P>, p: P, d: P, from: number, most: number): number | null {
  let best: number | null = null
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j], b = ring[i], ex = b.x - a.x, ey = b.y - a.y, det = d.x * ey - d.y * ex
    if (Math.abs(det) < 1e-9) continue
    const s = ((a.x - p.x) * ey - (a.y - p.y) * ex) / det, t = ((a.x - p.x) * d.y - (a.y - p.y) * d.x) / det
    if (t >= 0 && t <= 1 && s > from && s < most && (best === null || s < best)) best = s
  }
  return best
}

export interface DamGround {
  /** Elevation of the ground (or of the water lying on it), metres. */
  groundM: (x: number, y: number) => number
  /** Is there mapped water there? */
  wet: (x: number, y: number) => boolean
  /** What runs along the crest: places on its line, and half its width. The crest is as wide as what it carries. */
  road?: { pts: ReadonlyArray<P>; halfM: number }
}

/** Null: too small, or nothing says which way it falls. */
export function planDam(id: string, infra: Pick<Infra, 'dam' | 'heightM'>, line: ReadonlyArray<P>, area: boolean, g: DamGround): DamPlan | null {
  let edge: P[], sign: 1 | -1, held: number
  if (area) {
    // Counter-clockwise, so that outward is to the right of each edge.
    let turn = 0
    for (let i = 0, j = line.length - 1; i < line.length; j = i++) turn += line[j].x * line[i].y - line[i].x * line[j].y
    const ring = turn < 0 ? [...line].reverse() : [...line]
    if (dist(ring[0], ring[ring.length - 1]) > 0.1) ring.push({ ...ring[0] })
    const pts = resample(ring, 3); pts.pop()
    const n = pts.length
    if (n < 8) return null
    const level = pts.map((p, i) => {
      const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], l = dist(a, b) || 1, o = { x: (b.y - a.y) / l, y: -(b.x - a.x) / l }
      for (const d of [8, 18, 30]) { const x = p.x + o.x * d, y = p.y + o.y * d; if (g.wet(x, y)) return g.groundM(x, y) }
      return NaN
    })
    held = quantile(level, 0.9)
    if (!Number.isFinite(held)) return null
    const up = level.map((v) => v > held - 8)
    // The longest run beside the lake; what stands in it (intakes, a pier) does not break it.
    const GAP = 14
    let best = { from: 0, length: 0 }
    for (let i = 0; i < n; i++) {
      if (!up[i] || up[(i + n - 1) % n]) continue
      let last = 0, miss = 0
      for (let k = 1; k < n && miss <= GAP; k++) if (up[(i + k) % n]) { last = k; miss = 0 } else miss++
      if (last > best.length) best = { from: i, length: last }
    }
    if (best.length < 4) return null
    edge = Array.from({ length: best.length + 1 }, (_, k) => pts[(best.from + k) % n])
    sign = 1
    // Downstream of a counter-clockwise ring is to the left.
    const chord = dist(edge[0], edge[edge.length - 1])
    if (chord < 6) return null
    // Little notches of the survey are not the line of the crest.
    smooth(edge, (p) => p.x, (p, v) => { p.x = v }, 5); smooth(edge, (p) => p.y, (p, v) => { p.y = v }, 5)
    const st = stationsOf(edge, sign)
    const crest = Math.max(quantile(st.map((s) => g.groundM(s.x + s.nx * 5, s.y + s.ny * 5)), 0.6), held + 1.2)
    const down = valleyBelow(st, crest, g.groundM, g.wet), fall = crest - down.floorM
    const type = typeOf(infra, edge, fall), own = crestWidth(type, fall), widthM = Math.max(own, Math.min(own + MOST_WIDER_M, carried(st, g.road)?.farM ?? 0))
    // How steep the outline says it is, all along: one bulge of it is a power house or a basin.
    const steep = st.map((s, i) => { const H = crest - down.footM[i]; return H > fall * 0.45 ? ((across(ring, s, { x: s.nx, y: s.ny }, Math.min(3, widthM * 0.4), 60 + fall * 4) ?? NaN) - widthM) / H : NaN })
    const slope = Math.min(SLOPES[type][1], Math.max(SLOPES[type][0], quantile(steep, 0.4) || SLOPE[type]))
    return stand(id, type, crest, held, widthM, slope, st, down, g)
  }
  edge = resample(line, STEP_M)
  let L = 0
  for (let i = 1; i < edge.length; i++) L += dist(edge[i - 1], edge[i])
  if (L < 6) return null
  const st = stationsOf(edge, 1)
  // Which side stands higher: water before ground, a little off the work itself.
  const side = (k: number): { wet: number; level: number } => {
    const v: number[] = [], w: number[] = []
    for (const s of st) for (const d of [12, 25, 40]) { const x = s.x + s.nx * d * k, y = s.y + s.ny * d * k, z = g.groundM(x, y); v.push(z); if (g.wet(x, y)) w.push(z) }
    return { wet: w.length / Math.max(1, v.length), level: quantile(w.length > 2 ? w : v, 0.5) }
  }
  const a = side(1), b = side(-1)
  if (!Number.isFinite(a.level) || !Number.isFinite(b.level)) return null
  // Mapped water on one side only: that is the lake, whatever the smear of the wall itself reads
  // on the other. Unless it lies a storey lower: then it is the river below. Else the higher side.
  const only = Math.abs(a.wet - b.wet) > 0.25 ? (a.wet > b.wet ? a.level > b.level - 8 : !(b.level > a.level - 8)) : null
  if (only === null && Math.abs(a.level - b.level) < 1) return null
  const first = only ?? a.level > b.level
  if (first) for (const s of st) { s.nx = -s.nx; s.ny = -s.ny }
  held = first ? a.level : b.level
  const crest = Math.max(quantile(st.map((s) => g.groundM(s.x, s.y)), 0.7), held + 1.2)
  const down = valleyBelow(st, crest, g.groundM, g.wet), fall = crest - down.floorM
  const type = typeOf(infra, edge, fall), own = crestWidth(type, fall), road = carried(st, g.road), widthM = road ? Math.max(own, Math.min(own + MOST_WIDER_M, road.farM - road.nearM)) : own
  // The line is somewhere on the crest, by a parapet as often as down the middle; its road says where the middle is.
  const mid = road ? Math.max(-8, Math.min(8, (road.nearM + road.farM) / 2)) : 0
  for (const s of st) { s.x += s.nx * (mid - widthM / 2); s.y += s.ny * (mid - widthM / 2) }
  return fall < 1 ? null : stand(id, type, crest, held, widthM, SLOPE[type], st, down, g)
}

/**
 * Down the valley from a dam: how far the elevation's smear of the wall goes, and the ground
 * where it ends, under each station. Followed square to the whole dam and not to each station:
 * the normals of an arch meet, and those of its ends would read the river for the hillside.
 */
export function valleyBelow(st: ReadonlyArray<DamStation>, crestM: number, groundM: DamGround['groundM'], wet: DamGround['wet'] = () => false): { clearM: number; floorM: number; footM: number[] } {
  let dx = 0, dy = 0
  for (const s of st) { dx += s.nx; dy += s.ny }
  const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l
  const at = (s: DamStation, d: number): number => { const z = groundM(s.x + dx * d, s.y + dy * d); return Number.isFinite(z) ? z : crestM }
  const STEP = 5, AHEAD = 8, FAR = 60, low: number[] = []
  for (let k = 0; k <= FAR + AHEAD; k++) low.push(quantile(st.map((s) => at(s, k * STEP)), 0.05))
  let k = 2
  // Level at last: the next forty metres fall by next to nothing.
  while (k < FAR && low[k] - Math.min(...low.slice(k + 1, k + AHEAD + 1)) > Math.max(1.5, 0.045 * (crestM - low[k + AHEAD]))) k++
  // Where the river below comes up to the wall, the foot stands in it.
  const clearM = k * STEP, footM = st.map((s) => Math.min(crestM, at(s, clearM), at(s, clearM * 0.8), ...[0, 10, 20, 30].map((d) => (wet(s.x + dx * (clearM + d), s.y + dy * (clearM + d)) ? at(s, clearM + d) : Infinity))))
  smooth(footM.map((_, i) => i), (i) => footM[i], (i, v) => { footM[i] = v }, 2)
  return { clearM, floorM: Math.min(low[k], ...footM), footM }
}

function stand(id: string, type: DamPlan['type'], crestM: number, heldM: number, widthM: number, slope: number, st: DamStation[], down: { clearM: number; floorM: number; footM: number[] }, g: DamGround): DamPlan | null {
  st.forEach((s, i) => { s.footM = down.footM[i] })
  // Where a foot comes down on ground lower still, it goes on down to it: never a step in the air.
  for (let pass = 0; pass < 3; pass++) for (const s of st) {
    s.reachM = widthM + 0.5 + (crestM - s.footM) * slope
    for (const d of [2, 5]) { const z = g.groundM(s.x + s.nx * (s.reachM + d), s.y + s.ny * (s.reachM + d)); if (z < s.footM) s.footM = Math.max(z, down.floorM - 3) }
  }
  // A valley is one hollow: from its floor the foot only climbs, to either side.
  smooth(st, (s) => s.footM, (s, v) => { s.footM = v }, 3)
  const deep = st.reduce((b, s, i) => (s.footM < st[b].footM ? i : b), 0)
  for (let i = 1; i <= deep; i++) st[i].footM = Math.min(st[i].footM, st[i - 1].footM)
  for (let i = st.length - 2; i >= deep; i--) st[i].footM = Math.min(st[i].footM, st[i + 1].footM)
  for (const s of st) s.reachM = widthM + 0.5 + (crestM - s.footM) * slope
  smooth(st, (s) => s.reachM, (s, v) => { s.reachM = v }, 1)
  if (!st.every((s) => Number.isFinite(s.footM))) return null
  const plan: DamPlan = { id, type, crestM, heldM, widthM, stations: st, clearM: Math.max(down.clearM, ...st.map((s) => s.reachM + 6)) }
  // Over a gravity dam with its river at its foot the floods go over the top.
  if (type === 'gravity' || type === 'buttress') {
    const wet = st.map((s) => [s.reachM + 4, s.reachM + 25, down.clearM, down.clearM + 20].some((d) => g.wet(s.x + s.nx * d, s.y + s.ny * d)) && crestM - s.footM > 12), n = wet.filter(Boolean).length
    if (n >= 5) {
      let c = 0
      wet.forEach((w, i) => { if (w) c += i / n })
      const bays = Math.max(2, Math.min(7, Math.round((n * STEP_M * 0.6) / 12))), half = (bays * 12) / STEP_M / 2, mid = Math.min(st.length - 3 - half, Math.max(2 + half, c))
      if (st.length > half * 2 + 6) plan.spill = { from: Math.round(mid - half), to: Math.round(mid + half), bays }
    }
  }
  return plan
}

function stationsOf(edge: ReadonlyArray<P>, sign: 1 | -1): DamStation[] {
  const pts = resample(edge, STEP_M)
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 2)], b = pts[Math.min(pts.length - 1, i + 2)], l = dist(a, b) || 1
    return { x: p.x, y: p.y, nx: (-(b.y - a.y) / l) * sign, ny: ((b.x - a.x) / l) * sign, reachM: 0, footM: 0 }
  })
}

/** Untagged: a crest that bows against the lake and stands high is an arch; low and long is earth. */
function typeOf(infra: Pick<Infra, 'dam'>, edge: ReadonlyArray<P>, fall: number): DamPlan['type'] {
  if (infra.dam) return infra.dam === 'gravity' && bow(edge) > 0.12 && fall > 40 ? 'arch' : infra.dam
  if (bow(edge) > 0.09 && fall > 15) return 'arch'
  return dist(edge[0], edge[edge.length - 1]) > fall * 14 ? 'embankment' : 'gravity'
}

/** How far a line bows off its chord, as a share of it. */
function bow(edge: ReadonlyArray<P>): number {
  const a = edge[0], b = edge[edge.length - 1], l = dist(a, b) || 1
  return Math.max(...edge.map((p) => Math.abs((p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x)) / l)) / l
}

const crestWidth = (type: DamPlan['type'], fall: number): number => type === 'embankment' ? Math.min(12, 4 + fall * 0.1) : Math.min(14, 2.4 + fall * 0.055)

/** Kerb, walk and parapet beside a carriageway. */
const BESIDE_ROAD_M = 3.2

/** Where the road runs across a crest, metres from the line of its stations, downstream positive; null: nothing does. */
function carried(st: ReadonlyArray<DamStation>, road: DamGround['road']): { nearM: number; farM: number } | null {
  if (!road) return null
  const at: number[] = []
  for (const p of road.pts) {
    let best = STEP_M, d = NaN
    for (const s of st) { const a = (p.x - s.x) * s.nx + (p.y - s.y) * s.ny, o = Math.abs((p.x - s.x) * s.ny - (p.y - s.y) * s.nx); if (Math.abs(a) < 18 && o < best) { best = o; d = a } }
    if (Number.isFinite(d)) at.push(d)
  }
  return at.length < 5 ? null : { nearM: quantile(at, 0.1) - road.halfM - BESIDE_ROAD_M, farM: quantile(at, 0.9) + road.halfM + BESIDE_ROAD_M }
}

/** A road much wider than its dam, or drawn far off it, is not what it was built for. */
const MOST_WIDER_M = 9

/** Elevation of the work's own surface at `d` metres downstream of the upstream edge of the crest. */
export function damSurfaceM(plan: DamPlan, s: DamStation, d: number): number {
  if (d <= plan.widthM) return plan.crestM
  const t = Math.min(1, (d - plan.widthM) / Math.max(0.5, s.reachM - plan.widthM)), H = plan.crestM - s.footM
  // Concrete falls steeply under the crest and flares at the foot; earth is one plane.
  const k = plan.type === 'embankment' ? 1 : plan.type === 'arch' ? 1.75 : plan.type === 'buttress' ? 1 : 1.12
  return plan.crestM - H * (1 - Math.pow(1 - t, k))
}

/** The ground its body stands on, a little inside it: no relief is drawn there. Where the foot steps back, behind the step. */
export function damFootprint(plan: DamPlan): P[] {
  const S = plan.stations.slice(1, -1), at = (s: DamStation, d: number): P => ({ x: s.x + s.nx * d, y: s.y + s.ny * d })
  if (S.length < 2) return []
  return [...S.map((s) => at(s, 0.35)), ...S.map((s, i) => at(s, Math.max(plan.widthM * 0.7, Math.min(...S.slice(Math.max(0, i - 2), i + 3).map((q) => q.reachM)) - 2))).reverse()]
}

/** Is this place in a dam or up against it? The lake has no bank there. */
export function besideDams(plans: ReadonlyArray<DamPlan>, m = 6): (x: number, y: number) => boolean {
  return (x, y) => plans.some((p) => p.stations.some((s) => { const d = (x - s.x) * s.nx + (y - s.y) * s.ny; return d > -m && d < s.reachM + m && Math.abs((x - s.x) * s.ny - (y - s.y) * s.nx) < STEP_M }))
}

/**
 * The ground under a dam, held inside its body: a raster smears the wall over tens of metres,
 * and that slope came out through the concrete on both sides. The middle of the crest keeps
 * the height of the crest, because the road over the dam lies on the ground.
 */
export function underDams(plans: ReadonlyArray<DamPlan>): ((x: number, y: number, h: number) => number) | null {
  if (plans.length === 0) return null
  const boxes = plans.map((p) => {
    const xs = p.stations.flatMap((s) => [s.x - s.nx * 40, s.x + s.nx * p.clearM * 1.2]), ys = p.stations.flatMap((s) => [s.y - s.ny * 40, s.y + s.ny * p.clearM * 1.2])
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
  })
  return (x, y, h) => {
    for (let k = 0; k < plans.length; k++) {
      const b = boxes[k], plan = plans[k]
      if (x < b[0] || y < b[1] || x > b[2] || y > b[3]) continue
      // Straight out from its own piece of the wall: under an arch the normals cross, and the line of
      // a far end passes nearer to a point than that of the piece in front of it.
      let near: DamStation | null = null, off = Infinity, along = 0, best = Infinity
      for (const s of plan.stations) {
        const d = (x - s.x) * s.nx + (y - s.y) * s.ny, o = Math.abs((x - s.x) * s.ny - (y - s.y) * s.nx)
        if (d > -45 && d < plan.clearM * 1.2 && o * 2 + Math.abs(d) < best) { best = o * 2 + Math.abs(d); off = o; near = s; along = d }
      }
      if (!near || off > STEP_M * 0.9 + Math.max(0, along) * 0.25) continue
      const W = plan.widthM
      // The crest whole, and a little over: what is laid along it asks here and nowhere else for its height.
      if (along > -2 && along < W + 0.8) return plan.crestM - 0.12
      // The lake comes up to the wall: no bank of the raster's between them.
      if (along < 0) return along > -30 ? Math.min(h, plan.heldM - 3) : h
      // Down at its foot and not just under its face: the relief is a grid of cells ten metres wide, and
      // from a high place in the body to a low one outside it the ground came down in front of the wall.
      if (along < near.reachM) return Math.min(h, near.footM - 0.5)
      // The smear in front of the foot, gone where the valley is itself again.
      const t = Math.min(1, Math.max(0, (along - near.reachM - (plan.clearM - near.reachM) * 0.6) / Math.max(4, plan.clearM * 1.2 - near.reachM - (plan.clearM - near.reachM) * 0.6)))
      const flat = Math.min(h, near.footM + 0.2)
      return flat + (h - flat) * t * t * (3 - 2 * t)
    }
    return h
  }
}
