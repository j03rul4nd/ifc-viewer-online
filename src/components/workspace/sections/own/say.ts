// What is said of an address or of a file, in words of everybody, and what to
// ask from whom has it when it cannot be.

import type { NotBrought } from '../../../../lib/evidence/own/bring'
import type { NoLook } from '../../../../lib/evidence/own/drawing'
import { reachOf } from '../../../../lib/evidence/own/reach'
import { systemName } from '../../../../lib/evidence/own/seat'
import type { What, Wrong, Why } from '../../../../lib/evidence/own/what'
import type { NoLand } from '../../../../lib/evidence/land'
import type { World } from '../../../../lib/evidence/world'
import { noGroundText } from '../site/OwnGround'
import { noLandText, noOfferText } from '../site/Lands'
import { noPaperText } from '../site/Lay'
import type { OwnWords } from './strings'

type S = Parameters<typeof noGroundText>[0]
/** How far a drawing falls from the project, in kilometres. Null: it is beside it, and that needs no words. */
export function strayOf(corners: readonly World[] | null, at: World | null): number | null {
  if (!corners?.length || !at) return null
  const lat = corners.map((c) => c.lat), lon = corners.map((c) => c.lon), r = reachOf([Math.min(...lon), Math.min(...lat), Math.max(...lon), Math.max(...lat)], at)
  return r && !r.here && r.km > 0.2 ? r.km : null
}
/** "A few metres", "850 m", "477 km": nobody needs more to know that it is far. */
export const howFar = (km: number, lang: string): string => (km < 1 ? `${Math.round(km * 1000).toLocaleString(lang)} m` : `${km.toLocaleString(lang, { maximumFractionDigits: km < 10 ? 1 : 0 })} km`)

/** Whose it is and what it is. The letters go in brackets: who knows them wants them, and who does not can go on. */
export function kindText(w: What, { t }: OwnWords): string {
  const who = w.credit || w.host
  switch (w.kind) {
    case 'wms': return t('A map service of {{who}} ({{kind}}).', { who, kind: `WMS ${w.version}` })
    case 'wmts': return t('A map service of {{who}} ({{kind}}).', { who, kind: 'WMTS' })
    case 'arcgis': return t('A map service of {{who}} ({{kind}}).', { who, kind: 'ArcGIS' })
    case 'tiles': return t('A map in squares, of {{who}}.', { who })
    case 'wfs': return t('A service of data of {{who}} ({{kind}}): plots, limits or pipes, not a picture.', { who, kind: `WFS ${w.version}` })
    case 'ogcapi': return t('A service of data of {{who}} ({{kind}}): plots, limits or pipes, not a picture.', { who, kind: 'OGC API' })
    case 'arcfeatures': return t('A service of data of {{who}} ({{kind}}): plots, limits or pipes, not a picture.', { who, kind: 'ArcGIS' })
    case 'geojson': return t('A file of data on {{who}}.', { who })
    case 'tiles3d': return t('A scan or a model in 3D, in pieces (3D Tiles). It cannot go on this map, that is flat.')
    default: return t('A cloud of points on the internet. It cannot go on this map, that is flat. Download it and lay it on a floor, in Photos.')
  }
}
/** How much of it is of this place, by what it says of itself. */
export function reachText(w: What, { t, many, lang }: OwnWords): string {
  const n = w.items.length, here = w.items.filter((i) => i.reach?.here), mute = w.items.filter((i) => !i.reach), near = w.items.reduce((m, i) => (i.reach && !i.reach.here ? Math.min(m, i.reach.km) : m), Infinity)
  if (w.kind === 'tiles3d' || w.kind === 'copc') return ''
  const has = w.draws === 'data' ? (w.kind === 'geojson' ? '' : many('It has {{n}} kind of thing./It has {{n}} kinds of things.', n)) : w.inside && w.inside > 1 ? many('It has {{n}} layer./It has {{n}} layers.', w.inside) : n > 1 ? many('It has {{n}} map./It has {{n}} maps.', n) : ''
  const at = here.length === n && here.some((i) => i.reach?.here && i.reach.world) ? t('It says that it covers the whole world, and that promises nothing: look at the map.')
    : here.length ? (n === 1 || here.length === n ? t('It covers your project.') : many('{{n}} covers your project./{{n}} cover your project.', here.length)) : mute.length ? '' : t('It does not cover your project: the nearest is {{far}} away.', { far: howFar(near, lang) })
  return [has, at].filter(Boolean).join(' ')
}

