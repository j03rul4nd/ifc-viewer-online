// ─── elevation/providers ──────────────────────────────────────────────────────
// Where a height grid comes from, behind one interface (ADR D-343):
//   RgbTileProvider   Terrarium / ICGC / GSI terrain-RGB tiles (today's 3D path)
//   IgnWcsProvider    IGN MDT 5 / 25 m through WCS GetCoverage (Spain, CORS open)
//   UserRasterProvider  a GeoTIFF / COG / ESRI ASCII the user dropped
//   CogUrlProvider    any COG over HTTP Range
//   CopernicusProvider  GLO-30 through a proxy — PAID, DARK: registered only
//                     when the paid flag is on AND VITE_GEO_PAID_PROXY is set.
//
// Every grid is a regular lat/lon grid with full provenance. Pure, worker-safe:
// all I/O comes in through `ElevIO`.

import proj4 from 'proj4'
import { parseAsc, sampleDem, type DemRaster } from '../../../features/flood/raster/dem-import'
import { TERRARIUM_SOURCE, ICGC_MET5_SOURCE, GSI_DEM10B_SOURCE, MAPTERHORN_SOURCE, MAPTERHORN_NL_SOURCE, demTileUrl, pickTilePixels, type DemSource } from '../dem-sources'
import { latLonToTileFloat } from '../geo-math'
import { resolveCrs } from '../crs'
import { openTiff, readWindow, bufferSource, blobSource, httpSource, type CrsBbox } from './tiff-reader'
import type {
  Bbox4326, ElevationMeta, ElevationProvider, ElevIO, GridRequest, HeightGrid, Provenance,
} from './types'

export const MAX_GRID_CELLS = 4096 * 4096
const M_PER_DEG = 111_320

// ── Shared helpers ──────────────────────────────────────────────────────────

/** Grid dimensions for a bbox at a wanted cell size (capped at 4096 per side). */
export function gridSize(b: Bbox4326, targetCellM: number): { nx: number; ny: number; cellM: number } {
  const midLat = (b[1] + b[3]) / 2
  const wM = (b[2] - b[0]) * M_PER_DEG * Math.cos((midLat * Math.PI) / 180)
  const hM = (b[3] - b[1]) * M_PER_DEG
  const cell = Math.max(targetCellM, wM / 4096, hM / 4096, 1e-6)
  const nx = Math.max(1, Math.min(4096, Math.ceil(wM / cell)))
  const ny = Math.max(1, Math.min(4096, Math.ceil(hM / cell)))
  return { nx, ny, cellM: wM / nx }
}

/** (lon, lat) → raster CRS coordinates. Geographic CRSs pass through. */
export function projectorFor(epsg: number | null): (lon: number, lat: number) => [number, number] {
  if (epsg === null || epsg === 4326 || epsg === 4258 || epsg === 4979) return (lon, lat) => [lon, lat]
  // REGCAN95 / UTM 28N (Canaries) is ETRS89-compatible: same maths as 25828.
  const r = resolveCrs(`EPSG:${epsg === 4083 ? 25828 : epsg}`)
  if (!r.ok) throw new Error(`elevation: CRS EPSG:${epsg} is not known`)
  const fwd = proj4('EPSG:4326', r.value.def)
  return (lon, lat) => fwd.forward([lon, lat]) as [number, number]
}

/** The bbox in a projected CRS that contains the lat/lon bbox (corners and edge midpoints). */
export function bboxToCrs(b: Bbox4326, project: (lon: number, lat: number) => [number, number]): CrsBbox {
  const out = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }
  for (const fx of [0, 0.5, 1]) {
    for (const fy of [0, 0.5, 1]) {
      const [x, y] = project(b[0] + fx * (b[2] - b[0]), b[1] + fy * (b[3] - b[1]))
      out.minX = Math.min(out.minX, x); out.maxX = Math.max(out.maxX, x)
      out.minY = Math.min(out.minY, y); out.maxY = Math.max(out.maxY, y)
    }
  }
  return out
}

/** Bilinear resample of a raster onto the regular lat/lon grid. */
export function resampleToGrid(
  r: DemRaster, b: Bbox4326, nx: number, ny: number, project: (lon: number, lat: number) => [number, number],
): Float32Array {
  const out = new Float32Array(nx * ny)
  for (let j = 0; j < ny; j++) {
    const lat = b[3] - ((j + 0.5) * (b[3] - b[1])) / ny
    for (let i = 0; i < nx; i++) {
      const lon = b[0] + ((i + 0.5) * (b[2] - b[0])) / nx
      const [x, y] = project(lon, lat)
      out[j * nx + i] = sampleDem(r, x, y)
    }
  }
  return out
}

