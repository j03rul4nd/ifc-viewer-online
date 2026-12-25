// ─── power-poles ──────────────────────────────────────────────────────────────
// Streets of poles whose wires nobody mapped: most of Japan. A pole carries a wire to the next
// one on its own side of its own street, so that is where it is drawn; which poles are joined is
// then a guess, and `infra.guess` says so. A pole with no neighbour stands alone.
//
// PURE: metres in a local plane.

import type { OsmFeature } from './osm-features'
import type { Steps } from './steps'

type V = { x: number; y: number }
type LL = { lat: number; lon: number }

/** Low-voltage spans are short; across a wider gap there is a pole that is not on the map. */
const SPAN_M = 48
/** Off the line of the street by more than this, it is the other side of it. */
const SIDE_M = 3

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

/** A line of two points for each pair of poles that are next to each other in one street. */
export function guessedSpans(features: ReadonlyArray<OsmFeature>, toLocal: (p: LL) => V, along: (p: V) => V | null): OsmFeature[] {
  const key = (q: LL): string => `${q.lat.toFixed(7)},${q.lon.toFixed(7)}`, wired = new Set<string>()
  for (const f of features) if (f.style.infra?.kind === 'line' && f.ring) for (const p of f.ring) wired.add(key(p))
  const poles = features.filter((f) => f.point && f.style.infra?.kind === 'support' && f.style.infra.minor && !wired.has(key(f.point))).map((f) => { const p = toLocal(f.point!); return { f, p, d: along(p) } })
  const out: OsmFeature[] = [], done = new Set<string>()
  poles.forEach((a, i) => {
    if (!a.d) return
    for (const s of [1, -1]) {
      let best = SPAN_M, to = -1
      poles.forEach((b, j) => {
        if (j === i) return
        const x = b.p.x - a.p.x, y = b.p.y - a.p.y, u = (x * a.d!.x + y * a.d!.y) * s, off = Math.abs(x * a.d!.y - y * a.d!.x)
        if (u > 4 && u < best && off < SIDE_M + u * 0.06) { best = u; to = j }
      })
      if (to < 0) continue
      const id = i < to ? `${i}|${to}` : `${to}|${i}`
      if (done.has(id)) continue
      done.add(id)
      out.push({ ...a.f, id: `${a.f.id}~${poles[to].f.id}`, point: undefined, ring: [a.f.point!, poles[to].f.point!], style: { roofShape: 'flat', roofHeightM: 0, infra: { kind: 'line', minor: true, cables: 3, guess: true } } })
    }
  })
  return out
}
