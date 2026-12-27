// ─── tunnel-ground ────────────────────────────────────────────────────────────
// THE HILL OVER THE FIRST METRES OF A TUNNEL. An elevation of ten metres a cell, or one
// smoothed from the air, has no step at a portal: it begins to rise at the mouth and is
// over the vault twenty metres in, and until there the tube stuck out of the slope or the
// slope ran through the tube. The builders filled it: a vault built in the open, and earth
// on it. That earth is given back here, where the relief does not already have it.
//
// It is only ever raised, over the bore and down both its sides, and it begins one cell of
// the ground's own mesh behind the front, which is what holds it.
//
// Its height is an ESTIMATE. PURE: metres in, metres out.

import { HILL_FROM_M, HILL_M, VAULT_COVER_M, VAULT_FROM_M, vaultCrownM } from './earthworks'
import { latLonToNormalized, metresToNormalized } from './geo-math'
import type { OsmFeature } from './osm-features'

type P = { x: number; y: number }
/** Earth on the crown of the vault, and the slope of what lies at its sides. */
const EARTH_M = 1.1, SIDE = 1 / 1.5
/** So far in it is as high as the vault; then it comes down to whatever the hill is, metres. */
const WHOLE_M = 44, GONE_M = 74
/** More than this is not earth laid on a vault. */
const MOST_M = 9.5

export interface TunnelMound { path: ReadonlyArray<P & { s: number }>; halfM: number; topM: number; fromM: number; spare?: ReadonlyArray<Spared> }
/** A road in the open beside the bore: no earth is tipped on it. */
interface Spared { a: P; b: P; halfM: number }

const key = (p: { lat: number; lon: number }): string => `${p.lat.toFixed(7)},${p.lon.toFixed(7)}`

/** The mounds of a district, in metres round `at`; `groundM` the ground as measured there. */
export function tunnelMounds(features: ReadonlyArray<OsmFeature>, toLocal: (p: { lat: number; lon: number }) => P, groundM: (x: number, y: number) => number, cellM: number): TunnelMound[] {
  const bored = (f: OsmFeature): boolean => f.vertical?.structure === 'tunnel'
  const ways = features.filter((f) => (f.kind === 'road' ? f.style.roadClass === 'vehicular' : f.kind === 'rail' && f.style.railKind !== 'platform') && f.ring && f.ring.length > 1 && f.widthM !== undefined && !f.vertical?.carPark && !f.style.crossing)
  if (!ways.some(bored)) return []
  const open = new Set<string>()
  for (const f of ways) if (!bored(f)) for (const p of [f.ring![0], f.ring![f.ring!.length - 1]]) open.add(`${f.kind}${key(p)}`)
  const out: TunnelMound[] = []
  const roads = ways.filter((f) => !bored(f)).map((f) => ({ line: f.ring!.map(toLocal), halfM: f.widthM! / 2 + 1.5 }))
  const side = (a: P, b: P, c: P): number => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)
  const cross = (a: P, b: P, c: P, d: P): boolean => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0
  /** The other carriageway, still in the open where this one is already in: not what passes over the bore. */
  const beside = (path: ReadonlyArray<P>, reach: number): Spared[] => {
    const x0 = Math.min(...path.map((p) => p.x)) - reach, x1 = Math.max(...path.map((p) => p.x)) + reach, y0 = Math.min(...path.map((p) => p.y)) - reach, y1 = Math.max(...path.map((p) => p.y)) + reach, got: Spared[] = []
    for (const { line, halfM } of roads) {
      const near: Spared[] = []
      for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i]; if (Math.max(a.x, b.x) >= x0 && Math.min(a.x, b.x) <= x1 && Math.max(a.y, b.y) >= y0 && Math.min(a.y, b.y) <= y1) near.push({ a, b, halfM }) }
      if (near.length && !near.some((q) => path.some((p, i) => i > 0 && cross(path[i - 1], p, q.a, q.b)))) got.push(...near)
    }
    return got
  }
  for (const f of ways) {
    if (!bored(f)) continue
    const line = f.ring!.map(toLocal), whole = line.reduce((s, p, i) => s + (i ? Math.hypot(p.x - line[i - 1].x, p.y - line[i - 1].y) : 0), 0)
    if (whole < VAULT_FROM_M) continue
    for (const end of [0, 1] as const) {
      const r = end ? [...line].reverse() : line
      if (!open.has(`${f.kind}${key(f.ring![end ? f.ring!.length - 1 : 0])}`)) continue
      const path: Array<P & { s: number }> = [{ ...r[0], s: 0 }]
      for (let i = 1, s = 0; i < r.length && s < GONE_M; i++) {
        const l = Math.hypot(r[i].x - r[i - 1].x, r[i].y - r[i - 1].y), n = Math.max(1, Math.ceil(l / 4))
        for (let k = 1; k <= n && s < GONE_M; k++) { s += l / n; path.push({ x: r[i - 1].x + ((r[i].x - r[i - 1].x) * k) / n, y: r[i - 1].y + ((r[i].y - r[i - 1].y) * k) / n, s }) }
      }
      const g0 = groundM(r[0].x, r[0].y), hill = Math.max(...path.map((p) => groundM(p.x, p.y)))
      if (!Number.isFinite(g0) || hill - g0 < HILL_FROM_M || (hill - g0 < VAULT_COVER_M && !line.some((p) => groundM(p.x, p.y) - g0 >= HILL_M))) continue
      const functional = f.kind === 'rail' ? 'railway' as const : 'road' as const, halfM = f.widthM! / 2 + 0.9
      out.push({ path, halfM: halfM + 1.2, topM: g0 + vaultCrownM(halfM, functional) + EARTH_M, fromM: Math.max(2, cellM * 1.15), spare: beside(path, halfM + 1.2 + MOST_M / SIDE) })
    }
  }
  return out
}