function provenanceOf(meta: ElevationMeta, io: ElevIO, method: string, resolutionM: number, extra: Partial<Provenance> = {}): Provenance {
  return {
    sourceId: meta.id,
    sourceLabel: meta.label,
    licence: meta.licence,
    attribution: meta.attribution,
    retrievedAt: (io.now?.() ?? new Date()).toISOString(),
    sourceDate: meta.date,
    resolutionM,
    crs: meta.crs,
    verticalDatum: meta.verticalDatum,
    surface: meta.surface,
    method,
    limitations: [],
    label: meta.kind,
    ...extra,
  }
}

const inBoxes = (meta: ElevationMeta, lat: number, lon: number): boolean =>
  meta.coverage === 'global' || meta.coverage.some((b) => lon >= b[0] && lon <= b[2] && lat >= b[1] && lat <= b[3])

function nanShare(a: Float32Array): number {
  let n = 0
  for (let k = 0; k < a.length; k++) if (Number.isNaN(a[k])) n++
  return a.length ? n / a.length : 1
}

// ── RGB tiles ───────────────────────────────────────────────────────────────

export const RGB_TILE_DIM = 256

/**
 * Decodes one RGBA terrain tile into `out` at (ox, oy) with row stride
 * `stride` — the exact loop of the geo-terrain worker's blitHeights.
 */
export function decodeRgbTile(
  rgba: ArrayLike<number>, dem: DemSource, out: Float32Array, stride: number, ox: number, oy: number, dim = RGB_TILE_DIM,
): void {
  for (let y = 0; y < dim; y++) {
    const src = y * dim * 4
    const dst = (oy + y) * stride + ox
    for (let x = 0; x < dim; x++) {
      const o = src + x * 4
      out[dst + x] = dem.decode(rgba[o], rgba[o + 1], rgba[o + 2], rgba[o + 3])
    }
  }
}

/**
 * A decoded RGB tile brought to RGB_TILE_DIM by picking pixels (ICGC serves
 * 512 px): no interpolation, which would blend encoded colours into wrong heights.
 */
function tilePixels(img: { data: Uint8ClampedArray; width: number }): Uint8ClampedArray {
  return pickTilePixels(img.data, img.width, RGB_TILE_DIM)
}

/**
 * The worker's 3×3-tile unified grid (768²) around tile (cx, cy): same tiles,
 * same order, same decode. For the T-344b wiring, behaviour unchanged.
 */
export async function buildRgbPatch(dem: DemSource, cx: number, cy: number, zoom: number, io: ElevIO): Promise<Float32Array> {
  if (!io.decodeImage) throw new Error('elevation: RGB tiles need io.decodeImage')
  const P = RGB_TILE_DIM * 3
  const unified = new Float32Array(P * P)
  await Promise.all(
    Array.from({ length: 9 }, async (_, k) => {
      const col = k % 3
      const row = Math.floor(k / 3)
      const img = await io.decodeImage!(demTileUrl(dem, zoom, cx - 1 + col, cy - 1 + row))
      decodeRgbTile(tilePixels(img), dem, unified, P, col * RGB_TILE_DIM, row * RGB_TILE_DIM)
    }),
  )
  return unified
}

const RGB_META: Record<string, Omit<ElevationMeta, 'id' | 'label' | 'attribution' | 'coverage'>> = {
  terrarium: { resolutionM: 30, licence: 'Mixed open data (SRTM, USGS, ETOPO1 …), see Mapzen terrarium', verticalDatum: 'EGM96', crs: 3857, date: 'mosaic, mixed dates', surface: 'mixed', tier: 'free', kind: 'dem-derived' },
  'icgc-met5': { resolutionM: 5, licence: 'CC BY 4.0', verticalDatum: 'unknown', crs: 3857, date: 'ICGC MET 5 m', surface: 'DTM', tier: 'free', kind: 'official' },
  'gsi-dem10b': { resolutionM: 10, licence: 'GSI terms of use (attribution)', verticalDatum: 'unknown', crs: 3857, date: 'DEM10B', surface: 'DTM', tier: 'free', kind: 'official' },
  mapterhorn: { resolutionM: 5, licence: 'CC BY 4.0 (scne.es), Licence Ouverte 2.0 (IGN France)', verticalDatum: 'unknown', crs: 3857, date: 'Mapterhorn, MDT05 and RGE ALTI', surface: 'DTM', tier: 'free', kind: 'official' },
  'mapterhorn-nl': { resolutionM: 5, licence: 'CC0 (AHN)', verticalDatum: 'NAP', crs: 3857, date: 'Mapterhorn, AHN', surface: 'DTM', tier: 'free', kind: 'official' },
}

