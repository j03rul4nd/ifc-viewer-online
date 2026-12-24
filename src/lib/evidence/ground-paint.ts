// ─── Where the picture of a tile of the ground comes from ────────────────────
// A picture somebody serves, or our own drawing of the streets (lib/geo/basemap),
// painted in a worker at the size it is looked at: a house fills the screen, and
// at that size the pictures of a street map are only stains.

import type { MapProvider } from '../geo/geo-types'
import { gatedFetch } from '../geo/net-gate'
import type { MapStyleId } from '../geo/basemap/map-styles'
import { canPaintOffThread, createPaintPool, type PaintPool } from '../geo/basemap/paint-pool'
import { contentFrameFor } from '../geo/basemap/tile-frame'
import { loadTileJson } from '../geo/basemap/tilejson'
import type { GroundTile } from './ground'

/** A name, in parts of its tile: 0 to 1, right and down. `to`: a street, from there to there. */
export interface Name { text: string; rank: number; size: number; u: number; v: number; to?: { u: number; v: number } }
export interface Picture { image: CanvasImageSource; side: number; /** Its first row is the lowest one. */ flip: boolean; names: Name[] }
export type GroundSource = Pick<MapProvider, 'id' | 'urlTemplate' | 'maxZoom' | 'tileDimension' | 'attribution'> & { vector?: MapProvider['vector']; levels?: readonly string[] }

/** The streets are drawn by us, so they have no last size; past this one they are only made bigger. */
const DRAWN_TO = 22
/** The widths of the style stop growing here; from here on they grow as the ground does. */
const STYLE_TO = 20
const SIDE = 512
/** Only of what is drawn here: the relief and the pictures that the 3D map mixes in are not. */
const STREETS = '© OpenStreetMap contributors · OpenFreeMap © OpenMapTiles'

/** What to ask the tiles of a source for. Null: this browser cannot draw it, and its pictures are used. */
export function groundSource(p: MapProvider, dark: boolean): GroundSource {
  if (!p.vector || !canPaintOffThread()) return p.vector ? { ...p, vector: undefined, tileDimension: 256, maxZoom: 19, attribution: '© OpenStreetMap contributors' } : p
  return { ...p, id: dark ? `${p.id}|dark` : p.id, maxZoom: DRAWN_TO, tileDimension: SIDE, attribution: STREETS, vector: { ...p.vector, styleId: dark ? 'dark' : p.vector.styleId } }
}

let pool: PaintPool | null = null, idle: ReturnType<typeof setTimeout> | undefined
/** The workers hold the streets they have read: they are let go a while after the last one. */
function painter(): PaintPool { clearTimeout(idle); idle = setTimeout(() => { pool?.dispose(); pool = null }, 60_000); return (pool ??= createPaintPool()) }

/** The painter paints an empty land when the data does not come. That is not a map: it is asked here first, and it reads it from the memory of the browser. */
const asked = new Map<string, Promise<boolean>>()
function comes(url: string): Promise<boolean> {
  let p = asked.get(url)
  if (!p) { p = gatedFetch(url).then((r) => r.ok, () => false); asked.set(url, p); void p.then((ok) => { if (!ok) asked.delete(url) }) }
  return p
}

async function drawn(s: GroundSource, t: GroundTile, dpr: number, language: string): Promise<Picture | null> {
  const template = (await loadTileJson(s.vector!.tileJsonUrl)).tiles[0], { cz, cx, cy, k, ox, oy } = contentFrameFor(t.z, t.x, t.y)
  if (!(await comes(template.replace('{z}', String(cz)).replace('{x}', String(cx)).replace('{y}', String(cy))))) return null
  const side = Math.round(SIDE * dpr), r = await painter().paint({
    template, styleId: s.vector!.styleId as MapStyleId, width: side, height: side, zoom: Math.min(t.z, STYLE_TO), pixelScale: dpr * 2 ** Math.max(0, t.z - STYLE_TO), language, rasters: [], collect: true, fontBase: `${import.meta.env.BASE_URL}fonts/`,
    frames: [{ z: cz, x: cx, y: cy, left: Math.round(ox * side), top: Math.round(oy * side), right: Math.round((ox + k) * side), bottom: Math.round((oy + k) * side) }],
  })
  return { image: r.bitmap, side, flip: true, names: r.points.map((p) => ({ text: p.text, rank: p.priority, size: p.cssSize, u: p.x / side, v: p.y / side, ...(p.along ? { to: { u: p.along.x / side, v: p.along.y / side } } : {}) })) }
}

const served = (t: GroundTile): Promise<Picture | null> => new Promise((res) => {
  const img = new Image()
  // Asked so that the canvas can still be saved as a picture.
  img.crossOrigin = 'anonymous'; img.decoding = 'async'
  img.onload = () => res({ image: img, side: img.naturalWidth, flip: false, names: [] }); img.onerror = () => res(null); img.src = t.url
})

/** Null: it did not come. */
export const pictureOf = (s: GroundSource, t: GroundTile, dpr: number, language: string): Promise<Picture | null> => (s.vector ? drawn(s, t, dpr, language) : served(t)).catch(() => null)