/** The ground with that earth on it. */
export function overTunnels(mounds: ReadonlyArray<TunnelMound>): ((x: number, y: number, h: number) => number) | null {
  if (!mounds.length) return null
  const reach = mounds.map((m) => { const r = m.halfM + MOST_M / SIDE; return { m, x0: Math.min(...m.path.map((p) => p.x)) - r, x1: Math.max(...m.path.map((p) => p.x)) + r, y0: Math.min(...m.path.map((p) => p.y)) - r, y1: Math.max(...m.path.map((p) => p.y)) + r } })
  return (x, y, h) => {
    let up = h
    for (const { m, x0, x1, y0, y1 } of reach) {
      if (x < x0 || x > x1 || y < y0 || y > y1) continue
      let d = Infinity, s = 0, ahead = false
      for (let i = 1; i < m.path.length; i++) {
        const a = m.path[i - 1], b = m.path[i], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1, raw = ((x - a.x) * dx + (y - a.y) * dy) / l2, t = Math.max(0, Math.min(1, raw)), e = Math.hypot(x - a.x - dx * t, y - a.y - dy * t)
        if (e < d) { d = e; s = a.s + (b.s - a.s) * t; ahead = i === 1 && raw < 0 }
      }
      if (ahead || s < m.fromM) continue
      const top = m.topM - Math.max(0, d - m.halfM) * SIDE - Math.max(0, s - WHOLE_M) * (MOST_M / (GONE_M - WHOLE_M))
      if (top <= up) continue
      let clear = Infinity
      for (const { a, b, halfM } of m.spare ?? []) {
        const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)))
        clear = Math.min(clear, Math.hypot(x - a.x - dx * t, y - a.y - dy * t) - halfM)
      }
      up = Math.max(up, Math.min(top, h + Math.min(MOST_M, Math.max(0, clear))))
    }
    return up
  }
}

/** The same on the map's own plane, for the patch; null where no tunnel goes into a hill. */
export function tunnelGround(features: ReadonlyArray<OsmFeature>, measuredM: (nx: number, ny: number) => number, anchorLat: number, anchorLon: number, cellM: number): ((nx: number, ny: number, h: number) => number) | null {
  if (!features.some((f) => f.vertical?.structure === 'tunnel')) return null
  const o = latLonToNormalized(anchorLat, anchorLon), k = metresToNormalized(anchorLat)
  const over = overTunnels(tunnelMounds(features, (p) => { const n = latLonToNormalized(p.lat, p.lon); return { x: (n.nx - o.nx) / k, y: (n.ny - o.ny) / k } }, (x, y) => measuredM(o.nx + x * k, o.ny + y * k), cellM))
  return over && ((nx, ny, h) => over((nx - o.nx) / k, (ny - o.ny) / k, h))
}