export class RgbTileProvider implements ElevationProvider {
  readonly meta: ElevationMeta
  constructor(readonly source: DemSource) {
    const coverage: ElevationMeta['coverage'] = source.boxes ?? (source.bbox ? [source.bbox] : 'global')
    this.meta = { id: source.id, label: source.id, attribution: source.attribution, coverage, ...RGB_META[source.id] ?? RGB_META.terrarium }
  }
  covers(lat: number, lon: number): boolean { return inBoxes(this.meta, lat, lon) }

  async fetchGrid(req: GridRequest, io: ElevIO): Promise<HeightGrid> {
    if (!io.decodeImage) throw new Error('elevation: RGB tiles need io.decodeImage')
    const b = req.bbox4326
    const midLat = (b[1] + b[3]) / 2
    // Deepest zoom not finer than wanted, and at most 36 tiles.
    let z = this.source.maxZoom
    const res = (zz: number): number => (40_075_016.686 * Math.cos((midLat * Math.PI) / 180)) / (RGB_TILE_DIM * 2 ** zz)
    while (z > 0 && res(z - 1) <= req.targetCellM) z--
    let t0 = latLonToTileFloat(b[3], b[0], z)
    let t1 = latLonToTileFloat(b[1], b[2], z)
    while (z > 0 && (Math.floor(t1.fx) - Math.floor(t0.fx) + 1) * (Math.floor(t1.fy) - Math.floor(t0.fy) + 1) > 36) {
      z--
      t0 = latLonToTileFloat(b[3], b[0], z)
      t1 = latLonToTileFloat(b[1], b[2], z)
    }
    const tx0 = Math.floor(t0.fx), ty0 = Math.floor(t0.fy)
    const tw = Math.floor(t1.fx) - tx0 + 1, th = Math.floor(t1.fy) - ty0 + 1
    const W = tw * RGB_TILE_DIM
    const mosaic = new Float32Array(W * th * RGB_TILE_DIM)
    await Promise.all(
      Array.from({ length: tw * th }, async (_, k) => {
        const col = k % tw, row = Math.floor(k / tw)
        const img = await io.decodeImage!(demTileUrl(this.source, z, tx0 + col, ty0 + row), req.signal)
        decodeRgbTile(tilePixels(img), this.source, mosaic, W, col * RGB_TILE_DIM, row * RGB_TILE_DIM)
      }),
    )
    // Mosaic in global pixel space; y negated so row 0 is the top (north).
    const raster: DemRaster = { width: W, height: th * RGB_TILE_DIM, data: mosaic, x0: tx0 * RGB_TILE_DIM, y0: -ty0 * RGB_TILE_DIM, px: 1, py: 1, epsg: null }
    const project = (lon: number, lat: number): [number, number] => {
      const f = latLonToTileFloat(lat, lon, z)
      return [f.fx * RGB_TILE_DIM, -f.fy * RGB_TILE_DIM]
    }
    const { nx, ny, cellM } = gridSize(b, req.targetCellM)
    return {
      heights: resampleToGrid(raster, b, nx, ny, project), nx, ny, bbox4326: b, cellM, nodata: NaN,
      provenance: provenanceOf(this.meta, io, `XYZ terrain-RGB tiles z${z}, bilinear resample`, res(z), {
        limitations: this.source.bareEarth ? [] : ['Surface model: buildings and trees can raise heights in built areas'],
        requestUrl: this.source.url,
      }),
    }
  }
}

// ── IGN MDT WCS ─────────────────────────────────────────────────────────────

export const IGN_WCS_BASE = 'https://servicios.idee.es/wcs-inspire/mdt'
const IGN_CANARIAS: Bbox4326 = [-18.2, 27.6, -13.3, 29.5]

