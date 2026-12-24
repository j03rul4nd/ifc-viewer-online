// ─── Data with a place of its own, over the plan ─────────────────────────────
// Plots, pipes, limits of the site: a file of maps (GeoJSON, GeoPackage,
// Shapefile, KML, GPX) or a WFS. It says where it is by itself, so nobody lays
// it: it needs a project with a place in the world, and nothing else.
//
// What a WFS answers is kept as a file with its day. It works without a
// connection, the server is asked once, and it is known how old it is.

import { parseGeoJson, type LonLatZ, type VectorLayerData } from '../layers/geojson'
import { bboxAround, buildGetCapabilitiesUrl, parseCapabilities, planGetFeature, type WfsCapabilities } from '../layers/wfs'
import { decodeXml, parseGml } from '../layers/gml'
import { FLAT_M, groundBetween, type Frame } from './frame'
import { askFor, type NoGround } from './own-ground'

export const isLandFile = (name: string): boolean => /\.(geojson|json|gpkg|zip|shp|kml|kmz|gpx|gml)$/i.test(name)
export type NoLand =
  /** Nothing in it that can be drawn. */ | 'not-land'
  /** Its numbers are metres of some place, and it does not say which. */ | 'no-system'
  /** It says a system that is not known here. */ | 'unknown-system'
  | 'empty'

const reason = (m: string): NoLand => (m === 'projectedWithoutCrs' ? 'no-system' : m === 'unknownCrs' ? 'unknown-system' : m === 'empty' ? 'empty' : 'not-land')
const joined = (l: readonly VectorLayerData[]): VectorLayerData => (l.length === 1 ? l[0] : { ...l[0], features: l.flatMap((d) => d.features) })

export async function readLand(b: Blob, name: string): Promise<VectorLayerData | NoLand> {
  const { readLayerFiles, toGeoJsonDoc } = await import('../layers/layer-files'), got: VectorLayerData[] = []
  let bad: NoLand | null = null
  for (const r of await readLayerFiles([new File([b], name)]).catch(() => [])) {
    if (r.kind === 'error') { bad ??= r.errorKey === 'error.empty' ? 'empty' : 'not-land'; continue }
    const docs: unknown[] = r.kind === 'layers' ? r.layers.map(toGeoJsonDoc) : [/^\s*</.test(r.text) ? parseGml(r.text)?.geojson : r.text]
    for (const d of docs) { const p = parseGeoJson(d, { axisOrder: 'auto' }); if (p.ok) got.push(p.value); else bad ??= reason(p.error.message) }
  }
  return got.length ? joined(got) : bad ?? 'not-land'
}

/** Metres around the building that are drawn: a file of a whole town is cut here. */
export const AROUND_M = 3000
const MOST = 20_000, NAMED = ['name', 'nombre', 'nom', 'nome', 'bezeichnung', 'title', 'titulo', 'nationalcadastralreference', 'refcat', 'label', 'localid', 'ref']
export interface Drawn {
  /** Paths in metres around the origin of the plan, y up. */
  areas: string; lines: string
  points: Array<{ x: number; y: number }>
  /** `wide`: metres there are for it. In metres of the project. */
  names: Array<{ text: string; x: number; y: number; wide: number }>
  /** How many are drawn, and how many are left out for being far or too many. */
  n: number; out: number
  /** Metres from the building to the nearest one. */
  near: number
}

