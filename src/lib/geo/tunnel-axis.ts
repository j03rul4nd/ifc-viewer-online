// ─── tunnel-axis ─────────────────────────────────────────────────────────────
// THE LINE ONE DRIVES THROUGH A MODEL'S TUNNEL, on the surface of its road.
//
// A tunnel comes as one file or as many: structure, road, lamps, fans. Whoever
// says the line best is believed: an IfcAlignment first, then the carriageway,
// then the lining. Files that stand in one bore have one axis between them.
//
// PURE: scene metres, y up.

export interface AxisPoint { x: number; y: number; z: number }

export interface TunnelAxis {
  /** Stable while the same files are open. */
  id: string
  modelIds: string[]
  /** Scene coordinates on the road surface, a few metres apart, in the sense of the stationing when there is one. */
  points: AxisPoint[]
  /** Stationing (PK) of the first point, metres. Null: the files do not say, and nobody should show one as if they did. */
  startPkM: number | null
}

export interface TunnelAxisModel {
  id: string
  /** Every file that stands in the same bore, this one included. */
  modelIds?: ReadonlyArray<string>
  /** From IfcAlignment, already in scene coordinates. */
  alignments?: ReadonlyArray<{ points: ReadonlyArray<AxisPoint>; startPkM: number | null }>
  /** From the shapes: ModelGround.boreLines. */
  boreLines?: ReadonlyArray<ReadonlyArray<AxisPoint>>
}

/** Two lines this near each other all along are one road seen by two files, metres. */
const SAME_M = 4
/** A line shorter than this is a niche or a room, not a way through. */
const LEAST_M = 15

export const axisLength = (p: ReadonlyArray<AxisPoint>): number => {
  let l = 0
  for (let i = 1; i < p.length; i++) l += Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y, p[i].z - p[i - 1].z)
  return l
}

/** Plan distance from a point to a line. */
export function offAxis(points: ReadonlyArray<AxisPoint>, x: number, z: number): number {
  let best = Infinity
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2)) : 0
    best = Math.min(best, Math.hypot(x - a.x - dx * t, z - a.z - dz * t))
  }
  return best
}

/** Most of the shorter line lies on the other. */
const together = (a: ReadonlyArray<AxisPoint>, b: ReadonlyArray<AxisPoint>): boolean => {
  const [s, l] = axisLength(a) <= axisLength(b) ? [a, b] : [b, a]
  return s.filter((p) => offAxis(l, p.x, p.z) < SAME_M).length > s.length * 0.7
}

/** The part of a long alignment that goes with a bore: the tube and this much road before and after it, metres. */
const ROAD_M = 100
function along(a: { points: ReadonlyArray<AxisPoint>; startPkM: number | null }, bore: ReadonlyArray<AxisPoint>): { points: AxisPoint[]; startPkM: number | null } {
  const at: number[] = [0]
  for (let i = 1; i < a.points.length; i++) at.push(at[i - 1] + axisLength([a.points[i - 1], a.points[i]]))
  const on = at.filter((_, i) => offAxis(bore, a.points[i].x, a.points[i].z) < SAME_M)
  if (on.length === 0) return { points: [...a.points], startPkM: a.startPkM }
  const i0 = at.findIndex((s) => s >= on[0] - ROAD_M), end = on[on.length - 1] + ROAD_M
  return { points: a.points.filter((_, i) => i >= i0 && at[i] <= end), startPkM: a.startPkM === null ? null : a.startPkM + at[i0] }
}

/** One axis for each bore of the open models. */
export function tunnelAxes(models: ReadonlyArray<TunnelAxisModel>): TunnelAxis[] {
  const out: Array<TunnelAxis & { said: boolean }> = []
  const put = (m: TunnelAxisModel, points: ReadonlyArray<AxisPoint>, startPkM: number | null, said: boolean): void => {
    if (points.length < 2 || axisLength(points) < LEAST_M) return
    const ids = m.modelIds ?? [m.id], known = out.find((o) => together(o.points, points))
    if (!known) { out.push({ id: '', modelIds: [...ids], points: points.map((p) => ({ ...p })), startPkM, said }); return }
    for (const id of ids) if (!known.modelIds.includes(id)) known.modelIds.push(id)
    // Of two lines of one kind the longer; a said one is never replaced by a guessed one.
    if ((said && !known.said) || (said === known.said && axisLength(points) > axisLength(known.points) + 1)) {
      known.points = points.map((p) => ({ ...p })); known.startPkM = startPkM ?? known.startPkM; known.said = said
    }
  }
  const bores = models.flatMap((m) => m.boreLines ?? [])
  // An alignment also runs outside: it is a tunnel's when it goes through one, or when the shapes know of none.
  for (const m of models) for (const a of m.alignments ?? []) {
    if (bores.length === 0) { put(m, a.points, a.startPkM, true); continue }
    for (const b of bores) if (together(a.points, b)) { const c = along(a, b); put(m, c.points, c.startPkM, true) }
  }
  for (const m of models) for (const b of m.boreLines ?? []) put(m, b, null, false)
  const seen = new Map<string, number>()
  return out.map(({ said: _said, ...o }) => {
    const key = [...o.modelIds].sort().join('+'), n = (seen.get(key) ?? 0) + 1
    seen.set(key, n)
    return { ...o, id: n > 1 ? `${key}#${n}` : key }
  })
}

/**
 * The middle line through a strip of ground, from cells `{x, y, z}` of its surface: marched
 * from one end, so that a bend, a lay-by or a widening does not break it. `stepM` apart.
 */
export function middleLine(cells: ReadonlyArray<AxisPoint>, stepM = 4): AxisPoint[] {
  if (cells.length < 8) return []
  const mid = (of: ReadonlyArray<AxisPoint>): AxisPoint => {
    const s = of.reduce((a, p) => ({ x: a.x + p.x, y: 0, z: a.z + p.z }), { x: 0, y: 0, z: 0 }), ys = of.map((p) => p.y).sort((a, b) => a - b)
    return { x: s.x / of.length, y: ys[ys.length >> 1], z: s.z / of.length }
  }
  const all = mid(cells)
  const end = cells.reduce((a, p) => (Math.hypot(p.x - all.x, p.z - all.z) > Math.hypot(a.x - all.x, a.z - all.z) ? p : a))
  const near = mid(cells.filter((p) => Math.hypot(p.x - end.x, p.z - end.z) < 25))
  let d = { x: near.x - end.x, z: near.z - end.z }
  const unit = (v: { x: number; z: number }): { x: number; z: number } => { const l = Math.hypot(v.x, v.z) || 1; return { x: v.x / l, z: v.z / l } }
  d = unit(d)
  const slab = (p: { x: number; z: number }, from: number, to: number): AxisPoint[] => cells.filter((q) => {
    const x = q.x - p.x, z = q.z - p.z, a = x * d.x + z * d.z
    return a >= from && a < to && Math.abs(-x * d.z + z * d.x) < 12
  })
  const first = slab(end, -1, 3)
  let p = mid(first.length ? first : [end])
  const out = [p]
  for (let i = 0; i < 5000; i++) {
    const ahead = slab(p, stepM * 0.5, stepM * 1.5)
    if (ahead.length < 2) break
    const q = mid(ahead)
    d = unit({ x: d.x + 2 * unit({ x: q.x - p.x, z: q.z - p.z }).x, z: d.z + 2 * unit({ x: q.x - p.x, z: q.z - p.z }).z })
    out.push(q); p = q
  }
  return out
}
