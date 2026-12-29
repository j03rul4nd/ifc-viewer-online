// ─── Where a picture that knows its place goes ───────────────────────────────
// A world file says six numbers and not in which system they are; a GeoTIFF says
// both. From there, four corners in the world, and from them its place on any
// plan. Pure.

import { gridToWgs84, normalizeEpsgCode, resolveCrs } from '../../geo/crs'
import { groundBetween, type Frame } from '../frame'
import type { PlanPoint } from '../types'
import type { World } from '../world'

/** From pixels, x to the right and y down from the corner of the first one, to the numbers of a system: X = a·x + b·y + c, Y = d·x + e·y + f. */
export type Six = [a: number, b: number, c: number, d: number, e: number, f: number]
/** Top left, top right, bottom right, bottom left, as it is looked at. */
export type Corners = [World, World, World, World]

export const isWorldFile = (name: string): boolean => /\.(pgw|pngw|jgw|jpgw|jpegw|tfw|tifw|wld|bpw|gfw)$/i.test(name)
export const isPrj = (name: string): boolean => /\.(prj|qpj)$/i.test(name)
export const stem = (name: string): string => name.replace(/\.(aux\.xml|[^.]+)$/i, '').toLowerCase()
/** The six lines of a world file, that speak of the middle of the first pixel. */
export function readSix(text: string): Six | null {
  const n = text.trim().split(/\s+/).map((x) => Number(x.replace(',', '.'))); if (n.length < 6 || !n.slice(0, 6).every(Number.isFinite)) return null
  const [a, d, b, e, c, f] = n; if (Math.abs(a * e - b * d) < 1e-24) return null
  return [a, b, c - a / 2 - b / 2, d, e, f - d / 2 - e / 2]
}
const cornersIn = (s: Six, w: number, h: number): Array<[number, number]> => [[0, 0], [w, 0], [w, h], [0, h]].map(([x, y]) => [s[0] * x + s[1] * y + s[2], s[3] * x + s[4] * y + s[5]])
/** Null: it falls outside of where that system is good, or nobody here knows it. */
export function cornersOf(s: Six, w: number, h: number, code: string): Corners | null {
  const p = cornersIn(s, w, h); if (code === 'EPSG:4326') return p.every(([x, y]) => Math.abs(x) <= 180 && Math.abs(y) <= 90) ? p.map(([lon, lat]) => ({ lat, lon })) as Corners : null
  const def = resolveCrs(code); if (!def.ok) return null
  const out = p.flatMap(([x, y]) => { const r = gridToWgs84(def.value, x, y); return r.ok && Number.isFinite(r.value.lat) && Number.isFinite(r.value.lon) ? [{ lat: r.value.lat, lon: r.value.lon }] : [] })
  return out.length === 4 ? out as Corners : null
}
export const middleOf = (c: Corners): World => ({ lat: c.reduce((n, p) => n + p.lat, 0) / 4, lon: c.reduce((n, p) => n + p.lon, 0) / 4 })

export interface Guess { code: string; /** From its middle to the project. */ km: number; corners: Corners }
/** Farther than this it is not of this project, or it is not that system. */
export const NEAR_KM = 60
/** National ones, that are tried where they are good. */
const OTHERS = ['3857', '2154', '27700', '2056', '21781', '28992', '31370', '3763', '3003', '3004', '31256', '31254', '31255', '5514', '2180', '3035', '6677', '28355', '28356', '2193']
/**
 * In which systems these numbers fall near the project, the usual one first. A world file does not say its system, so
 * this is a guess and is said as one: ED50 falls two hundred metres from ETRS89 and both look right.
 */
