// ─── dam-plan ─────────────────────────────────────────────────────────────────
// Where the crest of a dam runs, how high it stands and where its downstream face meets the
// ground: what a dam is, read from the outline and from the relief and the water round it.
//
// The map gives a line along the crest, or the outline of the whole work. It never says which
// side the lake is on. The water does: the side whose water (or ground) stands higher is
// upstream. The crest is as high as the relief has it, and never under the lake; the foot is
// the ground at the far edge. So the fall between both is the site's own, and the tagged
// height, which counts the foundations, is only kept in the data.
//
// The shape between crest and foot is a type: gravity, arch, embankment. PURE: metres in a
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
  type: 'gravity' | 'arch' | 'embankment'
  crestM: number
  /** Level of the water held, metres; the ground upstream where none is mapped. */
  heldM: number
  widthM: number
  stations: DamStation[]
}

/** Between stations, metres. */
const STEP_M = 4
/** Downstream slopes, metres out for each metre down. */
const SLOPE = { gravity: 0.78, arch: 0.35, embankment: 2.3 }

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
    const fall = crest - quantile(pts.map((p) => g.groundM(p.x, p.y)), 0.04)
    const type = typeOf(infra, edge, fall), widthM = crestWidth(type, fall)
    for (const s of st) {
      const r = across(ring, s, { x: s.nx, y: s.ny }, Math.min(3, widthM * 0.4), 60 + fall * 4)
      s.reachM = Math.max(widthM + 0.5, r ?? widthM + 0.5)
    }
    // One far corner of the outline is not a spur of the face.
    const reach = st.map((s) => s.reachM)
    st.forEach((s, i) => { s.reachM = quantile(reach.slice(Math.max(0, i - 3), i + 4), 0.5) })
    smooth(st, (s) => s.reachM, (s, v) => { s.reachM = v }, 2)
    for (const s of st) s.footM = Math.min(crest, Math.min(g.groundM(s.x + s.nx * s.reachM, s.y + s.ny * s.reachM), g.groundM(s.x + s.nx * (s.reachM + 5), s.y + s.ny * (s.reachM + 5))))
    smooth(st, (s) => s.footM, (s, v) => { s.footM = v }, 2)
    return st.every((s) => Number.isFinite(s.footM)) ? { id, type, crestM: crest, heldM: held, widthM, stations: st } : null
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
  // Level on the relief: the wetter side holds the water, or there is nothing to draw.
  const flat = Math.abs(a.level - b.level) < 1
  if (flat && Math.abs(a.wet - b.wet) < 0.15) return null
  if (flat ? a.wet > b.wet : a.level > b.level) for (const s of st) { s.nx = -s.nx; s.ny = -s.ny }
  held = Math.max(a.level, b.level)
  const crest = Math.max(quantile(st.map((s) => g.groundM(s.x, s.y)), 0.7), held + 1.2)
  let fall = crest - Math.min(a.level, b.level)
  if (infra.heightM && infra.heightM < 400) fall = Math.max(fall, Math.min(infra.heightM, fall * 1.5))
  const type = typeOf(infra, edge, fall), widthM = crestWidth(type, fall)
  for (const s of st) {
    s.x -= (s.nx * widthM) / 2; s.y -= (s.ny * widthM) / 2
    // Down its own slope until the ground comes up to meet it.
    s.reachM = widthM + 0.5; s.footM = crest
    for (let d = widthM + 1; d < widthM + fall * SLOPE[type] * 1.4 + 2; d += 1.5) {
      const z = g.groundM(s.x + s.nx * d, s.y + s.ny * d), own = crest - (d - widthM) / SLOPE[type]
      s.reachM = d; s.footM = Math.min(s.footM, Math.max(own, Math.min(z, crest)))
      if (z >= own) break
    }
  }
  smooth(st, (s) => s.reachM, (s, v) => { s.reachM = v }, 2); smooth(st, (s) => s.footM, (s, v) => { s.footM = v }, 2)
  return { id, type, crestM: crest, heldM: held, widthM, stations: st }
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
  if (infra.dam) return infra.dam === 'buttress' ? 'gravity' : infra.dam === 'gravity' && bow(edge) > 0.12 && fall > 40 ? 'arch' : infra.dam
  if (bow(edge) > 0.09 && fall > 15) return 'arch'
  return dist(edge[0], edge[edge.length - 1]) > fall * 14 ? 'embankment' : 'gravity'
}

/** How far a line bows off its chord, as a share of it. */
function bow(edge: ReadonlyArray<P>): number {
  const a = edge[0], b = edge[edge.length - 1], l = dist(a, b) || 1
  return Math.max(...edge.map((p) => Math.abs((p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x)) / l)) / l
}

const crestWidth = (type: DamPlan['type'], fall: number): number => type === 'embankment' ? Math.min(12, 4 + fall * 0.1) : Math.min(14, 2.4 + fall * 0.055)

/** Elevation of the work's own surface at `d` metres downstream of the upstream edge of the crest. */
export function damSurfaceM(plan: DamPlan, s: DamStation, d: number): number {
  if (d <= plan.widthM) return plan.crestM
  const t = Math.min(1, (d - plan.widthM) / Math.max(0.5, s.reachM - plan.widthM)), H = plan.crestM - s.footM
  // Concrete falls steeply under the crest and flares at the foot; earth is one plane.
  const k = plan.type === 'embankment' ? 1 : plan.type === 'arch' ? 1.75 : 1.25
  return plan.crestM - H * (1 - Math.pow(1 - t, k))
}

/**
 * The ground under a dam, held inside its body: a raster smears the wall over tens of metres,
 * and that slope came out through the concrete on both sides. The middle of the crest keeps
 * the height of the crest, because the road over the dam lies on the ground.
 */
export function underDams(plans: ReadonlyArray<DamPlan>, spacingM: number): ((x: number, y: number, h: number) => number) | null {
  if (plans.length === 0) return null
  const boxes = plans.map((p) => {
    const xs = p.stations.flatMap((s) => [s.x - s.nx * 40, s.x + s.nx * s.reachM]), ys = p.stations.flatMap((s) => [s.y - s.ny * 40, s.y + s.ny * s.reachM])
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
  })
  return (x, y, h) => {
    for (let k = 0; k < plans.length; k++) {
      const b = boxes[k], plan = plans[k]
      if (x < b[0] || y < b[1] || x > b[2] || y > b[3]) continue
      let near: DamStation | null = null, off = Infinity, along = 0
      for (const s of plan.stations) {
        const d = (x - s.x) * s.nx + (y - s.y) * s.ny, o = Math.abs((x - s.x) * s.ny - (y - s.y) * s.nx)
        if (d > -45 && d < s.reachM && o < off) { off = o; near = s; along = d }
      }
      if (!near || off > STEP_M * 0.9 + Math.max(0, along) * 0.02) continue
      const W = plan.widthM, keep = Math.min(spacingM, W * 0.42)
      // The lake comes up to the wall: no bank of the raster's between them.
      if (along < 0) return along > -30 ? Math.min(h, plan.heldM - 3) : h
      if (along >= keep && along <= W - keep) return plan.crestM - 0.12
      if (along < keep) return Math.min(h, plan.crestM - 6)
      return Math.min(h, damSurfaceM(plan, near, along) - 2.5)
    }
    return h
  }
}
