// ─── The ground under the plan ───────────────────────────────────────────────
// Pure. The plan stays straight and the tiles are the ones that turn: each one
// is laid by its corners, taken from the world to the metres of the project by
// the same frame the photos use, so a photo and the street under it cannot
// disagree.

import { expandTileTemplate } from '../geo/tile-template'
import type { MapProvider } from '../geo/geo-types'
import type { Frame } from './frame'
import type { PlanPoint } from './types'

/** From the square of a tile (0 to 1, right and down) to metres of the project. */
export type Lay = readonly [a: number, b: number, c: number, d: number, e: number, f: number]
export interface GroundTile { key: string; z: number; x: number; y: number; url: string; lay: Lay }
export interface Window { x0: number; y0: number; x1: number; y1: number }

/** More than these at once is not looking at a place: it is taking the map away. */
export const MOST_TILES = 48
const EQUATOR_M = 40075016.686, RAD = Math.PI / 180

const tileAt = (lat: number, lon: number, z: number): { x: number; y: number } => {
  const n = 2 ** z, s = Math.sin(Math.max(-85.05, Math.min(85.05, lat)) * RAD)
  return { x: ((lon + 180) / 360) * n, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n }
}
const worldAt = (x: number, y: number, z: number): { lat: number; lon: number } => {
  const n = 2 ** z
  return { lat: Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) / RAD, lon: (x / n) * 360 - 180 }
}

/** Null: this tile falls outside of where the frame is good. */
export function layOf(frame: Frame, z: number, x: number, y: number): Lay | null {
  const at = (u: number, v: number): PlanPoint | null => { const w = worldAt(x + u, y + v, z); return frame.toPlan(w.lat, w.lon) }
  const o = at(0, 0), r = at(1, 0), d = at(0, 1), e = at(1, 1)
  if (!o || !r || !d || !e) return null
  // The two sides, each one the middle of both edges: the fourth corner takes its share of what does not fit.
  const a = (r.x - o.x + e.x - d.x) / 2, b = (r.y - o.y + e.y - d.y) / 2, c = (d.x - o.x + e.x - r.x) / 2, f = (d.y - o.y + e.y - r.y) / 2
  return [a, b, c, f, (o.x + r.x + d.x + e.x) / 4 - (a + c) / 2, (o.y + r.y + d.y + e.y) / 4 - (b + f) / 2]
}

type Source = Pick<MapProvider, 'urlTemplate' | 'maxZoom' | 'tileDimension'> & { levels?: readonly string[] }
/** The address of a level, by the name its server gives it. Null: it has not got it. */
export const levelled = (template: string, levels: readonly string[] | undefined, z: number): string | null => (!levels ? template : levels[z] ? template.replace('{level}', () => encodeURIComponent(levels[z])) : null)

/** The tiles that are seen, the ones in the middle first. `k`: pixels of the screen in a metre. */
export function tilesFor(frame: Frame, see: Window, k: number, from: Source): GroundTile[] {
  const mid = frame.toWorld({ x: (see.x0 + see.x1) / 2, y: (see.y0 + see.y1) / 2 })
  if (!mid || !(k > 0)) return []
  const corners = [[see.x0, see.y0], [see.x1, see.y0], [see.x1, see.y1], [see.x0, see.y1]].map(([x, y]) => frame.toWorld({ x, y }))
  if (corners.some((c) => !c)) return []
  const across = EQUATOR_M * Math.cos(mid.lat * RAD)
  // Never stretched to more than one and a half, while the source has more to give.
  let z = Math.max(0, Math.min(from.maxZoom, Math.ceil(Math.log2((across * k) / from.tileDimension) - 0.585)))
  for (; z >= 0; z--) {
    const url = levelled(from.urlTemplate, from.levels, z); if (!url) continue
    const p = corners.map((c) => tileAt(c!.lat, c!.lon, z)), n = 2 ** z
    const x0 = Math.floor(Math.min(...p.map((q) => q.x))), x1 = Math.floor(Math.max(...p.map((q) => q.x))), y0 = Math.max(0, Math.floor(Math.min(...p.map((q) => q.y)))), y1 = Math.min(n - 1, Math.floor(Math.max(...p.map((q) => q.y))))
    if ((x1 - x0 + 1) * (y1 - y0 + 1) > MOST_TILES * 4) continue
    const out: GroundTile[] = []
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
      const lay = layOf(frame, z, x, y)
      if (!lay || !meets(lay, see)) continue
      const w = ((x % n) + n) % n
      out.push({ key: `${z}/${w}/${y}`, z, x: w, y, url: expandTileTemplate(url, z, w, y), lay })
    }
    if (out.length > MOST_TILES) continue
    const c = tileAt(mid.lat, mid.lon, z), far = (t: GroundTile): number => Math.hypot(t.x + 0.5 - c.x, t.y + 0.5 - c.y)
    return out.sort((a, b) => far(a) - far(b))
  }
  return []
}

/** The window has the sides straight and the tile is turned: it is asked on the axes of both. */
function meets([a, b, c, d, e, f]: Lay, w: Window): boolean {
  const xs = [e, e + a, e + c, e + a + c], ys = [f, f + b, f + d, f + b + d]
  if (Math.max(...xs) < w.x0 || Math.min(...xs) > w.x1 || Math.max(...ys) < w.y0 || Math.min(...ys) > w.y1) return false
  const det = a * d - b * c, u: number[] = [], v: number[] = []
  for (const [x, y] of [[w.x0, w.y0], [w.x1, w.y0], [w.x1, w.y1], [w.x0, w.y1]]) { u.push(((x - e) * d - (y - f) * c) / det); v.push(((y - f) * a - (x - e) * b) / det) }
  return Math.max(...u) >= 0 && Math.min(...u) <= 1 && Math.max(...v) >= 0 && Math.min(...v) <= 1
}

/** A round length for the bar of the scale, of at most `px` pixels. */
export function scaleBar(k: number, px = 110): { metres: number; px: number } {
  const most = px / k, ten = 10 ** Math.floor(Math.log10(most)), metres = [5, 2, 1].map((n) => n * ten).find((n) => n <= most) ?? ten
  return { metres, px: metres * k }
}
