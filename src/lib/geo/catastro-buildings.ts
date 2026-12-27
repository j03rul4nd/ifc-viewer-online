// ─── Catastro INSPIRE Buildings (BU) WFS client ──────────────────────────────
// PURE and worker-safe: no fetch, no DOM, no DOMParser (workers have none).
// Builds GetFeature URLs over ≤300 m tiles and reads the GML 3.2 answer with
// a small tag reader. See T-352 (source 5) and T-353 §4 F2.
//
// Facts this relies on (measured in T-352):
//  - ACAO `*`; content-type `application/x-unknown` → read the body as text.
//  - A 300×300 m bbox answers (~600 KB); 3×3 km is "out of limits".
//  - `numberOfFloorsAboveGround = 0` is common and means UNKNOWN, never 0 m.
//  - Navarra and País Vasco keep their own cadastres: no coverage there.
//  - With srsName EPSG::4326 (WFS 2.0) axis order is lat,lon for bbox and posList.

import type { LatLonPoint } from './osm-features'
import type { ProvenanceSource } from './provenance'

export const CATASTRO_WFS_BU = 'https://ovc.catastro.meh.es/INSPIRE/wfsBU.aspx'
export const CATASTRO_WFS_CP = 'https://ovc.catastro.meh.es/INSPIRE/wfsCP.aspx'
export const CATASTRO_ATTRIBUTION = '© Dirección General del Catastro'
/** Largest tile side the service answers comfortably, metres. */
export const CATASTRO_TILE_M = 300
/** At most this many tiles around a site (≈0.8 km²), T-353 §4. */
export const CATASTRO_MAX_TILES = 9

export type Bbox = [west: number, south: number, east: number, north: number]

export interface CatastroBuilding {
  /** Cadastral reference-based local id, e.g. `9872023VH5797S`. */
  id: string
  ring: LatLonPoint[]
  /** Max floors above ground over its parts; undefined when unknown (0). */
  floorsAboveGround?: number
  floorsBelowGround?: number
  /** INSPIRE currentUse code, e.g. `1_residential`, `4_2_retail`. */
  currentUse?: string
  /** Construction date `YYYY-MM-DD` from `beginning`. */
  dateOfConstruction?: string
  numberOfBuildingUnits?: number
  /** Its volumes, when it has more than one: a house of two floors with a garage of one. */
  parts?: CatastroPart[]
}

export interface CatastroPart {
  id: string
  /** Building id this part belongs to (id prefix before `_part`). */
  buildingId: string
  ring: LatLonPoint[]
  floorsAboveGround?: number
  floorsBelowGround?: number
}

// ── Coverage ──────────────────────────────────────────────────────────────────

/** Territory the Dirección General del Catastro covers (coarse boxes). */
const COVERAGE: Bbox[] = [
  [-9.4, 35.9, 3.4, 43.8],    // Peninsula + Ceuta/Melilla approach
  [1.1, 38.6, 4.4, 40.1],     // Balearics
  [-18.2, 27.6, -13.4, 29.5], // Canaries
]
/** Own cadastres (foral): Navarra and País Vasco — coarse exclusion boxes. */
const EXCLUDED: Bbox[] = [
  [-3.45, 42.9, -2.2, 43.45],  // País Vasco
  [-2.5, 41.9, -0.7, 43.32],   // Navarra
]
// Portugal shares the Peninsula box; exclude its mainland coarsely.
const PORTUGAL: Bbox[] = [
  [-9.6, 36.9, -7.5, 42.15],
  [-7.5, 37.0, -6.9, 39.6],
]

const inBox = (lon: number, lat: number, b: Bbox) => lon >= b[0] && lon <= b[2] && lat >= b[1] && lat <= b[3]

/** True when the bbox centre lies where Catastro has data. */
export function catastroCovers(bbox: Bbox): boolean {
  const lon = (bbox[0] + bbox[2]) / 2
  const lat = (bbox[1] + bbox[3]) / 2
  if (!COVERAGE.some((b) => inBox(lon, lat, b))) return false
  if (EXCLUDED.some((b) => inBox(lon, lat, b))) return false
  if (PORTUGAL.some((b) => inBox(lon, lat, b))) return false
  return true
}

// ── Tiling and URLs ───────────────────────────────────────────────────────────

const M_PER_DEG_LAT = 111_132