/** The coverage + URL for a bbox: `_5` up to 2 km a side, `_25` above; UTM 30 (or REGCAN95 UTM 28 in the Canaries). */
export function ignWcsRequest(b: Bbox4326): { url: string; epsg: number; resolutionM: number; bbox: CrsBbox } {
  const midLat = (b[1] + b[3]) / 2, midLon = (b[0] + b[2]) / 2
  const canarias = midLon >= IGN_CANARIAS[0] && midLon <= IGN_CANARIAS[2] && midLat >= IGN_CANARIAS[1] && midLat <= IGN_CANARIAS[3]
  const epsg = canarias ? 4083 : 25830
  const side = Math.max((b[2] - b[0]) * M_PER_DEG * Math.cos((midLat * Math.PI) / 180), (b[3] - b[1]) * M_PER_DEG)
  const resolutionM = side <= 2000 ? 5 : 25
  const p = bboxToCrs(b, projectorFor(epsg))
  const bbox = { minX: Math.floor(p.minX), minY: Math.floor(p.minY), maxX: Math.ceil(p.maxX), maxY: Math.ceil(p.maxY) }
  const url = `${IGN_WCS_BASE}?SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage&COVERAGEID=Elevacion${epsg}_${resolutionM}`
    + `&SUBSET=x(${bbox.minX},${bbox.maxX})&SUBSET=y(${bbox.minY},${bbox.maxY})&FORMAT=image/tiff`
  return { url, epsg, resolutionM, bbox }
}

export class IgnWcsProvider implements ElevationProvider {
  readonly meta: ElevationMeta = {
    id: 'ign-mdt',
    label: 'IGN MDT (Spain)',
    resolutionM: 5,
    coverage: [[-9.4, 35.9, 4.4, 43.85], IGN_CANARIAS],
    licence: 'CC BY 4.0',
    attribution: 'MDT © Instituto Geográfico Nacional (IGN), scne.es',
    verticalDatum: 'REDNAP',
    crs: 25830,
    date: 'MDT05 / MDT25 (PNOA LiDAR)',
    surface: 'DTM',
    tier: 'free',
    kind: 'official',
  }
  covers(lat: number, lon: number): boolean { return inBoxes(this.meta, lat, lon) }

  async fetchGrid(req: GridRequest, io: ElevIO): Promise<HeightGrid> {
    const q = ignWcsRequest(req.bbox4326)
    const res = await io.fetch(q.url, { signal: req.signal })
    if (!res.ok) throw new Error(`elevation: IGN WCS HTTP ${res.status}`)
    const buf = await res.arrayBuffer()
    const tiff = await openTiff(bufferSource(buf), req.signal)
    const raster = await readWindow(tiff, q.bbox, q.resolutionM, req.signal)
    // Outside Spain it answers 200 and a sheet of exact zeros, with no no-data tag: Carcassonne
    // and Porto stood flat at sea level in a hole in their own relief.
    if (raster.data.every((v) => v === 0 || Number.isNaN(v))) throw new Error('elevation: IGN MDT has no data for this area (outside Spain?)')
    const { nx, ny, cellM } = gridSize(req.bbox4326, Math.max(req.targetCellM, q.resolutionM))
    const heights = resampleToGrid(raster, req.bbox4326, nx, ny, projectorFor(raster.epsg ?? q.epsg))
    // Partial coverage (coast, border) is merged by the caller; only an empty answer is an error.
    if (nanShare(heights) >= 0.999) throw new Error('elevation: IGN MDT has no data for this area (outside Spain?)')
    return {
      heights, nx, ny, bbox4326: req.bbox4326, cellM, nodata: NaN,
      provenance: provenanceOf(this.meta, io, 'WCS 2.0.1 GetCoverage, bilinear resample', q.resolutionM, {
        crs: q.epsg,
        requestUrl: q.url,
        limitations: ['Orthometric heights (REDNAP); Canaries and Balearics use their local datums'],
      }),
    }
  }
}

// ── Rasters: user file and COG by URL ───────────────────────────────────────

export interface RasterMetaOverrides extends Partial<ElevationMeta> { id?: string }

async function gridFromTiff(
  src: import('./tiff-reader').ByteSource, meta: ElevationMeta, req: GridRequest, io: ElevIO, method: string, requestUrl?: string,
): Promise<HeightGrid> {
  const tiff = await openTiff(src, req.signal)
  const epsg = tiff.epsg ?? meta.crs
  const project = projectorFor(epsg)
  const raster = await readWindow(tiff, bboxToCrs(req.bbox4326, project), req.targetCellM, req.signal)
  const { nx, ny, cellM } = gridSize(req.bbox4326, req.targetCellM)
  return {
    heights: resampleToGrid(raster, req.bbox4326, nx, ny, project), nx, ny, bbox4326: req.bbox4326, cellM, nodata: NaN,
    provenance: provenanceOf(meta, io, method, raster.px, { crs: epsg, requestUrl, limitations: tiff.epsg === null ? ['The file states no CRS; assumed EPSG:' + epsg] : [] }),
  }
}

