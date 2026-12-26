// ─── moat-level ───────────────────────────────────────────────────────────────
// How deep the water of a moat lies between its banks.
//
// A moat is dug: its water stands under the two streets along it, between walls. The
// elevation has it as a dent of a few decimetres at most (15 m of water in a raster of 10 to
// 30 m), and the water came out level with the asphalt. So it lies a step under its own bank,
// one level for the whole basin; the shoreline closes the step with its wall. The step is
// the usual one, an ESTIMATE, except where the relief already shows a deeper one.
//
// PURE: metres of elevation.

import { latLonToNormalized } from './geo-math'
import { ringTester } from './pond-carve'
import type { LatLonPoint, OsmFeature } from './osm-features'

/** Bank to water of a town moat kept full, metres. */
export const MOAT_STEP_M = 1.3
/** A raster this much lower at the bank than on the street behind it has the ditch in it. */
const DEEP_M = 7

export const isMoat = (t: Record<string, string> | undefined): boolean => t?.['water'] === 'moat' || t?.['historic'] === 'moat'

interface P { x: number; y: number }

/**
 * The level of one basin. `ring` in metres, `groundM` the elevation as measured. The street is
 * read a few metres behind the outline, where the raster no longer has the water in it.
 */
export function moatLevelM(ring: ReadonlyArray<P>, groundM: (x: number, y: number) => number): number | null {
  return moatOf(ring, groundM)?.levelM ?? null
}

/** The water of one basin and the street along it, metres. */
export function moatOf(ring: ReadonlyArray<P>, groundM: (x: number, y: number) => number): { levelM: number; bankM: number } | null {
  const n = ring.length
  if (n < 3) return null
  let area = 0
  for (let i = 0, j = n - 1; i < n; j = i++) area += ring[j].x * ring[i].y - ring[i].x * ring[j].y
  const side = area > 0 ? 1 : -1, bank: number[] = [], edge: number[] = []
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n], l = Math.hypot(b.x - a.x, b.y - a.y)
    if (l < 0.5) continue
    const nx = ((b.y - a.y) / l) * side, ny = (-(b.x - a.x) / l) * side
    for (let s = Math.min(6, l / 2); s < l; s += 12) {
      const x = a.x + ((b.x - a.x) * s) / l, y = a.y + ((b.y - a.y) * s) / l, h = groundM(x + nx * 5, y + ny * 5), e = groundM(x, y)
      if (Number.isFinite(h)) bank.push(h)
      if (Number.isFinite(e)) edge.push(e)
    }
  }
  if (!bank.length || !edge.length) return null
  bank.sort((a, b) => a - b); edge.sort((a, b) => a - b)
  // Under the lowest stretch of bank that is no bad pixel, and never a pit where a raster has a cliff.
  const street = bank[Math.floor(bank.length * 0.15)], low = edge[Math.floor(edge.length * 0.05)]
  return { levelM: Math.max(street - DEEP_M, Math.min(street - MOAT_STEP_M, low)), bankM: street }
}

/** The bank is the street's level this far from the water, and the relief's own from there on, metres. */
const BANK_M = 9, FADE_M = 14

/**
 * The ground beside the moats, as a correction of what was measured: the raster comes down to
 * the water over a cell or two, and the street along it tipped into the moat. Its walls hold
 * the bank up: raised to the street, never lowered. Null where there is no moat.
 */
export function moatBanks(features: ReadonlyArray<OsmFeature>, measured: (nx: number, ny: number) => number, mToN: number): ((nx: number, ny: number, h: number) => number) | null {
  const moats = features.filter((f) => f.style.moat && f.ring && f.ring.length > 2).flatMap((f) => {
    const at = f.ring!.map((p) => latLonToNormalized(p.lat, p.lon)), o = at[0], ring = at.map((p) => ({ x: (p.nx - o.nx) / mToN, y: (p.ny - o.ny) / mToN }))
    const m = moatOf(ring, (x, y) => measured(o.nx + x * mToN, o.ny + y * mToN))
    if (!m) return []
    const xs = ring.map((p) => p.x), ys = ring.map((p) => p.y), d = BANK_M + FADE_M
    return [{ o, ring, bankM: m.bankM, on: ringTester(ring), x0: Math.min(...xs) - d, x1: Math.max(...xs) + d, y0: Math.min(...ys) - d, y1: Math.max(...ys) + d }]
  })
  if (!moats.length) return null
  return (nx, ny, h) => {
    let out = h
    for (const m of moats) {
      const x = (nx - m.o.nx) / mToN, y = (ny - m.o.ny) / mToN
      if (h >= m.bankM || x < m.x0 || x > m.x1 || y < m.y0 || y > m.y1) continue
      // Not the bed.
      if (m.on(x, y)) return h
      let best = Infinity
      for (let i = 0, j = m.ring.length - 1; i < m.ring.length; j = i++) {
        const p = m.ring[j], q = m.ring[i], dx = q.x - p.x, dy = q.y - p.y, t = Math.max(0, Math.min(1, ((x - p.x) * dx + (y - p.y) * dy) / (dx * dx + dy * dy || 1)))
        best = Math.min(best, Math.hypot(x - p.x - t * dx, y - p.y - t * dy))
      }
      const w = best <= BANK_M ? 1 : Math.max(0, 1 - (best - BANK_M) / FADE_M)
      out = Math.max(out, h + (m.bankM - h) * w)
    }
    return out
  }
}

/** Longer than this a bridge crosses more than a moat, metres. */
const BRIDGE_M = 60

/** The bridges over a moat, by way id: level with the two streets it lies between. */
export function moatBridges(elements: ReadonlyArray<unknown>): Set<number> {
  type El = { type?: string; id?: number; tags?: Record<string, string>; geometry?: ReadonlyArray<LatLonPoint | null> }
  const out = new Set<number>(), all = elements as ReadonlyArray<El>, moats = all.filter((e) => e?.type === 'way' && isMoat(e.tags) && (e.geometry?.length ?? 0) > 3)
  if (!moats.length) return out
  const o = moats[0].geometry!.find((p) => p)!, kx = 111_320 * Math.cos((o.lat * Math.PI) / 180), ky = 111_132
  const line = (e: El): P[] => (e.geometry ?? []).filter((p): p is LatLonPoint => !!p).map((p) => ({ x: (p.lon - o.lon) * kx, y: (p.lat - o.lat) * ky }))
  const on = moats.map((e) => ringTester(line(e)))
  for (const e of all) {
    if (e?.type !== 'way' || !e.tags?.['highway'] || !e.tags['bridge'] || e.tags['bridge'] === 'no') continue
    const l = line(e)
    let long = 0, wet = false
    for (let i = 1; i < l.length; i++) {
      const a = l[i - 1], b = l[i], d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(2, Math.ceil(d / 3))
      long += d
      for (let k = 1; k < n && !wet; k++) wet = on.some((f) => f(a.x + ((b.x - a.x) * k) / n, a.y + ((b.y - a.y) * k) / n))
    }
    if (wet && long < BRIDGE_M) out.add(e.id!)
  }
  return out
}