export function drawLand(data: Pick<VectorLayerData, 'features'>, frame: Pick<Frame, 'toPlan'> & Partial<Pick<Frame, 'toWorld'>>, origin: readonly [number, number], box: { x0: number; y0: number; x1: number; y1: number }): Drawn {
  const out: Drawn = { areas: '', lines: '', points: [], names: [], n: 0, out: 0, near: Infinity }, areas: string[] = [], lines: string[] = []
  const f = (n: number): string => n.toFixed(3)
  for (const e of data.features) {
    const g = e.geometry, parts: Array<{ p: LonLatZ[]; area: boolean }> = g.type === 'point' ? g.coords.map((c) => ({ p: [c], area: false })) : g.type === 'line' ? g.parts.map((p) => ({ p, area: false })) : g.polygons.flatMap((q) => q.map((p) => ({ p, area: true })))
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    const there = parts.flatMap(({ p, area }) => { const q = p.flatMap((c) => { const r = frame.toPlan(c[1], c[0]); if (!r) return []; x0 = Math.min(x0, r.x); x1 = Math.max(x1, r.x); y0 = Math.min(y0, r.y); y1 = Math.max(y1, r.y); return [r] }); return q.length === p.length && q.length ? [{ q, area }] : [] })
    const far = there.length ? Math.hypot(Math.max(0, x0 - box.x1, box.x0 - x1), Math.max(0, y0 - box.y1, box.y0 - y1)) : Infinity
    // On the plan that is not true so far away: from its nearest corner, around the Earth.
    const home = far > FLAT_M && there.length ? frame.toWorld?.({ x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2 }) : null
    out.near = Math.min(out.near, home ? parts.reduce((m, { p }) => p.reduce((n, c) => Math.min(n, groundBetween(home, { lat: c[1], lon: c[0] })), m), Infinity) : far)
    if (far > AROUND_M || out.n >= MOST) { out.out++; continue }
    out.n++
    if (g.type === 'point') { out.points.push(...there.map((t) => t.q[0])) } else for (const { q, area } of there) (area ? areas : lines).push(`${q.map((r, i) => `${i ? 'L' : 'M'}${f(r.x - origin[0])} ${f(r.y - origin[1])}`).join('')}${area ? 'Z' : ''}`)
    const keys = Object.keys(e.properties), key = NAMED.reduce<string | undefined>((a, n) => a ?? keys.find((k) => k.split(':').pop()!.toLowerCase() === n && String(e.properties[k] ?? '').trim()), undefined), text = key ? e.properties[key] : null
    if (typeof text === 'string' || typeof text === 'number') { const t = String(text).trim(); if (t) out.names.push({ text: t.slice(0, 60), x: (x0 + x1) / 2, y: (y0 + y1) / 2, wide: g.type === 'point' ? Infinity : x1 - x0 }) }
  }
  return { ...out, areas: areas.join(''), lines: lines.join('') }
}

// ── From a WFS ───────────────────────────────────────────────────────────────

export const isWfs = (url: string): boolean => /service=wfs|\bwfs/i.test(url) && !/service=wms/i.test(url)
export interface Offer { url: string; caps: WfsCapabilities }
export type NoOffer = NoGround | 'not-wfs'

export async function readWfs(pasted: string): Promise<Offer | NoOffer> {
  const url = pasted.trim()
  if (/^http:\/\//i.test(url)) return 'not-https'
  let at: string
  try { at = buildGetCapabilitiesUrl(url) } catch { return 'not-wfs' }
  const r = await askFor(at); if (typeof r === 'string') return r === 'not-here' ? 'not-wfs' : r
  const caps = parseCapabilities(decodeXml(await r.arrayBuffer().catch(() => new ArrayBuffer(0))))
  return caps?.featureTypes.length ? { url, caps } : 'not-wfs'
}

const PAGES = 10
/** The things of one kind around a place, as a file. `more`: the server had more than it gave. */
export async function bringWfs({ url, caps }: Offer, type: string, at: { lat: number; lon: number }, radius: number, most = 2000): Promise<{ file: File; n: number; more: boolean } | NoOffer | 'empty'> {
  const bbox = bboxAround(at.lat, at.lon, radius), features: unknown[] = []
  let crs: unknown, more = false
  for (let page = 0; page < PAGES; page++) {
    const plan = planGetFeature({ endpoint: url, caps, typeName: type, bbox, maxFeatures: most - features.length, startIndex: features.length }); if (!plan) return 'not-wfs'
    const r = await askFor(plan.url); if (typeof r === 'string') return r === 'not-here' ? 'not-wfs' : r
    const text = decodeXml(await r.arrayBuffer().catch(() => new ArrayBuffer(0))); let got: { features?: unknown[]; crs?: unknown } | null = null, all: number | null = null
    if (/^\s*</.test(text)) { const g = parseGml(text); got = g?.geojson ?? null; all = g?.numberMatched ?? null } else try { const j = JSON.parse(text) as { features?: unknown[]; crs?: unknown; numberMatched?: unknown }; got = j; all = typeof j.numberMatched === 'number' ? j.numberMatched : null } catch { /* said below */ }
    if (!got?.features) return 'not-wfs'
    features.push(...got.features); crs ??= got.crs
    const whole = all !== null ? features.length >= all : got.features.length < plan.pageSize
    more = !whole
    if (whole || !plan.paging || !got.features.length || features.length >= most) break
  }
  const doc = { type: 'FeatureCollection', ...(crs ? { crs } : {}), features }, p = parseGeoJson(doc, { axisOrder: 'auto' })
  if (!features.length || (!p.ok && p.error.message === 'empty')) return 'empty'
  if (!p.ok) return 'other-crs'
  return { file: new File([JSON.stringify(doc)], `${(type.split(':').pop() || 'wfs').replace(/[^\p{L}\p{N}_-]+/gu, '-')}.geojson`, { type: 'application/geo+json' }), n: p.value.features.length, more }
}