const RASTER_META: ElevationMeta = {
  id: 'user-raster', label: 'Your DEM', resolutionM: 0, coverage: 'global', licence: 'as supplied', attribution: 'User-supplied DEM',
  verticalDatum: 'unknown', crs: 4326, date: 'unknown', surface: 'mixed', tier: 'free', kind: 'dem-derived',
}

export class UserRasterProvider implements ElevationProvider {
  readonly meta: ElevationMeta
  constructor(readonly file: Blob, overrides: RasterMetaOverrides = {}) {
    this.meta = { ...RASTER_META, ...overrides }
  }
  covers(lat: number, lon: number): boolean { return inBoxes(this.meta, lat, lon) }

  async fetchGrid(req: GridRequest, io: ElevIO): Promise<HeightGrid> {
    const head = new Uint8Array(await this.file.slice(0, 4).arrayBuffer())
    const isTiff = (head[0] === 0x49 && head[1] === 0x49) || (head[0] === 0x4d && head[1] === 0x4d)
    if (isTiff) return gridFromTiff(blobSource(this.file), this.meta, req, io, 'GeoTIFF window read, bilinear resample')
    const raster = parseAsc(await this.file.text())
    const project = projectorFor(this.meta.crs)
    const { nx, ny, cellM } = gridSize(req.bbox4326, req.targetCellM)
    return {
      heights: resampleToGrid(raster, req.bbox4326, nx, ny, project), nx, ny, bbox4326: req.bbox4326, cellM, nodata: NaN,
      provenance: provenanceOf(this.meta, io, 'ESRI ASCII grid, bilinear resample', raster.px, {
        limitations: ['ESRI ASCII grids state no CRS; EPSG:' + this.meta.crs + ' as chosen'],
      }),
    }
  }
}

export class CogUrlProvider implements ElevationProvider {
  readonly meta: ElevationMeta
  constructor(readonly url: string, overrides: RasterMetaOverrides = {}) {
    this.meta = { ...RASTER_META, id: 'cog-url', label: 'Cloud-optimised GeoTIFF', attribution: url, ...overrides }
  }
  covers(lat: number, lon: number): boolean { return inBoxes(this.meta, lat, lon) }
  urlFor(_req: GridRequest): string { return this.url }
  fetchGrid(req: GridRequest, io: ElevIO): Promise<HeightGrid> {
    const url = this.urlFor(req)
    return gridFromTiff(httpSource(url, io.fetch), this.meta, req, io, 'COG HTTP Range window read, bilinear resample', url)
  }
}

// ── PAID, DARK: Copernicus GLO-30 through a proxy ───────────────────────────

/** GLO-30 tile name for the 1° cell containing (lat, lon). */
export function copernicusTileName(lat: number, lon: number): string {
  const la = Math.floor(lat), lo = Math.floor(lon)
  const ns = `${la >= 0 ? 'N' : 'S'}${String(Math.abs(la)).padStart(2, '0')}`
  const ew = `${lo >= 0 ? 'E' : 'W'}${String(Math.abs(lo)).padStart(3, '0')}`
  return `Copernicus_DSM_COG_10_${ns}_00_${ew}_00_DEM`
}

export class CopernicusProvider extends CogUrlProvider {
  constructor(readonly proxyUrl: string) {
    super(proxyUrl, {
      id: 'copernicus-glo30', label: 'Copernicus DEM GLO-30', resolutionM: 30, coverage: 'global',
      licence: 'Copernicus DEM licence (free, attribution)', attribution: '© DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA',
      verticalDatum: 'EGM2008', crs: 4326, date: '2011-2015 (TanDEM-X)', surface: 'DSM', tier: 'paid', kind: 'dem-derived',
    })
  }
  override urlFor(req: GridRequest): string {
    const b = req.bbox4326
    const name = copernicusTileName((b[1] + b[3]) / 2, (b[0] + b[2]) / 2)
    return `${this.proxyUrl.replace(/\/$/, '')}/${name}/${name}.tif`
  }
}

