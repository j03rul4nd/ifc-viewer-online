// What people paste when asked for "a map URL": an XYZ template, a WMTS
// template or a tile copied from the network tab, a WMS endpoint, an ArcGIS
// service. All become one template tile-template.ts can expand.

import { BBOX_TOKEN } from './tile-template'

export type TileSourceGuess =
  | { kind: 'template'; template: string }
  /** A WMS endpoint without layers: ask the server which it has. */
  | { kind: 'wms'; endpoint: string }
  | { kind: 'unknown' }

const WMS_PARAMS = /^(service|version|request|layers|styles|crs|srs|bbox|width|height|format|transparent|tiled|exceptions)$/i

export function guessTileSource(raw: string): TileSourceGuess {
  const url = raw.trim()
  if (!/^https:\/\//i.test(url) || /\s/.test(url)) return { kind: 'unknown' }
  if (url.includes(BBOX_TOKEN)) return { kind: 'template', template: url }
  const named = url
    .replace(/\{TileMatrixSet\}/i, 'GoogleMapsCompatible').replace(/\{Style\}/i, 'default').replace(/\{Time\}/i, 'current')
    .replace(/\{TileMatrix\}/i, '{z}').replace(/\{TileRow\}/i, '{y}').replace(/\{TileCol\}/i, '{x}')
    .replace(/\{switch:([^,}]+)[^}]*\}/, '$1')
  if (['{z}', '{x}', '{y}'].every((p) => named.includes(p))) return { kind: 'template', template: named }

  let u: URL
  try { u = new URL(url) } catch { return { kind: 'unknown' } }
  const param = (name: string): string | null => [...u.searchParams].find(([k]) => k.toLowerCase() === name)?.[1] ?? null

  const arcgis = /^(.*\/(?:MapServer|ImageServer))\/?(?:tile\/.*)?$/i.exec(u.origin + u.pathname)
  if (arcgis && !/wms/i.test(u.pathname)) return { kind: 'template', template: `${arcgis[1]}/tile/{z}/{y}/{x}` }

  if (param('tilematrix') && param('tilerow') && param('tilecol')) {
    const template = url
      .replace(/(tilematrix=)(?:[^&]*:)?\d+/i, '$1{z}')
      .replace(/(tilerow=)\d+/i, '$1{y}').replace(/(tilecol=)\d+/i, '$1{x}')
    return { kind: 'template', template }
  }
  if (/^wms$/i.test(param('service') ?? '') || /wms/i.test(u.pathname)) {
    const layers = param('layers')
    if (layers) return { kind: 'template', template: wmsTemplate(url, layers) }
    return { kind: 'wms', endpoint: url }
  }
  return { kind: 'unknown' }
}

/** GetMap template for a layer; keeps the server's own parameters (a key, a map file). */
export function wmsTemplate(endpoint: string, layers: string, format = 'image/png'): string {
  const u = new URL(endpoint)
  const keep = [...u.searchParams].filter(([k]) => !WMS_PARAMS.test(k)).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}&`).join('')
  return `${u.origin}${u.pathname}?${keep}SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=${encodeURIComponent(layers)}&STYLES=`
    + `&CRS=EPSG:3857&BBOX=${BBOX_TOKEN}&WIDTH=512&HEIGHT=512&FORMAT=${format}`
}

export interface WmsLayer { name: string; title: string }

/** Layers a WMS draws in web mercator. Empty = none usable. */
export function parseWmsLayers(xml: string): { layers: WmsLayer[]; attribution: string } {
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  const child = (e: Element, n: string): string => [...e.children].find((c) => c.localName === n)?.textContent?.trim() ?? ''
  const layers: WmsLayer[] = []
  const walk = (e: Element, inherited: boolean): void => {
    const mercator = inherited || [...e.children].some((c) => /^(CRS|SRS)$/.test(c.localName) && /EPSG:(3857|900913)/.test(c.textContent ?? ''))
    const name = child(e, 'Name')
    if (name && mercator) layers.push({ name, title: child(e, 'Title') || name })
    for (const c of e.children) if (c.localName === 'Layer') walk(c, mercator)
  }
  for (const cap of [...doc.getElementsByTagName('*')].filter((e) => e.localName === 'Capability')) {
    for (const c of cap.children) if (c.localName === 'Layer') walk(c, false)
  }
  const service = [...doc.getElementsByTagName('*')].find((e) => e.localName === 'Service')
  return { layers, attribution: service ? child(service, 'Title') : '' }
}

export async function fetchWmsLayers(endpoint: string): Promise<{ layers: WmsLayer[]; attribution: string } | null> {
  const u = new URL(endpoint)
  for (const k of [...u.searchParams.keys()]) if (WMS_PARAMS.test(k)) u.searchParams.delete(k)
  u.searchParams.set('SERVICE', 'WMS'); u.searchParams.set('REQUEST', 'GetCapabilities')
  try {
    const res = await fetch(u, { signal: AbortSignal.timeout(30_000) })
    if (!res.ok) return null
    const r = parseWmsLayers(await res.text())
    return r.layers.length ? r : null
  } catch { return null }
}
