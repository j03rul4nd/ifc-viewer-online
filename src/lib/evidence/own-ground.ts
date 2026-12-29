// ─── A ground of one's own ───────────────────────────────────────────────────
// What somebody pastes (tiles, WMTS, WMS, ArcGIS) becomes one address of tiles,
// is tried on the place of the project, and only then can be kept. When it does
// not work it is said why, as far as a browser can know it.
//
// A key in the address never goes with it: it stays in this browser and the
// record has `{key}` in its place.

import { fetchTimeout } from './own-net'
import { levelled } from './ground'
import { asTime } from './own/times'
import { groundSource, type GroundSource } from './ground-paint'
import { resolveProvider } from '../geo/providers'
import { expandTileTemplate } from '../geo/tile-template'
import { guessTileSource, parseWmsLayers, wmsTemplate } from '../geo/tile-source-url'
import type { MapProvider } from '../geo/geo-types'

export interface OwnGround {
  id: string
  name: string
  /** Template of a tile; `{key}` or `{key2}`… where the keys go. */
  url: string
  attribution: string
  maxZoom: number
  /** What the server calls each level, for `{level}`; '' where it has none. */
  levels?: string[]
  /** Pixels of the side of a tile. */
  side: number
  /** The days it has, as its server wrote them when it was brought (./own/times). */
  times?: string
  /** Never kept: the moment that is looked at, in ms. */
  then?: number
  at: string
  by: string
}

export type NoGround =
  /** It is not an address of a map, or not a safe one. */
  | 'not-a-map' | 'not-https'
  | 'offline'
  /** Nobody answers there, or not in time. */ | 'silent'
  /** It gives its picture, and does not let a web page read it. */ | 'not-from-a-web'
  /** It answers, and the browser does not let us know what: a bad key, a bad address or a server closed to web pages look the same. */ | 'unclear'
  /** 401 or 403. */ | 'key'
  /** It only has maps of another kind of coordinates. */ | 'other-crs'
  /** It works, and has nothing on this place. */ | 'not-here'
  /** It answers something that is not a picture. */ | 'no-picture'
export interface Layer { name: string; title: string; template: string; levels?: string[] }
export type Read = { layers: Layer[]; attribution: string } | NoGround
export interface Tried { maxZoom: number; side: number; /** The tile of the place, to be looked at before keeping it. */ picture: Blob }

// ── Keys ─────────────────────────────────────────────────────────────────────