// ── Registry ────────────────────────────────────────────────────────────────

export interface RegistryOptions {
  /** The paid feature flag. Off by default: the free build never sees paid providers. */
  paidEnabled?: boolean
  /** Defaults to import.meta.env.VITE_GEO_PAID_PROXY. */
  paidProxyUrl?: string | null
  /** A user DEM, when one was dropped. */
  user?: ElevationProvider | null
}

function envProxy(): string | null {
  try {
    const v = (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_GEO_PAID_PROXY
    return v && v.trim() ? v.trim() : null
  } catch {
    return null
  }
}

export function buildRegistry(opts: RegistryOptions = {}): ElevationProvider[] {
  const list: ElevationProvider[] = []
  if (opts.user) list.push(opts.user)
  list.push(
    new IgnWcsProvider(),
    new RgbTileProvider(ICGC_MET5_SOURCE),
    new RgbTileProvider(GSI_DEM10B_SOURCE),
    new RgbTileProvider(MAPTERHORN_SOURCE),
    new RgbTileProvider(MAPTERHORN_NL_SOURCE),
    new RgbTileProvider(TERRARIUM_SOURCE),
  )
  const proxy = opts.paidProxyUrl === undefined ? envProxy() : opts.paidProxyUrl
  if (opts.paidEnabled === true && proxy) list.push(new CopernicusProvider(proxy))
  return list
}

export function providerById(id: string, opts: RegistryOptions = {}): ElevationProvider | null {
  return buildRegistry(opts).find((p) => p.meta.id === id) ?? null
}

export interface SelectPrefs extends RegistryOptions {
  /** An explicit choice overrides the automatic order. */
  explicitId?: string | null
}

/** Explicit choice > user file > IGN (Spain) > Terrarium. */
export function selectProvider(lat: number, lon: number, prefs: SelectPrefs = {}): ElevationProvider {
  const reg = buildRegistry(prefs)
  if (prefs.explicitId) {
    const p = reg.find((x) => x.meta.id === prefs.explicitId)
    if (p) return p
  }
  if (prefs.user && prefs.user.covers(lat, lon)) return prefs.user
  const ign = reg.find((p) => p.meta.id === 'ign-mdt')!
  if (ign.covers(lat, lon)) return ign
  return reg.find((p) => p.meta.id === TERRARIUM_SOURCE.id)!
}

/** Does a provider's coverage touch the bbox at all? */
export function coverageIntersects(meta: ElevationMeta, b: Bbox4326): boolean {
  return meta.coverage === 'global'
    || meta.coverage.some((c) => c[0] <= b[2] && c[2] >= b[0] && c[1] <= b[3] && c[3] >= b[1])
}

/** Native-resolution rank of the free regional sources, finest first. */
const MOSAIC_ORDER = [ICGC_MET5_SOURCE.id, MAPTERHORN_SOURCE.id, MAPTERHORN_NL_SOURCE.id, 'ign-mdt', GSI_DEM10B_SOURCE.id, 'copernicus-glo30', TERRARIUM_SOURCE.id]

/**
 * The ranked chain of sources for one terrain patch (T-356): each later one
 * only fills the cells the earlier ones left empty. Explicit choice > user
 * file > ICGC MET 5 m > Mapterhorn (Pyrenees, west of the Netherlands) > IGN MDT > GSI DEM10B > Copernicus (paid flag only) >
 * Terrarium, keeping those whose coverage touches the patch. Terrarium (global)
 * is always last, so the chain always ends in full coverage.
 * `selectProvider` keeps answering the single-source question.
 */
export function mosaicChain(lat: number, lon: number, bbox: Bbox4326, prefs: SelectPrefs = {}): ElevationProvider[] {
  const reg = buildRegistry(prefs)
  const out: ElevationProvider[] = []
  const add = (p: ElevationProvider | null | undefined): void => {
    if (p && !out.some((x) => x.meta.id === p.meta.id)) out.push(p)
  }
  if (prefs.explicitId) add(reg.find((x) => x.meta.id === prefs.explicitId && (x.covers(lat, lon) || coverageIntersects(x.meta, bbox))))
  if (prefs.user && coverageIntersects(prefs.user.meta, bbox)) add(prefs.user)
  for (const id of MOSAIC_ORDER) {
    const p = reg.find((x) => x.meta.id === id)
    if (p && coverageIntersects(p.meta, bbox)) add(p)
  }
  return out
}
