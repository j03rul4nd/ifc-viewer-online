// ─── What is this address? ───────────────────────────────────────────────────
// Somebody pastes what the town hall gave them and does not know what it is. It
// is asked here, a few times at the most, and it says: what it is, what it has,
// what of it covers the project, and when it cannot be, why (docs/OWN_RESOURCES.md).
// Nothing is kept: that is of `keep.ts`.

import { decodeXml } from '../../layers/gml'
import { parseCapabilities, type WfsCapabilities } from '../../layers/wfs'
import { BBOX_TOKEN } from '../../geo/tile-template'
import { askFor, readGround, readWmts, type NoGround } from '../own-ground'
import type { World } from '../world'
import { boxFrom, reachOf, type Box4, type Reach } from './reach'
import { readTimes, type Times } from './times'

export type ServiceKind = 'wms' | 'wmts' | 'tiles' | 'arcgis' | 'wfs' | 'ogcapi' | 'arcfeatures' | 'geojson' | 'tiles3d' | 'copc'
/** One thing that can be chosen. */
export interface Item {
  id: string; title: string; reach: Reach
  /** Of a picture: its address by tiles. With `{time}` in `timed` where a moment goes. */
  template?: string; levels?: string[]; timed?: string; times?: Times; /** As the server wrote them. */ said?: string
  /** Of data: where its things are asked for. */
  href?: string
}
export interface What {
  kind: ServiceKind; draws: 'picture' | 'data' | 'volume'
  /** With its key, as it was pasted: it is never kept like this. */
  url: string; host: string
  version: string; title: string; items: Item[]
  /** How many things it has inside, when they are not chosen one by one. */ inside?: number
  /** Whose it is, and what it says of paying and of using it: its own words. */
  credit: string; fees: string; terms: string
  /** Things it has that only come in systems that do not fit in this map. */
  other: { n: number; systems: string[] }
  /** It may be another thing too: `/ows` of a GeoServer gives pictures and data. */
  also?: 'wfs' | 'wms'
  caps?: WfsCapabilities
}
export type Why = NoGround | 'nothing-in-it' | /** A page to be read, not a service. */ 'web-page' | 'one-picture'
export interface Wrong { why: Why; host: string; /** The ones it has, when none fits. */ systems?: string[]; n?: number }
export const isWrong = (x: What | Wrong): x is Wrong => 'why' in x

