// Whether something covers a place, by the box it says of itself, and how far
// it is when it does not. Boxes are [west, south, east, north], in degrees.

import { gridToWgs84, normalizeEpsgCode, resolveCrs } from '../../geo/crs'
import { groundBetween } from '../frame'
import type { World } from '../world'

export type Box4 = [number, number, number, number]
/** `world`: it says the whole world, which is not saying much. Null: it does not say. */
export type Reach = { here: true; world?: true } | { here: false; km: number } | null

export function reachOf(b: Box4 | null | undefined, at: World): Reach {
  if (!b || !b.every(Number.isFinite) || b[2] < b[0] || b[3] < b[1]) return null
  const lon = Math.min(Math.max(at.lon, b[0]), b[2]), lat = Math.min(Math.max(at.lat, b[1]), b[3])
  if (lon === at.lon && lat === at.lat) return { here: true, ...(b[2] - b[0] > 350 && b[3] - b[1] > 140 ? { world: true as const } : {}) }
  // The nearest side may be the other one, going round by the other way.
  const other = Math.abs(((b[0] - at.lon + 540) % 360) - 180) < Math.abs(((b[2] - at.lon + 540) % 360) - 180) ? b[0] : b[2]
  return { here: false, km: Math.min(groundBetween(at, { lat, lon }), groundBetween(at, { lat, lon: other })) / 1000 }
}

const R = 6378137, DEG = 180 / Math.PI
/** A box in the numbers of some system, in degrees. Null: that system is not known here. */
export function boxFrom(b: Box4, code: string | number): Box4 | null {
  const n = /(\d+)\D*$/.exec(String(code))?.[1] ?? '', clip = ([w, s, e, u]: number[]): Box4 => [Math.max(-180, w), Math.max(-90, s), Math.min(180, e), Math.min(90, u)]
  if (!b.every(Number.isFinite)) return null
  if (/^(4326|4258|4269|84)$/.test(n)) return clip(b)
  if (/^(3857|102100|900913|3785|102113)$/.test(n)) { const lat = (y: number): number => Math.atan(Math.sinh(y / R)) * DEG; return clip([(b[0] / R) * DEG, lat(b[1]), (b[2] / R) * DEG, lat(b[3])]) }
  const def = resolveCrs(normalizeEpsgCode(`EPSG:${n}`) ?? `EPSG:${n}`); if (!def.ok) return null
  const p = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]].flatMap(([x, y]) => { const r = gridToWgs84(def.value, x, y); return r.ok ? [r.value] : [] })
  return p.length < 4 ? null : clip([Math.min(...p.map((q) => q.lon)), Math.min(...p.map((q) => q.lat)), Math.max(...p.map((q) => q.lon)), Math.max(...p.map((q) => q.lat))])
}