/** Split a bbox into a grid of tiles no larger than `tileM` per side. */
export function catastroTiles(bbox: Bbox, tileM = CATASTRO_TILE_M, maxTiles = CATASTRO_MAX_TILES): Bbox[] {
  const [w, s, e, n] = bbox
  if (!(e > w && n > s)) return []
  const midLat = (s + n) / 2
  const kx = 111_320 * Math.cos((midLat * Math.PI) / 180)
  const nx = Math.max(1, Math.ceil(((e - w) * kx) / tileM))
  const ny = Math.max(1, Math.ceil(((n - s) * M_PER_DEG_LAT) / tileM))
  const dx = (e - w) / nx
  const dy = (n - s) / ny
  const tiles: Bbox[] = []
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      tiles.push([w + i * dx, s + j * dy, w + (i + 1) * dx, s + (j + 1) * dy])
    }
  }
  // Nearest the centre first, and only so many: the site is there, and a slow service may not reach the rest.
  const cx = (w + e) / 2
  const cy = (s + n) / 2
  return tiles
    .map((t) => ({ t, d: ((t[0] + t[2]) / 2 - cx) ** 2 * kx * kx + ((t[1] + t[3]) / 2 - cy) ** 2 * M_PER_DEG_LAT ** 2 }))
    .sort((a, b) => a.d - b.d)
    .slice(0, maxTiles)
    .map((x) => x.t)
}

/** GetFeature URL for one tile. EPSG::4326 ⇒ bbox in lat,lon order. */
export type CatastroType = 'BU:Building' | 'BU:BuildingPart' | 'BU:OtherConstruction' | 'CP:CadastralParcel'
export function catastroGetFeatureUrl(tile: Bbox, typeName: CatastroType): string {
  const f = (v: number) => v.toFixed(6)
  const bbox = `${f(tile[1])},${f(tile[0])},${f(tile[3])},${f(tile[2])}`
  return `${typeName.startsWith('CP') ? CATASTRO_WFS_CP : CATASTRO_WFS_BU}?service=wfs&version=2.0.0&request=GetFeature`
    + `&typeNames=${typeName}&srsName=EPSG::4326&bbox=${bbox}`
}

export function catastroSource(retrievedAt: string): ProvenanceSource {
  return {
    id: 'catastro', label: 'Catastro (INSPIRE Buildings)',
    licence: 'Catastro open licence (commercial use allowed)',
    attribution: CATASTRO_ATTRIBUTION, retrievedAt, method: 'wfs-getfeature',
    limitations: ['no Navarra / País Vasco', 'floors = 0 treated as unknown'],
  }
}

/** Height of a Catastro building from its floors (attribute-derived). */
export const CATASTRO_STOREY_M = 3
export function catastroHeightM(floors: number | undefined, storeyM = CATASTRO_STOREY_M): number | undefined {
  return floors && floors > 0 && floors <= CATASTRO_MAX_FLOORS ? floors * storeyM : undefined
}

// ── GML reader ────────────────────────────────────────────────────────────────

/** Bodies of every `<prefix:local …>…</prefix:local>` (any prefix). */
function elements(xml: string, local: string): string[] {
  const out: string[] = []
  const re = new RegExp(`<([A-Za-z0-9_-]+:)?${local}(\\s[^>]*)?>([\\s\\S]*?)</\\1?${local}>`, 'g')
  let m: RegExpExecArray | null
  while ((m = re.exec(xml)) !== null) out.push(m[0])
  return out
}

function text(xml: string, local: string): string | undefined {
  const re = new RegExp(`<([A-Za-z0-9_-]+:)?${local}(\\s[^>]*)?>([^<]*)</\\1?${local}>`)
  const m = re.exec(xml)
  const v = m?.[3].trim()
  return v ? v : undefined
}

function attrOf(xml: string, name: string): string | undefined {
  const m = new RegExp(`\\s${name}="([^"]*)"`).exec(xml)
  return m?.[1]
}

/** The first posList of the first exterior ring, as lat,lon pairs. */
function exteriorRing(xml: string): LatLonPoint[] | null {
  const ext = elements(xml, 'exterior')[0] ?? xml
  const pos = text(ext, 'posList')
  if (!pos) return null
  const nums = pos.split(/\s+/).map(Number)
  if (nums.length < 6 || nums.some((v) => !Number.isFinite(v))) return null
  const ring: LatLonPoint[] = []
  for (let i = 0; i + 1 < nums.length; i += 2) ring.push({ lat: nums[i], lon: nums[i + 1] })
  const a = ring[0]
  const b = ring[ring.length - 1]
  if (ring.length > 3 && a.lat === b.lat && a.lon === b.lon) ring.pop()
  return ring.length >= 3 ? ring : null
}

/**
 * Most floors a Catastro part is believed to have. Real tiles carry codes such
 * as 101-106 on port sheds (Barcelona's Moll de Barcelona, 2204301DF3820C):
 * read as floors they make a 318 m slab. Anything above this is unknown, so
 * the height falls back to the prior instead of being invented.
 */
