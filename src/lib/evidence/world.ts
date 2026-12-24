// ─── Putting a project on the map ────────────────────────────────────────────
// Most models do not say where they are. Somebody presses the same two points
// on the plan and on the map, and from there on there is a frame like the one
// of a file with coordinates. A building is not stretched: it only moves and
// turns, so two points already have something to check with, their distance.
// Pure.

import { degreeAt, frameAt, type Frame } from './frame'
import type { PlanPoint } from './types'

export interface World { lat: number; lon: number }
/** `from`: in metres of the project. */
export interface WorldPair { from: PlanPoint; to: World }
export interface Settled {
  /** Middle of the points, on the plan and in the world, and how it is turned there. */
  at: PlanPoint; lat: number; lon: number; rotationDeg: number
  /** Metres each pair is off. */
  off: number[]
  /** Metres between the two that are farthest apart, on the plan and on the map. */
  far: { plan: number; map: number }
}

/** Nearer than this, two points do not say which way it is turned. */
export const NEAR_M = 1
/** Nobody presses a point of a map better than this. */
export const PRESSED_M = 2

const local = (o: World, w: World): { e: number; n: number } => { const m = degreeAt(o.lat); return { e: (((w.lon - o.lon + 540) % 360) - 180) * m.e, n: (w.lat - o.lat) * m.n } }

/** Null: with these there is no place to put it. */
export function settle(pairs: readonly WorldPair[]): Settled | null {
  if (pairs.length < 2) return null
  const o = pairs[0].to, w = pairs.map((p) => local(o, p.to)), n = pairs.length, far = { plan: 0, map: 0 }
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const a = Math.hypot(pairs[i].from.x - pairs[j].from.x, pairs[i].from.y - pairs[j].from.y); if (a > far.plan) { far.plan = a; far.map = Math.hypot(w[i].e - w[j].e, w[i].n - w[j].n) } }
  if (far.plan < NEAR_M || far.map < NEAR_M) return null
  const at = { x: pairs.reduce((s, p) => s + p.from.x, 0) / n, y: pairs.reduce((s, p) => s + p.from.y, 0) / n }, E = w.reduce((s, q) => s + q.e, 0) / n, N = w.reduce((s, q) => s + q.n, 0) / n
  let dot = 0, cross = 0
  pairs.forEach((p, i) => { const x = p.from.x - at.x, y = p.from.y - at.y, e = w[i].e - E, m = w[i].n - N; dot += x * e + y * m; cross += x * m - y * e })
  const r = Math.atan2(cross, dot), m = degreeAt(o.lat)
  return {
    at, lat: o.lat + N / m.n, lon: ((o.lon + E / m.e + 540) % 360) - 180, rotationDeg: (r * 180) / Math.PI, far,
    off: pairs.map((p, i) => { const x = p.from.x - at.x, y = p.from.y - at.y; return Math.hypot(x * Math.cos(r) - y * Math.sin(r) + E - w[i].e, x * Math.sin(r) + y * Math.cos(r) + N - w[i].n) }),
  }
}
/** The lengths do not match: another point was pressed, or the model is in other units. */
export const mismatched = (s: Settled): boolean => Math.abs(s.far.plan - s.far.map) > Math.max(2 * PRESSED_M, 0.05 * s.far.plan)

export const settledFrame = (pairs: readonly WorldPair[]): Frame | null => { const s = settle(pairs); return s && frameAt(s.lat, s.lon, s.rotationDeg, s.at, Math.max(PRESSED_M, ...s.off)) }

const RAD = Math.PI / 180, R = 6378137
/** The map by itself, with its north up, in metres of where it is looked at. */
export function mapFrame(lat0: number, lon0: number): Frame {
  const k = Math.cos(lat0 * RAD) * R, up = (lat: number): number => Math.asinh(Math.tan(Math.max(-85, Math.min(85, lat)) * RAD)), y0 = up(lat0)
  return {
    toPlan: (lat, lon) => ({ x: (((lon - lon0 + 540) % 360) - 180) * RAD * k, y: (up(lat) - y0) * k }),
    toWorld: (p) => ({ lat: Math.atan(Math.sinh(p.y / k + y0)) / RAD, lon: (((lon0 + p.x / k / RAD + 540) % 360) + 360) % 360 - 180 }),
    northDeg: 0, margin: 0,
  }
}

const good = (lat: number, lon: number): World | null => (Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 85 && Math.abs(lon) <= 180 ? { lat, lon } : null)
/** "41.4036, 2.1744", degrees with minutes and seconds, or the address of a map that has them. Read here: nobody is asked. */
export function readWorld(text: string): World | null {
  const s = text.trim().replace(/−/g, '-'), n = '(-?\\d{1,3}(?:\\.\\d+)?)'
  const osm = /[#&?]map=[\d.]+\/(-?[\d.]+)\/(-?[\d.]+)/.exec(s), url = new RegExp(`(?:@|!3d|[?&](?:q|ll|query|center|mlat)=(?:loc:)?)${n}(?:,|%2C|!4d|&mlon=)\\s*${n}`, 'i').exec(s)
  const exact = /!3d(-?[\d.]+)!4d(-?[\d.]+)/.exec(s)
  if (exact) return good(+exact[1], +exact[2])
  if (osm) return good(+osm[1], +osm[2])
  if (url) return good(+url[1], +url[2])
  if (/^https?:/i.test(s)) return null
  const dms = [...s.matchAll(/(\d{1,3}(?:[.,]\d+)?)\s*°\s*(?:(\d{1,2}(?:[.,]\d+)?)\s*['′’]\s*)?(?:(\d{1,2}(?:[.,]\d+)?)\s*(?:["″”]|'')\s*)?([NSEWO])/gi)]
  if (dms.length === 2) {
    const v = dms.map((d) => { const f = (x?: string): number => Number((x ?? '0').replace(',', '.')); return { v: f(d[1]) + f(d[2]) / 60 + f(d[3]) / 3600, h: d[4].toUpperCase() } }), a = v.find((x) => /[NS]/.test(x.h)), b = v.find((x) => /[EWO]/.test(x.h))
    return a && b ? good(a.h === 'S' ? -a.v : a.v, b.h === 'E' ? b.v : -b.v) : null
  }
  // "41,40 2,17" and "41,40; 2,17" too: with commas inside, something else has to part them.
  const m = /^\(?\s*(-?\d{1,3}(?:\.\d+)?)\s*(?:[,;]\s*|\s+)(-?\d{1,3}(?:\.\d+)?)\s*\)?$/.exec(s) ?? /^\(?\s*(-?\d{1,3},\d+)\s*(?:;\s*|\s+)(-?\d{1,3},\d+)\s*\)?$/.exec(s)
  return m ? good(+m[1].replace(',', '.'), +m[2].replace(',', '.')) : null
}
