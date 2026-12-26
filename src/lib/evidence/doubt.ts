// ─── A place that a file says and that may not be its place ──────────────────
// Pure. Many programs write a place when nobody has put one: 21 of the 48
// real files looked at said Boston. It is a doubt and not an error:
// somebody may build there.

import { degreeAt } from './frame'

/** Zero degrees is not here: the reader of the file (geo/georef-ladder.ts) already takes it as having no place. */
export type Doubt = 'default' | 'sea'
/** What Revit writes when nobody puts the place, with its older and its newer city list. Seen in files of buildings that are elsewhere. */
const DEFAULTS: ReadonlyArray<readonly [number, number]> = [[42.3587, -71.0567], [42.3582, -71.0598], [42.213, -71.0329]]
const NEAR_M = 400
/** The outline has no small islands and is off by some kilometres: nearer than this from a coast nothing is said. */
const OFFSHORE_M = 80_000

const metres = (lat: number, lon: number, a: number, b: number): number => { const m = degreeAt(lat); return Math.hypot((a - lat) * m.n, ((((b - lon + 540) % 360) + 360) % 360 - 180) * m.e) }

/** Rings of longitude and latitude, in degrees, from tenths written as steps. */
export const ringsOf = (packed: string): number[][] => packed.split(';').map((r) => { let x = 0, y = 0; const v = r.split(' ').map(Number), out: number[] = []; for (let i = 0; i + 1 < v.length; i += 2) { x += v[i]; y += v[i + 1]; out.push(x / 10, y / 10) } return out })

export function doubtOf(lat: number, lon: number, land: ReadonlyArray<readonly number[]> = []): Doubt | null {
  if (DEFAULTS.some(([a, b]) => metres(a, b, lat, lon) < NEAR_M)) return 'default'
  if (!land.length) return null
  let inside = false, near = Infinity
  for (const r of land) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const x = r[i], y = r[i + 1], u = r[j], v = r[j + 1]
    if ((y > lat) !== (v > lat) && lon < ((u - x) * (lat - y)) / (v - y) + x) inside = !inside
    // The nearest point of the side, in the metres of here.
    const m = degreeAt(lat), px = (lon - x) * m.e, py = (lat - y) * m.n, dx = (u - x) * m.e, dy = (v - y) * m.n, k = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy || 1)))
    near = Math.min(near, Math.hypot(px - dx * k, py - dy * k))
  }
  return !inside && near > OFFSHORE_M ? 'sea' : null
}
