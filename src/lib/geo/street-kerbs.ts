// ─── street-kerbs ─────────────────────────────────────────────────────────────
// The kerb as a line with a height: a face to the asphalt, a stone on top, and
// lowered where a crossing meets it.
//
// OSM maps neither the kerb's height nor its stone. 14 cm and 30 cm are what a
// city street usually has (the stone a little wide, so it survives at map
// scale); only WHERE it stands comes from the carriageway's outline.
//
// PURE: metres in, metres out.

import type { KerbLine, P2 } from './street-surface'

export const KERB_HEIGHT_M = 0.14
export const KERB_STONE_M = 0.3
/** What is left of the kerb where a crossing meets it. */
export const DROPPED_KERB_M = 0.02
/** Length over which the kerb comes down, each side of the crossing. */
const DROP_FLARE_M = 0.9
/** How far into the pavement the ramp reaches. */
export const DROP_DEPTH_M = 1.1

/** The line people cross along, with half the width of the band. */
export interface CrossingAxis { a: P2; b: P2; half: number }

export interface KerbRun {
  /** At the foot of the kerb, along the asphalt's edge. */
  edge: P2[]
  /** The back of the stone, one per edge point. */
  back: P2[]
  /** The back of the ramp, used where the kerb is lowered. */
  ramp: P2[]
  /** Kerb height at each point, metres. */
  height: number[]
}

/** Crossing axes by cell, so a kerb only meets the ones beside it. */
export function crossingGrid(axes: ReadonlyArray<CrossingAxis>, cell = 12): (p: P2, q: P2) => CrossingAxis[] {
  const grid = new Map<string, CrossingAxis[]>()
  for (const c of axes) {
    for (let i = Math.floor(Math.min(c.a.x, c.b.x) / cell); i <= Math.floor(Math.max(c.a.x, c.b.x) / cell); i++) {
      for (let j = Math.floor(Math.min(c.a.y, c.b.y) / cell); j <= Math.floor(Math.max(c.a.y, c.b.y) / cell); j++) {
        const id = `${i}:${j}`, list = grid.get(id)
        if (list) list.push(c)
        else grid.set(id, [c])
      }
    }
  }
  return (p, q) => {
    if (grid.size === 0) return []
    const out = new Set<CrossingAxis>()
    for (let i = Math.floor(Math.min(p.x, q.x) / cell); i <= Math.floor(Math.max(p.x, q.x) / cell); i++) {
      for (let j = Math.floor(Math.min(p.y, q.y) / cell); j <= Math.floor(Math.max(p.y, q.y) / cell); j++) {
        for (const c of grid.get(`${i}:${j}`) ?? []) out.add(c)
      }
    }
    return [...out]
  }
}

/** Where two segments cross, as a fraction of the first. */
function meet(a: P2, b: P2, c: P2, d: P2): number | null {
  const rx = b.x - a.x, ry = b.y - a.y, sx = d.x - c.x, sy = d.y - c.y
  const den = rx * sy - ry * sx
  if (Math.abs(den) < 1e-9) return null
  const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / den
  const u = ((c.x - a.x) * ry - (c.y - a.y) * rx) / den
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null
}

