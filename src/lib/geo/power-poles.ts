// ─── power-poles ──────────────────────────────────────────────────────────────
// Poles whose wires nobody mapped: most of Japan. They stand with their arms across the street.
// No wire is drawn between them: which poles are joined, and how high, is not in the data, and a
// wire on the map is read as a clearance.
//
// PURE: metres in a local plane.

import type { OsmFeature } from './osm-features'
import type { Steps } from './steps'

type V = { x: number; y: number }
type LL = { lat: number; lon: number }

/** Which way the street runs at a place, unit, or null with none near. */
export function* streetDirectionSteps(features: ReadonlyArray<OsmFeature>, toLocal: (p: LL) => V): Steps<(p: V) => V | null> {
  const CELL = 40, grid = new Map<string, Array<[V, V]>>()
  let n = 0
  for (const f of features) {
    if (f.kind !== 'road' || !f.ring) continue
    if (++n % 80 === 0) yield
    const r = f.ring.map(toLocal)
    for (let i = 1; i < r.length; i++) for (let x = Math.floor(Math.min(r[i].x, r[i - 1].x) / CELL) - 1; x <= Math.floor(Math.max(r[i].x, r[i - 1].x) / CELL) + 1; x++) for (let y = Math.floor(Math.min(r[i].y, r[i - 1].y) / CELL) - 1; y <= Math.floor(Math.max(r[i].y, r[i - 1].y) / CELL) + 1; y++) {
      const k = `${x},${y}`, l = grid.get(k)
      if (l) l.push([r[i - 1], r[i]]); else grid.set(k, [[r[i - 1], r[i]]])
    }
  }
  return (p) => {
    let best = 25, out: V | null = null
    for (const [a, b] of grid.get(`${Math.floor(p.x / CELL)},${Math.floor(p.y / CELL)}`) ?? []) {
      const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (l * l))), d = Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t)
      if (d < best && l > 0.5) { best = d; out = { x: dx / l, y: dy / l } }
    }
    return out
  }
}