export const hostOf = (url: string): string => { try { return new URL(url.replace(/[{}]/g, '')).hostname } catch { return '' } }
const https = (u: string): string => u.replace(/^http:\/\//i, 'https://')
const OGC = /^(service|version|acceptversions|request|layers?|styles?|crs|srs|srsname|bbox|width|height|format|transparent|tiled|exceptions|typenames?|outputformat|tilematrixset|tilematrix|tilerow|tilecol|info_format|query_layers)$/i
const decode = (s: string): string => { try { return decodeURIComponent(s) } catch { return s } }
/** The address without what is of one request, ready for another: a key and a map file stay. */
export const base = (u: string): string => { const [head, ...q] = https(u).split('#')[0].split('?'), rest = q.join('?').split('&').filter((p) => p && !OGC.test(decode(p.split('=')[0]))); return `${head}?${rest.map((p) => `${p}&`).join('')}` }
const capsAt = (u: string, service: string): string => `${base(u)}SERVICE=${service}&REQUEST=GetCapabilities`

// ── Reading capabilities ─────────────────────────────────────────────────────

const kids = (e: Element, n: string): Element[] => [...e.children].filter((c) => c.localName === n), one = (e: Element | undefined, n: string): string => (e && kids(e, n)[0]?.textContent?.trim()) || ''
const every = (d: Document, n: string): Element[] => [...d.getElementsByTagName('*')].filter((e) => e.localName === n)
const rootOf = (xml: string): { doc: Document; name: string; space: string } | null => { const doc = new DOMParser().parseFromString(xml, 'application/xml'); return doc.getElementsByTagName('parsererror').length ? null : { doc, name: doc.documentElement.localName, space: doc.documentElement.namespaceURI ?? '' } }
/** Some write "none", and that is an answer; an empty one is not. */
const short = (s: string): string => s.replace(/\s+/g, ' ').trim().slice(0, 400)
function said(doc: Document): Pick<What, 'credit' | 'fees' | 'terms' | 'title'> {
  const s = every(doc, 'ServiceIdentification')[0] ?? every(doc, 'Service')[0], p = every(doc, 'ServiceProvider')[0], own = every(doc, 'Attribution')[0]
  return { title: short(one(s, 'Title')), credit: short(one(own, 'Title') || one(p, 'ProviderName') || every(doc, 'ContactOrganization')[0]?.textContent || one(s, 'Title')), fees: short(one(s, 'Fees')), terms: short(one(s, 'AccessConstraints')) }
}
function boxOf(e: Element): Box4 | null {
  const n = (s: string): number => Number(s), g = kids(e, 'EX_GeographicBoundingBox')[0], l = kids(e, 'LatLonBoundingBox')[0], w = kids(e, 'WGS84BoundingBox')[0]
  if (g) return ['westBoundLongitude', 'southBoundLatitude', 'eastBoundLongitude', 'northBoundLatitude'].map((k) => n(one(g, k))) as Box4
  if (l) return ['minx', 'miny', 'maxx', 'maxy'].map((k) => n(l.getAttribute(k) ?? '')) as Box4
  return w ? [...one(w, 'LowerCorner').split(/\s+/), ...one(w, 'UpperCorner').split(/\s+/)].map(n) as Box4 : null
}
const SQUARES = /EPSG:+(3857|900913|3785|102100)\b/, PLAIN = /^(https?:\/\/[^?]*)/

export function readWms(xml: string, from: string, at: World): What | null {
  const r = rootOf(xml); if (!r || !/^WM(S|T_MS)_Capabilities$/.test(r.name)) return null
  const { doc } = r, version = doc.documentElement.getAttribute('version') ?? '1.3.0', items: Item[] = [], systems = new Set<string>(); let others = 0
  const formats = every(doc, 'GetMap').flatMap((g) => kids(g, 'Format').map((f) => f.textContent?.trim() ?? '')), format = formats.find((f) => f === 'image/png') ?? formats.find((f) => /^image\/png/.test(f)) ?? formats.find((f) => /^image\/(jpe?g|webp)/.test(f)) ?? 'image/png'
  const old = /^1\.[01]/.test(version), crs = (own: Set<string>): string => ['EPSG:3857', 'EPSG:900913', 'EPSG:3785', 'EPSG:102100'].find((c) => own.has(c)) ?? 'EPSG:3857'
  const walk = (e: Element, had: { box: Box4 | null; crs: Set<string>; time: string }): void => {
    const own = new Set([...had.crs, ...[...kids(e, 'CRS'), ...kids(e, 'SRS')].flatMap((c) => (c.textContent ?? '').trim().split(/\s+/)).filter(Boolean)]), box = boxOf(e) ?? had.box
    const time = [...kids(e, 'Extent'), ...kids(e, 'Dimension')].find((d) => d.getAttribute('name')?.toLowerCase() === 'time' && d.textContent?.trim())?.textContent?.trim() ?? had.time, name = one(e, 'Name')
    if (name) {
      if (![...own].some((c) => SQUARES.test(c))) { others++; own.forEach((c) => systems.add(c)) } else {
        const template = `${base(from)}SERVICE=WMS&VERSION=${old ? '1.1.1' : '1.3.0'}&REQUEST=GetMap&LAYERS=${encodeURIComponent(name)}&STYLES=&${old ? 'SRS' : 'CRS'}=${crs(own)}&BBOX=${BBOX_TOKEN}&WIDTH=512&HEIGHT=512&FORMAT=${encodeURIComponent(format)}&TRANSPARENT=TRUE`, times = time ? readTimes(time) : null
        items.push({ id: name, title: short(one(e, 'Title') || name), reach: reachOf(box, at), template, ...(times ? { times, said: time, timed: `${template}&TIME={time}` } : {}) })
      }
    }
    for (const c of kids(e, 'Layer')) walk(c, { box, crs: own, time })
  }
  for (const c of every(doc, 'Capability')) for (const l of kids(c, 'Layer')) walk(l, { box: null, crs: new Set(), time: '' })
  return { kind: 'wms', draws: 'picture', url: from, host: hostOf(from), version, items, ...said(doc), other: { n: others, systems: [...systems] } }
}

export function readWmtsWhat(xml: string, from: string, at: World): What | null {
  const r = rootOf(xml); if (!r || r.name !== 'Capabilities' || !/wmts/i.test(r.space)) return null
  const { doc } = r, got = readWmts(xml, from), c = kids(doc.documentElement, 'Contents')[0], of = new Map((c ? kids(c, 'Layer') : []).map((l) => [one(l, 'Identifier'), l])), used = new Set((c ? kids(c, 'Layer') : []).flatMap((l) => kids(l, 'TileMatrixSetLink').map((s) => one(s, 'TileMatrixSet'))))
  const systems = new Set((c ? kids(c, 'TileMatrixSet') : []).filter((s) => used.has(one(s, 'Identifier'))).map((s) => `EPSG:${/(\d+)\D*$/.exec(one(s, 'SupportedCRS'))?.[1] ?? '?'}`))
  return { kind: 'wmts', draws: 'picture', url: from, host: hostOf(from), version: doc.documentElement.getAttribute('version') ?? '1.0.0', ...said(doc), other: { n: got.others, systems: [...systems] }, items: got.layers.map((l): Item => { const e = of.get(l.name); return { id: l.name, title: short(l.title), reach: reachOf(e && boxOf(e), at), template: l.template, ...(l.levels ? { levels: l.levels } : {}) } }) }
}

export function readWfsWhat(xml: string, from: string, at: World): What | null {
  const r = rootOf(xml); if (!r || r.name !== 'WFS_Capabilities') return null
  const caps = parseCapabilities(xml); if (!caps) return null
  return { kind: 'wfs', draws: 'data', url: from, host: hostOf(from), version: caps.version, ...said(r.doc), other: { n: 0, systems: [] }, caps, items: caps.featureTypes.map((f) => ({ id: f.name, title: short(f.title || f.name), reach: reachOf(f.wgs84Bbox, at) })) }
}

// ── Asking ───────────────────────────────────────────────────────────────────

const textOf = async (r: Response): Promise<string> => decodeXml(await r.arrayBuffer().catch(() => new ArrayBuffer(0)))
const plain = (kind: ServiceKind, draws: What['draws'], url: string, more: Partial<What> = {}): What => ({ kind, draws, url, host: hostOf(url), version: '', title: '', items: [], credit: '', fees: '', terms: '', other: { n: 0, systems: [] }, ...more })
/** What an error page of a service says, when it arrives as if nothing were. */
const asksKey = (s: string): boolean => /api.?key|access.?token|unauthori[sz]ed|forbidden|not authori[sz]ed|invalid.?key|authenticat/i.test(s.slice(0, 4000))
type Tree = Record<string, unknown>
const isTree = (v: unknown): v is Tree => !!v && typeof v === 'object' && !Array.isArray(v), list = (v: unknown): Tree[] => (Array.isArray(v) ? v.filter(isTree) : []), str = (v: unknown): string => (typeof v === 'string' ? v : '')
const nums = (v: unknown): number[] => (Array.isArray(v) ? v.map(Number) : [])

async function arcgis(url: string, at: World): Promise<What | Wrong> {
  const m = /^(https:\/\/[^?#]*\/(MapServer|ImageServer|FeatureServer))(?:\/(\d+))?/i.exec(url)!, token = /[?&]token=[^&#]+/i.exec(url)?.[0].slice(1) ?? '', r = await askFor(`${m[1]}?f=json${token ? `&${token}` : ''}`), wrong = (why: Why): Wrong => ({ why, host: hostOf(url) })
  if (typeof r === 'string') return wrong(r === 'not-here' ? 'not-a-map' : r)
  const j: unknown = await r.json().catch(() => null); if (!isTree(j)) return wrong('not-a-map')
  if (isTree(j.error)) return wrong([401, 403, 498, 499].includes(Number(j.error.code)) ? 'key' : 'not-a-map')
  const e = isTree(j.fullExtent) ? j.fullExtent : isTree(j.extent) ? j.extent : {}, sr = isTree(e.spatialReference) ? e.spatialReference : {}, box = boxFrom([Number(e.xmin), Number(e.ymin), Number(e.xmax), Number(e.ymax)], String(sr.latestWkid ?? sr.wkid ?? '')), reach = reachOf(box, at), layers = list(j.layers).filter((l) => !Array.isArray(l.subLayerIds))
  const words = { title: short(str(j.mapName) || str(j.name) || str(j.serviceDescription)), credit: short(str(j.copyrightText)), version: String(j.currentVersion ?? '') }
  if (/feature/i.test(m[2])) {
    const some = layers.filter((l) => l.geometryType !== undefined && (m[3] === undefined || Number(l.id) === Number(m[3])))
    return some.length ? plain('arcfeatures', 'data', url, { ...words, items: some.map((l) => ({ id: String(l.id), title: str(l.name) || String(l.id), reach, href: `${m[1]}/${Number(l.id)}/query?${token ? `${token}&` : ''}` })) }) : wrong('nothing-in-it')
  }
  const g = await readGround(url); if (typeof g === 'string') return wrong(g)
  const tiled = /\/tile\/\{z\}/.test(g.layers[0].template), whole: Item = { id: '', title: words.title || hostOf(url), reach, template: g.layers[0].template }
  return plain('arcgis', 'picture', url, { ...words, inside: layers.length, items: [whole, ...(tiled || layers.length < 2 || /image/i.test(m[2]) ? [] : layers.map((l) => ({ id: String(l.id), title: str(l.name) || String(l.id), reach, template: `${whole.template}&layers=show:${Number(l.id)}` })))] })
}

const absolute = (href: string, from: string): string => { try { return https(new URL(href, from).toString()) } catch { return '' } }
/** The collections of an OGC API, from its first page or from the page of them. */
async function ogcApi(j: Tree, url: string, at: World): Promise<What | Wrong | null> {
  const same = (href: string): string => (hostOf(href) === hostOf(url) ? href : '')
  let all = j, page = url
  if (!Array.isArray(j.collections)) {
    if (j.itemType !== undefined || (isTree(j.extent) && Array.isArray(j.links) && j.id)) all = { collections: [j] }
    else {
      const to = list(j.links).find((l) => /(^|\/)data$/.test(str(l.rel)) || /\/collections(\?|$)/.test(str(l.href))); if (!to) return null
      page = same(absolute(str(to.href), url)); const r = page ? await askFor(/[?&]f=/.test(page) || !/[?&]f=/.test(url) ? page : `${page}${page.includes('?') ? '&' : '?'}f=json`) : 'not-a-map' as const; if (typeof r === 'string') return { why: r === 'not-here' ? 'not-a-map' : r, host: hostOf(url) }
      const c: unknown = await r.json().catch(() => null); if (!isTree(c) || !Array.isArray(c.collections)) return null; all = c
    }
  }
  const items = list(all.collections).flatMap((c): Item[] => {
    if (c.itemType && c.itemType !== 'feature') return []
    const links = list(c.links).filter((l) => str(l.rel) === 'items' || /\/items(\?|$)/.test(str(l.href))), l = links.find((x) => /geo\+json/.test(str(x.type))) ?? links[0], href = same(l ? absolute(str(l.href), page) : `${page.split('?')[0].replace(/\/$/, '')}${c === j ? '' : `/${encodeURIComponent(str(c.id))}`}/items`)
    const b = isTree(c.extent) && isTree(c.extent.spatial) ? nums((c.extent.spatial.bbox as unknown[] | undefined)?.[0]) : [], box = b.length === 6 ? [b[0], b[1], b[3], b[4]] : b
    return href ? [{ id: str(c.id), title: short(str(c.title) || str(c.id)), reach: box.length === 4 ? reachOf(box as Box4, at) : null, href }] : []
  })
  return items.length ? plain('ogcapi', 'data', url, { title: short(str(j.title)), credit: short(str(j.attribution)), items }) : { why: 'nothing-in-it', host: hostOf(url) }
}

const SERVICES = ['WMS', 'WFS', 'WMTS'] as const
type Service = (typeof SERVICES)[number]
/** The name of the first thing in a file of XML, without reading the rest: a list of 700 maps is read once, by who knows it. */
export const firstName = (xml: string): string => /^(?:\uFEFF|\s|<\?[^>]*\?>|<!--[\s\S]*?-->|<!DOCTYPE[^[>]*(?:\[[\s\S]*?\]\s*)?>)*<(?:[\w.-]+:)?([\w.-]+)/.exec(xml)?.[1] ?? ''
const readAs = (xml: string, u: string, at: World): What | null => { const n = firstName(xml); return /^WM(S|T_MS)_Capabilities$/.test(n) ? readWms(xml, u, at) : n === 'WFS_Capabilities' ? readWfsWhat(xml, u, at) : n === 'Capabilities' ? readWmtsWhat(xml, u, at) : null }
/** Nothing that fits in the map is not an answer to choose from: it is said why. */
const judged = (w: What): What | Wrong => (w.items.length ? w : { why: w.other.n ? 'other-crs' : 'nothing-in-it', host: w.host, ...(w.other.n ? { systems: w.other.systems, n: w.other.n } : {}) })

/** Five requests at the most, to the server that was pasted and to no other. */
export async function whatIs(pasted: string, at: World, as?: Service): Promise<What | Wrong> {
  const url = pasted.trim().replace(/^[<"'«“]+|[>"'»”]+$/g, ''), host = hostOf(url), wrong = (why: Why): Wrong => ({ why, host })
  if (/^http:\/\//i.test(url)) return wrong('not-https')
  if (!/^https:\/\/[^\s/?#]+\S*$/i.test(url)) return wrong('not-a-map')
  if (as) { const r = await askFor(capsAt(url, as)); if (typeof r === 'string') return wrong(r === 'not-here' ? 'not-a-map' : r); const xml = await textOf(r), w = readAs(xml, url, at); return w ? judged(w) : wrong(asksKey(xml) ? 'key' : 'not-a-map') }
  const path = (PLAIN.exec(url)?.[1] ?? url).toLowerCase()
  if (/\/tileset\.json$/.test(path)) return plain('tiles3d', 'volume', url)
  if (/\.(copc\.)?la[sz]$/.test(path)) return plain('copc', 'volume', url)
  if (/\.(png|jpe?g|webp|svg|pdf|tiff?)$/.test(path) && !/\{[xyz]/i.test(url)) return wrong('one-picture')
  if (/\/(MapServer|ImageServer|FeatureServer)(\/|$)/i.test(path) && !/wmsserver|\/tile\/|\/wmts/i.test(path)) return arcgis(url, at)
  const g = await templateOf(url)
  if (g) return typeof g === 'string' ? wrong(g) : plain('tiles', 'picture', url, { items: [{ id: '', title: host, reach: null, template: g.template }] })
  if (/\.(geojson|gpkg|kml|kmz|gpx|gml|zip)$/.test(path) || /outputformat=[^&]*json/i.test(url)) return plain('geojson', 'data', url, { items: [{ id: '', title: decode(path.split('/').pop() ?? host), reach: null, href: url }] })

  const named = SERVICES.find((s) => new RegExp(`service=${s}\\b`, 'i').test(url)) ?? (/wmtscapabilities/i.test(url) ? 'WMTS' : SERVICES.find((s) => new RegExp(`\\b${s}|${s}\\b|${s}server`, 'i').test(path)))
  let why: Why | null = null, asked = 0
  const ask = async (s: Service | null): Promise<What | Wrong | null> => {
    asked++
    const r = await askFor(!s || /\.xml$/.test(path) ? url : capsAt(url, s))
    // Closed, down or without a network: asking again another way says the same.
    if (typeof r === 'string') { why ??= r; return r === 'not-here' ? null : wrong(r) }
    const text = await textOf(r)
    if (/^\s*[{[]/.test(text)) { const j: unknown = (() => { try { return JSON.parse(text) } catch { return null } })(); return isTree(j) ? ofJson(j, url, at) : null }
    const w = readAs(text, url, at); if (w) return judged(w)
    if (asksKey(text)) return wrong('key')
    if (/<html[\s>]/i.test(text.slice(0, 2000))) why ??= 'web-page'
    return null
  }
  if (named) { const w = await ask(named); if (w) return w }
  // It does not say what it is: it is asked to show itself, and then by its names.
  const first = named ? null : await ask(null); if (first) return first
  for (const s of SERVICES) { if (s === named || asked >= 5) continue; const w = await ask(s); if (w) return !isWrong(w) && w.kind === 'wms' && /\/ows\/?$/.test(path) ? { ...w, also: 'wfs' } : w }
  return wrong(why === 'web-page' ? 'web-page' : 'not-a-map')
}

async function ofJson(j: Tree, url: string, at: World): Promise<What | Wrong | null> {
  if (isTree(j.asset) && isTree(j.root)) return plain('tiles3d', 'volume', url)
  if (/^(FeatureCollection|Feature)$/.test(str(j.type))) return plain('geojson', 'data', url, { items: [{ id: '', title: str(j.name) || decode(url.split('?')[0].split('/').pop() ?? ''), reach: null, href: url }] })
  if (Array.isArray(j.tiles) && typeof j.tiles[0] === 'string') { const b = nums(j.bounds); return plain('tiles', 'picture', url, { title: str(j.name), credit: short(str(j.attribution).replace(/<[^>]+>/g, '')), items: [{ id: '', title: str(j.name) || hostOf(url), reach: b.length === 4 ? reachOf(b as Box4, at) : null, template: https(j.tiles[0]) }] }) }
  return ogcApi(j, url, at)
}
/** An address of tiles, read as the maps of here read it: nobody is asked. */
async function templateOf(url: string): Promise<{ template: string } | NoGround | null> {
  if (!/\{(z|TileMatrix|bbox-epsg-3857)\}|tilematrix=[^&]*&|\/tile\/\d+\/\d+\/\d+/i.test(url)) return null
  const g = await readGround(url); return typeof g === 'string' ? (g === 'not-a-map' ? null : g) : { template: g.layers[0].template }
}