export function guessSystem(s: Six, w: number, h: number, near: World, /** The one of the model, if it says it. */ own: string | null = null): Guess[] {
  const p = cornersIn(s, w, h), code = (n: number | string): string => `EPSG:${n}`
  if (p.every(([x, y]) => Math.abs(x) <= 180 && Math.abs(y) <= 90) && Math.hypot(s[0], s[3]) < 0.1) { const c = cornersOf(s, w, h, code(4326))!; return [{ code: code(4326), km: groundBetween(middleOf(c), near) / 1000, corners: c }] }
  const zone = Math.floor((near.lon + 180) / 6) + 1, europe = near.lat > 34 && near.lat < 72 && near.lon > -32 && near.lon < 45, zones = [zone, zone - 1, zone + 1].filter((z) => z > 0 && z < 61)
  const list = [...(own ? [own] : []), ...zones.flatMap((z) => (europe ? [code(25800 + z)] : [])), ...zones.map((z) => code((near.lat < 0 ? 32700 : 32600) + z)), ...OTHERS.map(code), ...(europe ? zones.map((z) => code(23000 + z)) : [])]
  const out: Guess[] = []
  for (const c of new Set(list)) {
    const corners = cornersOf(s, w, h, c); if (!corners) continue
    const km = groundBetween(middleOf(corners), near) / 1000
    // ETRS89 and WGS84 are the same here: one of them is enough.
    if (km <= NEAR_KM && !out.some((g) => groundBetween(middleOf(g.corners), middleOf(corners)) < 2)) out.push({ code: c, km, corners })
  }
  return out
}
/** What a .prj says: its number, or the one of its name. */
export function systemOf(prj: string): string | null {
  const all = [...prj.matchAll(/(?:AUTHORITY|ID)\s*\[\s*"EPSG"\s*,\s*"?(\d+)"?\s*\]/gi)], last = all[all.length - 1]?.[1]
  if (last && resolveCrs(`EPSG:${last}`).ok) return `EPSG:${last}`
  const utm = /(ETRS|WGS|ED|European)[^"]*?(?:19)?(89|84|50)[^"]*?UTM[^"]*?zone[ _]*(\d{1,2})\s*([NS])?/i.exec(prj)
  if (utm) { const z = Number(utm[3]); return normalizeEpsgCode(`EPSG:${utm[2] === '89' ? 25800 + z : utm[2] === '50' ? 23000 + z : (/s/i.test(utm[4] ?? '') ? 32700 : 32600) + z}`) }
  return /GEOGCS/i.test(prj) && !/PROJCS/i.test(prj) && /WGS|ETRS/i.test(prj) ? 'EPSG:4326' : null
}
/** "ETRS89 / UTM 31N", for who reads it. */
export function systemName(code: string): string {
  const n = Number(/(\d+)$/.exec(code)?.[1]), z = n % 100
  return n === 4326 ? 'WGS84' : n > 25827 && n < 25839 ? `ETRS89 / UTM ${z}N` : n > 32600 && n < 32661 ? `WGS84 / UTM ${z}N` : n > 32700 && n < 32761 ? `WGS84 / UTM ${z}S` : n > 23027 && n < 23039 ? `ED50 / UTM ${z}N` : code
}

/** Where it goes on a plan: one unit to its right and one down, from its top left corner, in metres of the project. `twist`: metres that a corner is off for being drawn flat. */
export interface OnPlan { a: PlanPoint; d: PlanPoint; o: PlanPoint; twist: number }
export function seatOn(c: Corners, frame: Pick<Frame, 'toPlan'>): OnPlan | null {
  const p = c.flatMap((w) => frame.toPlan(w.lat, w.lon) ?? []); if (p.length < 4) return null
  const [t, r, b, l] = p, half = (x: number, y: number): number => (x + y) / 2
  const a = { x: half(r.x - t.x, b.x - l.x), y: half(r.y - t.y, b.y - l.y) }, d = { x: half(l.x - t.x, b.x - r.x), y: half(l.y - t.y, b.y - r.y) }
  const o = { x: (t.x + r.x + b.x + l.x) / 4 - (a.x + d.x) / 2, y: (t.y + r.y + b.y + l.y) / 4 - (a.y + d.y) / 2 }
  return Math.abs(a.x * d.y - a.y * d.x) < 1e-9 ? null : { a, d, o, twist: Math.hypot(o.x - t.x, o.y - t.y) }
}
export const pointOn = (s: OnPlan, u: number, v: number): PlanPoint => ({ x: s.o.x + s.a.x * u + s.d.x * v, y: s.o.y + s.a.y * u + s.d.y * v })