export const CATASTRO_MAX_FLOORS = 60
function floors(v: string | undefined): number | undefined {
  if (v === undefined) return undefined
  const n = Number(v)
  return Number.isFinite(n) && n > 0 && n <= CATASTRO_MAX_FLOORS ? Math.round(n) : undefined
}

function localId(feature: string): string | undefined {
  return text(feature, 'localId') ?? attrOf(feature, 'gml:id')?.replace(/^ES\.SDGC\.BU\./, '')
}

function useCode(v: string | undefined): string | undefined {
  // Values may come as a code or as a codelist URL ending in the code.
  return v?.split('/').pop()
}

export function parseCatastroBuildings(gml: string): CatastroBuilding[] {
  const out: CatastroBuilding[] = []
  for (const f of elements(gml, 'Building')) {
    const id = localId(f)
    const ring = exteriorRing(f)
    if (!id || !ring) continue
    const begin = text(f, 'beginning')
    const units = Number(text(f, 'numberOfBuildingUnits'))
    out.push({
      id, ring,
      currentUse: useCode(text(f, 'currentUse') ?? attrOf(elements(f, 'currentUse')[0] ?? '', 'xlink:href')),
      dateOfConstruction: begin && /^\d{4}-\d{2}-\d{2}/.test(begin) ? begin.slice(0, 10) : undefined,
      numberOfBuildingUnits: Number.isFinite(units) && units > 0 ? units : undefined,
      floorsAboveGround: floors(text(f, 'numberOfFloorsAboveGround')),
      floorsBelowGround: floors(text(f, 'numberOfFloorsBelowGround')),
    })
  }
  return out
}

export function parseCatastroParts(gml: string): CatastroPart[] {
  const out: CatastroPart[] = []
  for (const f of elements(gml, 'BuildingPart')) {
    const id = localId(f)
    const ring = exteriorRing(f)
    if (!id || !ring) continue
    out.push({
      id, buildingId: id.replace(/_part\d+$/i, ''), ring,
      floorsAboveGround: floors(text(f, 'numberOfFloorsAboveGround')),
      floorsBelowGround: floors(text(f, 'numberOfFloorsBelowGround')),
    })
  }
  return out
}

/** The outline of a plot, as the cadastre has it. */
export interface CatastroParcel { id: string; ring: LatLonPoint[]; areaM2?: number }
/** An open-air pool, as the cadastre has it. */
export interface CatastroPool { id: string; ring: LatLonPoint[] }

export function parseCatastroParcels(gml: string): CatastroParcel[] {
  return elements(gml, 'CadastralParcel').flatMap((f) => {
    const id = text(f, 'localId'), ring = exteriorRing(f), area = Number(text(f, 'areaValue'))
    return id && ring ? [{ id, ring, areaM2: area > 0 ? area : undefined }] : []
  })
}

export function parseCatastroPools(gml: string): CatastroPool[] {
  return elements(gml, 'OtherConstruction').flatMap((f) => {
    const id = localId(f), ring = exteriorRing(f)
    const kind = useCode(text(f, 'constructionNature') ?? attrOf(elements(f, 'constructionNature')[0] ?? '', 'xlink:href'))
    return id && ring && kind === 'openAirPool' ? [{ id, ring }] : []
  })
}

/** Give each building the max floors over its parts (0/unknown parts ignored). */
export function attachParts(buildings: CatastroBuilding[], parts: ReadonlyArray<CatastroPart>): CatastroBuilding[] {
  const above = new Map<string, number>()
  const below = new Map<string, number>()
  for (const p of parts) {
    if (p.floorsAboveGround) above.set(p.buildingId, Math.max(above.get(p.buildingId) ?? 0, p.floorsAboveGround))
    if (p.floorsBelowGround) below.set(p.buildingId, Math.max(below.get(p.buildingId) ?? 0, p.floorsBelowGround))
  }
  const volumes = new Map<string, CatastroPart[]>()
  for (const p of parts) { const l = volumes.get(p.buildingId); if (l) l.push(p); else volumes.set(p.buildingId, [p]) }
  return buildings.map((b) => ({
    ...b,
    parts: (volumes.get(b.id)?.length ?? 0) > 1 ? volumes.get(b.id) : undefined,
    floorsAboveGround: above.get(b.id) ?? b.floorsAboveGround,
    floorsBelowGround: below.get(b.id) ?? b.floorsBelowGround,
  }))
}

/** Merge tiles: a building on a tile edge comes back from both tiles. */
export function dedupeById<T extends { id: string }>(lists: ReadonlyArray<ReadonlyArray<T>>): T[] {
  const seen = new Map<string, T>()
  for (const l of lists) for (const x of l) if (!seen.has(x.id)) seen.set(x.id, x)
  return [...seen.values()]
}
