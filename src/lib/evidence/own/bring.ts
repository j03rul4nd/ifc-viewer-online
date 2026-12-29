// ─── The things of a service around the project, as a file ───────────────────
// It is asked once and kept with its day: it works without a connection, and it
// is known how old it is. A WFS is of `land.ts`; here, the others.

import { bboxAround } from '../../layers/wfs'
import { bringWfs, isLandFile, readLand, type NoLand, type NoOffer } from '../land'
import { askFor } from '../own-ground'
import type { World } from '../world'
import type { Item, What } from './what'

export interface Brought { file: File; n: number; /** The server had more than it gave. */ more: boolean }
export type NotBrought = NoOffer | NoLand | 'too-big'
const MOST = 2000, HEAVY = 40 * 1024 * 1024
const named = (s: string): string => (s.split(':').pop() || 'data').replace(/[^\p{L}\p{N}_-]+/gu, '-').slice(0, 80)
type P2 = [number, number]
interface Esri { geometry?: { x?: number; y?: number; points?: P2[]; paths?: P2[][]; rings?: P2[][] } | null; attributes?: Record<string, unknown> }

const area = (r: readonly P2[]): number => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1] }, 0) / 2
/** The features of an ArcGIS, in degrees: old servers do not write GeoJSON. A ring by the clock is an outside, and the others are its holes. */
export function fromEsri(f: Esri): object | null {
  const g = f.geometry, of = (geometry: object): object => ({ type: 'Feature', geometry, properties: f.attributes ?? {} }); if (!g) return null
  if (typeof g.x === 'number' && typeof g.y === 'number') return of({ type: 'Point', coordinates: [g.x, g.y] })
  if (g.points) return of({ type: 'MultiPoint', coordinates: g.points })
  if (g.paths) return of({ type: 'MultiLineString', coordinates: g.paths })
  if (!g.rings) return null
  const parts: P2[][][] = []; for (const r of g.rings) if (area(r) <= 0 || !parts.length) parts.push([r]); else parts[parts.length - 1].push(r)
  return of({ type: 'MultiPolygon', coordinates: parts })
}
const file = (features: readonly unknown[], name: string, more: boolean): Brought => ({ file: new File([JSON.stringify({ type: 'FeatureCollection', features })], `${named(name)}.geojson`, { type: 'application/geo+json' }), n: features.length, more })

export async function bringThings(w: What, item: Item, at: World, radius: number): Promise<Brought | NotBrought> {
  if (w.kind === 'wfs' && w.caps) return bringWfs({ url: w.url, caps: w.caps }, item.id, at, radius, MOST)
  if (!item.href) return 'not-land'
  const [x0, y0, x1, y1] = bboxAround(at.lat, at.lon, radius).map((n) => Number(n.toFixed(6)))
  if (w.kind === 'arcfeatures') {
    const r = await askFor(`${item.href}where=1%3D1&geometry=${[x0, y0, x1, y1].join('%2C')}&geometryType=esriGeometryEnvelope&inSR=4326&outSR=4326&outFields=*&returnGeometry=true&f=json`); if (typeof r === 'string') return r
    const j = await r.json().catch(() => null) as { features?: Esri[]; exceededTransferLimit?: boolean; error?: unknown } | null; if (!j || j.error || !Array.isArray(j.features)) return 'not-land'
    const l = j.features.flatMap((f) => fromEsri(f) ?? []); return l.length ? file(l, item.title, !!j.exceededTransferLimit) : 'empty'
  }
  if (w.kind === 'ogcapi') {
    const r = await askFor(`${item.href}${item.href.includes('?') ? '&' : '?'}bbox=${[x0, y0, x1, y1].join(',')}&limit=1000`); if (typeof r === 'string') return r
    const j = await r.json().catch(() => null) as { features?: unknown[]; numberMatched?: number; links?: Array<{ rel?: string }> } | null; if (!j || !Array.isArray(j.features)) return 'not-land'
    return j.features.length ? file(j.features, item.title, typeof j.numberMatched === 'number' ? j.numberMatched > j.features.length : !!j.links?.some((l) => l.rel === 'next')) : 'empty'
  }
  // A file on the internet: whole, and it is cut when it is drawn.
  const r = await askFor(item.href); if (typeof r === 'string') return r
  if (Number(r.headers.get('content-length')) > HEAVY) return 'too-big'
  const b = await r.blob().catch(() => null), last = decodeURIComponent(item.href.split('?')[0].split('/').pop() ?? ''), name = isLandFile(last) ? last : `${named(last || item.title)}.geojson`
  if (!b?.size) return 'not-land'
  if (b.size > HEAVY) return 'too-big'
  const d = await readLand(b, name); return typeof d === 'string' ? d : { file: new File([b], name, { type: b.type }), n: d.features.length, more: false }
}