export const itsOwn: readonly Why[] = ['web-page', 'one-picture', 'nothing-in-it', 'other-crs']
export function wrongText(x: Wrong, w: OwnWords, s: S): string {
  const { t } = w
  switch (x.why) {
    case 'web-page': return t('This is a page to read, not the address of a map. The address that is needed is usually in it, called WMS, WMTS or WFS.')
    case 'one-picture': return t('This is the address of a single picture. Download it and drop it here.')
    case 'nothing-in-it': return t('The server answers, and has nothing in it.')
    case 'other-crs': return x.systems?.length ? t('What it has only comes in {{list}}, and the maps of the web are in EPSG:3857. It cannot go on this one.', { list: x.systems.slice(0, 3).join(', ') }) : noGroundText(s, x.why)
    case 'not-a-map': return t('Nothing that can be read here answers at that address. It can be a map (WMS, WMTS, ArcGIS or squares with {z}, {x} and {y}) or data (WFS, OGC API or GeoJSON).')
    default: return noGroundText(s, x.why)
  }
}
/** Ready to be sent. Never the address: it may have a key. */
export function askText(x: Wrong, { t }: OwnWords): string {
  const host = x.host
  switch (x.why) {
    case 'unclear': case 'not-from-a-web': return t('Hello. I want to see your map service ({{host}}) in a web page, and the browser does not let me. Does it need a key? If not, can you let web pages read it (CORS)?', { host })
    case 'key': return t('Hello. Can you give me a key for your map service ({{host}})?', { host })
    case 'other-crs': return t('Hello. Can your map service ({{host}}) also be given in EPSG:3857, the one of the maps of the web?', { host })
    case 'silent': return t('Hello. Your map service ({{host}}) does not answer. Has its address changed?', { host })
    case 'not-https': return t('Hello. Can your map service be asked with https? The address that I have starts with http.')
    case 'web-page': case 'not-a-map': return t('Hello. Can you send me the address of the service itself (WMS, WMTS or WFS), and not the one of its page?')
    default: return ''
  }
}
export function noThingsText(why: NotBrought, far: string, { t }: OwnWords, s: S): string { return why === 'empty' ? t('There is nothing of that within {{far}}. Try farther.', { far }) : why === 'too-big' ? t('It is too big to be brought from a web page. Download it and take only your area.') : why === 'not-land' || why === 'no-system' || why === 'unknown-system' ? noLandText(s, why as NoLand) : noOfferText(s, why) }
export function noFileText(why: NoLook | 'beside' | 'scan' | 'model' | 'other', { t }: OwnWords, s: S): string {
  switch (why) {
    case 'numbers': return t('This TIFF has heights or measures, not a photo.')
    case 'packed': return t('This TIFF is packed in a way that cannot be read here. Save it again with LZW, Deflate or JPEG.')
    case 'too-big': return t('This photo is too big to be opened whole. Save it again with its smaller copies inside (overviews), or by parts.')
    case 'beside': return t('This file only says where a drawing goes. Drop it together with its drawing.')
    case 'scan': return t('This is a scan. It is laid on a floor, in Photos.')
    case 'model': return t('This is a model. It goes in the project, as a version.')
    case 'other': return t('This kind of file cannot go on the map. A drawing can be PNG, JPG, TIFF, SVG, PDF or DXF; data, GeoJSON, GeoPackage, Shapefile in a zip, KML or GPX.')
    default: return noPaperText(s, why)
  }
}
export const systemText = (code: string, w: OwnWords): string => (code === 'EPSG:4326' ? w.t('degrees') : systemName(code))