/** One outline as the runs of kerb that stand on it. */
export function kerbRuns(line: KerbLine, near: (p: P2, q: P2) => CrossingAxis[]): KerbRun[] {
  const n = line.points.length
  const segs = line.closed ? n : n - 1
  if (segs < 1) return []
  const at = (i: number): P2 => line.points[((i % n) + n) % n]
  // Start a closed line on a gap, so a run never breaks at the first vertex.
  let first = 0
  if (line.closed) for (let i = 0; i < segs; i++) if (!line.kerbed[i]) { first = i + 1; break }

  const station: number[] = [0]
  for (let i = 0; i < segs; i++) {
    const a = at(first + i), b = at(first + i + 1)
    station.push(station[i] + Math.hypot(b.x - a.x, b.y - a.y))
  }
  const drops: Array<{ s: number; half: number }> = []
  for (let i = 0; i < segs; i++) {
    const a = at(first + i), b = at(first + i + 1)
    for (const c of near(a, b)) {
      const t = meet(a, b, c.a, c.b)
      if (t === null) continue
      const len = station[i + 1] - station[i] || 1
      const cl = Math.hypot(c.b.x - c.a.x, c.b.y - c.a.y) || 1
      const sin = Math.abs((b.x - a.x) * (c.b.y - c.a.y) - (b.y - a.y) * (c.b.x - c.a.x)) / (len * cl)
      drops.push({ s: station[i] + t * len, half: c.half / Math.max(0.5, sin) })
    }
  }
  const total = station[segs]
  // A kerb round several blocks is thousands of points and a hundred drops:
  // asked in order along it, each point looks only at the drops about it.
  const reach = Math.max(0, ...drops.map((d) => d.half)) + DROP_FLARE_M
  const about = (line.closed ? drops.flatMap((d) => [d, { ...d, s: d.s - total }, { ...d, s: d.s + total }]) : [...drops])
    .sort((p, q) => p.s - q.s)
  let from = 0
  const heightAt = (s: number): number => {
    let h = KERB_HEIGHT_M
    while (from < about.length && about[from].s < s - reach) from++
    for (let i = from; i < about.length && about[i].s <= s + reach; i++) {
      const d = about[i], gap = Math.abs(s - d.s)
      const k = Math.max(0, Math.min(1, (gap - d.half) / DROP_FLARE_M))
      h = Math.min(h, DROPPED_KERB_M + (KERB_HEIGHT_M - DROPPED_KERB_M) * k)
    }
    return h
  }
  const extra: number[] = []
  for (const d of drops) {
    for (const o of [-d.half - DROP_FLARE_M, -d.half, d.half, d.half + DROP_FLARE_M]) {
      let s = d.s + o
      if (line.closed) s = ((s % total) + total) % total
      if (s > 0 && s < total) extra.push(s)
    }
  }
  extra.sort((p, q) => p - q)

  /** Away from the asphalt at a vertex, mitred: the asphalt is on the left. */
  const out = (i: number): P2 => {
    const open = !line.closed
    const p = open && i === 0 ? null : at(first + i - 1), q = at(first + i)
    const r = open && i === segs ? null : at(first + i + 1)
    const nrm = (a: P2, b: P2): P2 => {
      const l = Math.hypot(b.x - a.x, b.y - a.y) || 1
      return { x: (b.y - a.y) / l, y: -(b.x - a.x) / l }
    }
    const u = p ? nrm(p, q) : nrm(q, r!), v = r ? nrm(q, r) : u
    const x = u.x + v.x, y = u.y + v.y, l = Math.hypot(x, y)
    if (l < 1e-6) return v
    const k = Math.min(1.6, 2 / l) / l
    return { x: x * k, y: y * k }
  }

  const runs: KerbRun[] = []
  let run: KerbRun | null = null
  let e = 0
  for (let i = 0; i < segs; i++) {
    const kerbed = line.kerbed[(first + i) % line.kerbed.length]
    while (e < extra.length && extra[e] <= station[i] + 0.01) e++
    if (!kerbed) { run = null; continue }
    const a = at(first + i), b = at(first + i + 1), na = out(i), nb = out(i + 1)
    const len = station[i + 1] - station[i]
    if (len < 1e-6) continue
    const put = (s: number): void => {
      const t = (s - station[i]) / len
      const p = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
      const nx = na.x + (nb.x - na.x) * t, ny = na.y + (nb.y - na.y) * t
      run!.edge.push(p)
      run!.back.push({ x: p.x + nx * KERB_STONE_M, y: p.y + ny * KERB_STONE_M })
      run!.ramp.push({ x: p.x + nx * DROP_DEPTH_M, y: p.y + ny * DROP_DEPTH_M })
      run!.height.push(heightAt(s))
    }
    if (!run) { run = { edge: [], back: [], ramp: [], height: [] }; runs.push(run); put(station[i]) }
    for (; e < extra.length && extra[e] < station[i + 1] - 0.01; e++) put(extra[e])
    put(station[i + 1])
  }
  return runs
}