const KEYS = 'ifc-ws-map-keys', SECRET = /^(.*[-_.]?(key|token|secret|signature|password|passwd|pwd)|sig|auth|authkey|app_?id|app_?code|user(name)?|access|k)$/i
/** Letters and numbers mixed, too long to be a word: a key in the path. */
const LOOKS_LIKE_ONE = (s: string): boolean => s.length >= 20 && /^[\w-]+$/.test(s) && /\d/.test(s) && /[a-z]/i.test(s) && !/^(\d+[-_])*\d+$/.test(s) && !/(googlemapscompatible|capabilities|mapserver|webmercator|layer|orto|mosaic|series)/i.test(s)
/** The address without its keys, and the keys. */
export function hideKeys(url: string): { url: string; keys: string[] } {
  const keys: string[] = [], slot = (v: string): string => { let i = keys.indexOf(v); if (i < 0) { keys.push(v); i = keys.length - 1 } return i ? `{key${i + 1}}` : '{key}' }
  const [head, ...rest] = url.split('?'), query = rest.join('?')
  const path = head.replace(/^(https?:\/\/)([^/@]+)@/i, '$1').split('/').map((s, i) => (i > 2 && LOOKS_LIKE_ONE(s) ? slot(s) : s)).join('/')
  const q = query.split('&').map((part) => { const at = part.indexOf('='); if (at < 0) return part; const k = part.slice(0, at), v = part.slice(at + 1); return v && !/^\{.*\}$/.test(v) && SECRET.test(decode(k)) ? `${k}=${slot(v)}` : part }).join('&')
  return { url: query ? `${path}?${q}` : path, keys }
}
const decode = (s: string): string => { try { return decodeURIComponent(s) } catch { return s } }
/** How many keys an address waits for. */
export const keysOf = (url: string): number => new Set(url.match(/\{key\d*\}/g) ?? []).size
const all = (): Record<string, string[]> => { try { const v: unknown = JSON.parse(localStorage.getItem(KEYS) ?? '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, string[]> : {} } catch { return {} } }
/** Kept by the address without them: the same source in another project has them too. False: the browser did not keep them. */
export function keepKeys(url: string, keys: readonly string[]): boolean { if (!keys.length) return true; try { localStorage.setItem(KEYS, JSON.stringify({ ...all(), [url]: keys })); return true } catch { return false } }
/** The address with its keys. Null: they are not in this browser. */
export function withKeys(url: string, keys: readonly string[] | undefined = all()[url]): string | null {
  const n = keysOf(url)
  if (!n) return url
  if (!Array.isArray(keys) || keys.length < n || keys.some((k) => typeof k !== 'string' || !k)) return null
  return keys.reduce((u, k, i) => u.split(i ? `{key${i + 1}}` : '{key}').join(k), url)
}
/** As the rest of the app asks for a source. Null: its keys are not here. */
export function ownProvider(g: OwnGround): (MapProvider & { levels?: string[] }) | null {
  const plain = withKeys(g.url), url = plain && g.then !== undefined ? `${plain}&TIME=${asTime(g.then)}` : plain
  return url && /^https:\/\//i.test(url) ? { id: g.then === undefined ? g.id : `${g.id}@${g.then}`, kind: 'custom', urlTemplate: url, attribution: g.attribution || g.name, maxZoom: g.maxZoom, tileDimension: g.side, ...(g.levels ? { levels: g.levels } : {}), requiresTermsNotice: false, homepage: '', lastReviewed: '' } : null
}

const SHARED = 'ifc-ws-own-grounds'
const isOwn = (v: unknown): v is OwnGround => { const o = v as OwnGround | null; return !!o && typeof o === 'object' && [o.id, o.name, o.url, o.attribution].every((x) => typeof x === 'string') && Number.isFinite(o.maxZoom) && o.side > 0 }
/** The ones that somebody wants in all the projects of this browser. */
export function sharedGrounds(): OwnGround[] { try { const v: unknown = JSON.parse(localStorage.getItem(SHARED) ?? '[]'); return Array.isArray(v) ? v.filter(isOwn) : [] } catch { return [] } }
export function shareGround(g: OwnGround, on: boolean): void { try { localStorage.setItem(SHARED, JSON.stringify([...sharedGrounds().filter((x) => x.url !== g.url), ...(on ? [g] : [])])) } catch { /* it stays in its project */ } }
/** The ones of the project and the shared ones, each address once. */
export const allGrounds = (own: readonly OwnGround[] | undefined): OwnGround[] => { const mine = (own ?? []).filter(isOwn); return [...mine, ...sharedGrounds().filter((s) => !mine.some((m) => m.url === s.url))] }

// ── Reading what was pasted ──────────────────────────────────────────────────

/** Scale of the level 0 in squares of 256, and half the side of its world. */
const WHOLE = 559082264.0287178, HALF = 20037508.342789244
const MERCATOR = /(3857|900913|102100|102113|3785|googlemaps|google_maps|webmercator|web_mercator|spherical|^pm$|^gm$|^g$)/i
const local = (e: Element, n: string): Element[] => [...e.children].filter((c) => c.localName === n), one = (e: Element, n: string): string => local(e, n)[0]?.textContent?.trim() ?? ''

/** Layers of a WMTS that come in the squares every web map uses, each as an address of tiles. */
export function readWmts(xml: string, from: string): { layers: Layer[]; attribution: string; others: number } {
  const doc = new DOMParser().parseFromString(xml, 'application/xml'), root = doc.documentElement, contents = local(root, 'Contents')[0]
  if (!contents) return { layers: [], attribution: '', others: 0 }
  const sets = new Map(local(contents, 'TileMatrixSet').map((s) => {
    // The squares of every web map: which level each one is says it its size, and not its name. Some call the first one "01", and some leave the far ones out.
    const levels: string[] = [], mercator = MERCATOR.test(one(s, 'SupportedCRS').split(':').pop() ?? '')
    for (const m of mercator ? local(s, 'TileMatrix') : []) {
      const z = Math.round(Math.log2(WHOLE / Number(one(m, 'ScaleDenominator')) / (Number(one(m, 'TileWidth')) / 256))), wide = Number(one(m, 'MatrixWidth')), [x, y] = one(m, 'TopLeftCorner').split(/\s+/).map(Number)
      if (z >= 0 && z <= 24 && wide === 2 ** z && Math.abs(Math.abs(x) - HALF) < 2 && Math.abs(Math.abs(y) - HALF) < 2) levels[z] = one(m, 'Identifier')
    }
    for (let z = 0; z < levels.length; z++) levels[z] ??= ''
    const plain = levels.every((n, z) => n === String(z))
    return [one(s, 'Identifier'), { ok: levels.some(Boolean), levels: plain ? undefined : levels }] as const
  }))
  const kvp = [...root.getElementsByTagName('*')].filter((e) => e.localName === 'Operation' && e.getAttribute('name') === 'GetTile').flatMap((e) => [...e.getElementsByTagName('*')].filter((g) => g.localName === 'Get').map((g) => [...g.attributes].find((a) => a.localName === 'href')?.value ?? '')).find(Boolean)
  const layers: Layer[] = []; let others = 0
  for (const l of local(contents, 'Layer')) {
    const id = one(l, 'Identifier'), set = local(l, 'TileMatrixSetLink').map((s) => one(s, 'TileMatrixSet')).find((s) => sets.get(s)?.ok), formats = local(l, 'Format').map((f) => f.textContent?.trim() ?? '').filter((f) => /^image\/(png|jpe?g|webp)/.test(f))
    if (!set) { others++; continue }
    const levels = sets.get(set)!.levels, z = levels ? '{level}' : '{z}', styles = local(l, 'Style'), style = one(styles.find((s) => s.getAttribute('isDefault') === 'true') ?? styles[0] ?? l, styles.length ? 'Identifier' : 'none') || 'default'
    const rest = local(l, 'ResourceURL').find((r) => r.getAttribute('resourceType') === 'tile' && /^image\/(png|jpe?g|webp)/.test(r.getAttribute('format') ?? ''))?.getAttribute('template')
    const u = rest ? rest.replace(/\{TileMatrixSet\}/i, set).replace(/\{Style\}/i, style).replace(/\{TileMatrix\}/i, z).replace(/\{TileRow\}/i, '{y}').replace(/\{TileCol\}/i, '{x}')
      .replace(/\{(\w+)\}/g, (m, name: string) => (/^([xyz]|level)$/.test(name) ? m : dimension(l, name)))
      : formats.length ? `${ask(kvp || from)}SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${encodeURIComponent(id)}&STYLE=${encodeURIComponent(style)}&TILEMATRIXSET=${encodeURIComponent(set)}&TILEMATRIX=${z}&TILEROW={y}&TILECOL={x}&FORMAT=${encodeURIComponent(formats[0])}` : ''
    if (u) layers.push({ name: id, title: one(l, 'Title') || id, template: https(u), ...(levels ? { levels } : {}) })
  }
  const provider = local(root, 'ServiceProvider')[0], ident = local(root, 'ServiceIdentification')[0]
  return { layers, attribution: (provider && one(provider, 'ProviderName')) || (ident && one(ident, 'Title')) || '', others }
}
const dimension = (l: Element, name: string): string => { const d = local(l, 'Dimension').find((x) => one(x, 'Identifier').toLowerCase() === name.toLowerCase()); return encodeURIComponent((d && (one(d, 'Default') || one(d, 'Value'))) || 'default') }
/** Many servers say http of themselves, and answer in https all the same. */
const https = (u: string): string => u.replace(/^http:\/\//i, 'https://')
const OGC = /^(service|version|request|layer|layers|style|styles|crs|srs|bbox|width|height|format|transparent|tilematrixset|tilematrix|tilerow|tilecol|tiled|exceptions)$/i
/** The endpoint, with what is not of the request itself (a key, a map file), ready for more. */
const ask = (u: string): string => { const [head, ...q] = https(u).split('?'), rest = q.join('?').split('&').filter((p) => p && !OGC.test(decode(p.split('=')[0]))); return `${head}?${rest.map((p) => `${p}&`).join('')}` }

const statusOf = (r: Response): NoGround | null => (r.ok ? null : r.status === 401 || r.status === 403 || r.status === 407 ? 'key' : r.status === 404 || r.status === 400 || r.status === 410 ? 'not-here' : 'silent')
/** Why a request did not even come back: a browser does not say it, so it is asked again without looking at the answer. */
async function whyNot(url: string): Promise<NoGround> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'offline'
  try { await fetchTimeout(url, { mode: 'no-cors', credentials: 'omit' }) } catch { return 'silent' }
  // A refusal comes without permission to be read too. Only if its picture can be seen is it sure that it is there.
  return (await seen(url)) ? 'not-from-a-web' : 'unclear'
}
const seen = (url: string): Promise<boolean> => new Promise((res) => { if (typeof Image === 'undefined') { res(false); return } const i = new Image(), t = setTimeout(() => res(false), 8000); i.onload = () => { clearTimeout(t); res(i.naturalWidth > 1) }; i.onerror = () => { clearTimeout(t); res(false) }; i.src = url })
async function get(url: string): Promise<Response | NoGround> { try { return await fetchTimeout(url, { credentials: 'omit' }) } catch { return whyNot(url) } }
/** The answer of an address, or why there is none. */
export async function askFor(url: string): Promise<Response | NoGround> { const r = await get(url); return typeof r === 'string' ? r : statusOf(r) ?? r }
/** Many services say what is wrong in a page that arrives as if nothing were. */
const complaint = (text: string): NoGround => (/api.?key|access.?token|unauthori[sz]ed|forbidden|not authori[sz]ed|invalid.?key|authenticat/i.test(text) ? 'key' : /InvalidCRS|InvalidSRS|(crs|srs|projection|tilematrixset).{0,60}(not|no |invalid|unsupported)|(invalid|unsupported|not supported).{0,60}(crs|srs|projection|tilematrixset)/i.test(text) ? 'other-crs' : 'no-picture')

/** What is at an address: one or several layers, each one already as tiles. */
export async function readGround(pasted: string): Promise<Read> {
  const url = pasted.trim().replace(/^<|>$/g, '')
  if (/^http:\/\//i.test(url)) return 'not-https'
  if (!/^https:\/\/[^\s/]+\S*$/i.test(url)) return 'not-a-map'
  const only = (template: string): Read => ({ layers: [{ name: '', title: '', template }], attribution: '' })
  const set = /[?&]tilematrixset=([^&{]+)/i.exec(url)?.[1]
  if (set && !MERCATOR.test(decode(set)) && /tilematrix=/i.test(url)) return 'other-crs'
  if (/request=getcapabilities/i.test(url) && /service=wmts/i.test(url) || /wmtscapabilities\.xml/i.test(url) || (/\bwmts\b/i.test(url) && !/\{|tilematrix=/i.test(url))) {
    const at = /\.xml(\?|$)/i.test(url) ? url : `${ask(url)}SERVICE=WMTS&REQUEST=GetCapabilities`, r = await get(at)
    if (typeof r === 'string') return r
    const bad = statusOf(r); if (bad) return bad === 'not-here' ? 'not-a-map' : bad
    const text = await r.text().catch(() => ''), w = readWmts(text, at)
    return w.layers.length ? { layers: w.layers, attribution: w.attribution } : w.others ? 'other-crs' : complaint(text) === 'no-picture' ? 'not-a-map' : complaint(text)
  }
  const arc = /^(https:\/\/[^?#]*\/(?:MapServer|ImageServer))(?:\/|$|\?|#)/i.exec(url)
  if (arc && !/wms|\/tile\/\{/i.test(url)) {
    const token = /[?&]token=[^&]+/i.exec(url)?.[0].slice(1) ?? '', r = await get(`${arc[1]}?f=json${token ? `&${token}` : ''}`)
    if (typeof r === 'string') return r
    const bad = statusOf(r); if (bad) return bad === 'not-here' ? 'not-a-map' : bad
    const j = await r.json().catch(() => null) as { error?: { code?: number }; singleFusedMapCache?: boolean; tileInfo?: { spatialReference?: { wkid?: number; latestWkid?: number } }; copyrightText?: string; mapName?: string; name?: string } | null
    if (!j) return 'not-a-map'
    if (j.error) return [401, 403, 498, 499].includes(j.error.code ?? 0) ? 'key' : 'not-a-map'
    const sr = j.tileInfo?.spatialReference, tiled = !!j.tileInfo && j.singleFusedMapCache !== false && MERCATOR.test(String(sr?.latestWkid ?? sr?.wkid ?? '')), more = token ? `&${token}` : ''
    // Without squares of its own, or with others, it can be asked for a picture of each one.
    const image = /ImageServer$/i.test(arc[1]), template = tiled ? `${arc[1]}/tile/{z}/{y}/{x}${token ? `?${token}` : ''}` : `${arc[1]}/${image ? 'exportImage' : 'export'}?bbox={bbox-epsg-3857}&bboxSR=3857&imageSR=3857&size=512,512&format=${image ? 'jpgpng' : 'png32'}&transparent=true&f=image${more}`
    return { layers: [{ name: '', title: j.mapName ?? j.name ?? '', template }], attribution: j.copyrightText ?? '' }
  }
  const g = guessTileSource(url)
  if (g.kind === 'template') return only(g.template)
  if (g.kind === 'unknown' && !/service=wms|getmap|getcapabilities/i.test(url)) return 'not-a-map'
  const end = g.kind === 'wms' ? g.endpoint : url, r = await get(`${ask(end)}SERVICE=WMS&REQUEST=GetCapabilities`)
  if (typeof r === 'string') return r
  const bad = statusOf(r); if (bad) return bad === 'not-here' ? 'not-a-map' : bad
  const text = await r.text().catch(() => ''), w = parseWmsLayers(text)
  if (w.layers.length) return { layers: w.layers.map((l) => ({ ...l, template: wmsTemplate(end, l.name) })), attribution: w.attribution }
  return /<Layer[\s>]/.test(text) ? 'other-crs' : complaint(text) === 'no-picture' ? 'not-a-map' : complaint(text)
}

// ── Trying it on the place ───────────────────────────────────────────────────

const WMS_TO = 22, HIGH = 22, LOW = 3
const tileOf = (lat: number, lon: number, z: number): [number, number] => { const n = 2 ** z, s = Math.sin((lat * Math.PI) / 180); return [Math.floor(((lon + 180) / 360) * n), Math.floor((0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n)] }

/** One tile where the project is, and then the ones around that say how near it goes: ten requests at the most. */
export async function tryGround({ template, levels }: Pick<Layer, 'template' | 'levels'>, at: { lat: number; lon: number }, sizeOf: (b: Blob) => Promise<number | null> = measure): Promise<Tried | NoGround> {
  const shot = async (z: number): Promise<{ b: Blob; side: number } | NoGround> => {
    const [x, y] = tileOf(at.lat, at.lon, z), u = levelled(template, levels, z), r = u ? await get(expandTileTemplate(u, z, x, y)) : 'not-here'
    if (typeof r === 'string') return r
    const bad = statusOf(r); if (bad) return bad
    if (r.status === 204) return 'not-here'
    const b = await r.blob().catch(() => null)
    if (!b?.size) return 'not-here'
    const side = /^image\/(?!svg)/i.test(b.type) || !b.type || /octet/i.test(b.type) ? await sizeOf(b) : null
    return side ? { b, side } : /text|xml|json|html/i.test(b.type) ? complaint((await b.text()).slice(0, 4000)) : 'no-picture'
  }
  const whole = /\{bbox/i.test(template)
  let z = 17, first = await shot(z), why: NoGround | null = null
  // Far from here it may still have something: a map of a country stops much before a street.
  while (typeof first === 'string') { why ??= first; if (first !== 'not-here' || z <= LOW) return why; z = Math.max(LOW, z - 4); first = await shot(z) }
  const good = first
  if (whole) return { maxZoom: WMS_TO, side: good.side, picture: good.b }
  let top = z, picture = good.b
  for (let n = 0; top < HIGH && n < 6; n++) { const s = await shot(top + 1); if (typeof s === 'string') break; top++; if (top <= 18) picture = s.b }
  return { maxZoom: top, side: good.side, picture }
}
async function measure(b: Blob): Promise<number | null> { try { const i = await createImageBitmap(b), w = i.width; i.close(); return w } catch { return null } }

/** The ground of this name: one of the person, or one of ours. */
export function sourceOf(id: string, own: readonly OwnGround[] | undefined, dark: boolean): GroundSource | null {
  const o = own?.find((g) => g.id === id), p = o ? ownProvider(o) : resolveProvider(id)
  return p && groundSource(p, dark)
}
