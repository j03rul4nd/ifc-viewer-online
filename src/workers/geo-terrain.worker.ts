// ─── Terrain patch Web Worker ─────────────────────────────────────────────────
// Builds the data for the fixed 3×3 terrain patch
// (docs/TERRAIN_3D_IMPROVEMENT_PLAN.md §3): fetches 9 terrarium elevation
// tiles, decodes them into ONE unified 768² height grid (seamless by
// construction — terrarium tiles have no edge overlap, so per-tile meshes
// would crack), bilinearly resamples a vertex grid + central-difference
// normals, and composites the imagery drape at a HIGHER zoom than the DEM
// into a single patch-wide ImageBitmap.
//
// Two message types (heights and drape have separate lifecycles — that split
// is what lets a provider switch refresh the drape without refetching DEM):
//
// IN   { type:'build-terrain', id, lat, lon, zoom, grid,
//        imageryTemplate, imageryZoom }
// OUT  { type:'done', id, zoom, grid, centerTx, centerTy, anchorElevation,
//        heights: Float32Array, normals: Float32Array, imagery: ImageBitmap|null }
//
// IN   { type:'drape-terrain', id, centerTx, centerTy, zoom,
//        imageryTemplate, imageryZoom }
// OUT  { type:'drape-done', id, imagery: ImageBitmap|null }
//
//      { type:'error', id, message }
//      ↳ heights/normals buffers and imagery bitmaps are TRANSFERRED.
// NO three.js here — geometry assembly happens in geo-terrain.ts.

import { latLonToTileFloat, normalizedToLatLon } from '../lib/geo/geo-math'
import { applyShanghaiGround, inShanghaiGround, loadShanghaiGround } from '../lib/geo/shanghai-ground'
import { demSourceById, demTileUrl, pickTilePixels, tileQuarter, type DemSource, type DemSourceId } from '../lib/geo/dem-sources'
import { clampHeightGrid, despeckleHeightGrid } from '../lib/geo/height-grid-clamp'
import { isMontane, reliefPicture } from '../lib/geo/mountain-picture'
import { lowerEnvelope, isFlatGround, capFlatGround } from '../lib/geo/lower-envelope'
import { WEB_MERCATOR_WORLD_M } from '../lib/geo/geo-math'
import {
  COARSE_DEM_TILES, COARSE_DEM_ZOOM, OUTER_DEM_ZOOM, clampSea, coarseMosaicOrigin, heightRange, type CoarseDem,
} from '../lib/geo/coarse-dem'
import {
  TERRAIN_TILE_DIM,
  sampleHeightGridBicubic,
  computeNormals,
  synthesizeDetail,
  skyViewFactor,
  bilinearSample,
  vertexSpacingM,
  imageryTileRange,
} from '../lib/geo/terrain-sampling'
import { getSceneMapStyle, type MapStyleId } from '../lib/geo/basemap/map-styles'
import { paintTile, toPaintTile, type PaintTile } from '../lib/geo/basemap/vector-painter'
import { contentFrameFor } from '../lib/geo/basemap/tile-frame'
import { mosaicChain, providerById, RgbTileProvider, UserRasterProvider } from '../lib/geo/elevation/providers'
import { TERRARIUM_SOURCE } from '../lib/geo/dem-sources'
import { blendWithFill, cleanFill, coverageInDisc, restoreKept } from '../lib/geo/elevation/patch-merge'
import type { Bbox4326, ElevationProvider, ElevIO, HeightGrid, Provenance, ProviderRef, SurfaceKind } from '../lib/geo/elevation/types'
import { gatedFetch, isNetOffline, setNetOffline } from '../lib/geo/net-gate'
import { expandTileTemplate } from '../lib/geo/tile-template'
import { GSI_DEM5A_URL, joinLaser, LASER_PATCH_ZOOM, LASER_ZOOM, laserKey, laserTiles, layLaser, layWide, wideTiles, worthLaying } from '../lib/geo/gsi-laser'
import { buildMosaic, MOSAIC_REF_ID } from '../lib/geo/elevation/mosaic'
import { isMemoryConstrained } from '../lib/loading/device-profile'
import { fetchWithTimeout, timeoutSignal, FETCH_TIMEOUT_MS } from '../lib/geo/fetch-timeout'

const PATCH_TILES = 3
const PATCH_PX = PATCH_TILES * TERRAIN_TILE_DIM // 768
/** Polite concurrency for imagery child fetches (OSM policy friendliness). */
const FETCH_POOL = 8
/** Neutral fill behind missing imagery children. */
const FILL_COLOR = '#3a414d'

// ── Messages ────────────────────────────────────────────────────────────────────

export interface TerrainBuildRequest {
  type: 'build-terrain'
  id: string
  lat: number
  lon: number
  /** Slippy zoom of the DEM tiles (already capped at the source's maxZoom). */
  zoom: number
  /** Which elevation source to read (dem-sources.ts); default the global one. */
  dem?: DemSourceId
  /** Vertex SEGMENTS per patch side (vertices = grid+1 squared). */
  grid: number
  /** Imagery XYZ template to drape, or null for untextured terrain. */
  imageryTemplate: string | null
  /** Pre-clamped imagery zoom (terrain-sampling.imageryZoomFor), or null. */
  imageryZoom: number | null
  /** Paint the drape from vector tiles in this style instead (see VectorDrape). */
  vector?: VectorDrape | null
  /**
   * An elevation provider (lib/geo/elevation) instead of `dem`. Absent = the
   * RGB tile path exactly as before. Params the worker reads: `file` (Blob,
   * for 'user-raster'), `meta` (overrides for it), `paidEnabled`, `paidProxyUrl`.
   */
  provider?: ProviderRef | null
  /** Laser tiles of Japan known not to exist (gsi-laser): not asked for again. */
  noLaser?: string[]
}

export interface TerrainDrapeRequest {
  type: 'drape-terrain'
  id: string
  centerTx: number
  centerTy: number
  zoom: number
  imageryTemplate: string | null
  imageryZoom: number | null
  vector?: VectorDrape | null
}

/**
 * The relief drape in the SAME cartography as the flat basemap. Without it a
 * vector style (Dark, BIM…) switched back to the raster OSM photograph exactly
 * where the terrain patch begins. `template` is the resolved MVT URL (the
 * TileJSON lookup happens on the main thread, where it is cached).
 */
export interface VectorDrape {
  template: string
  styleId: MapStyleId
  language: string
}

/** Offline fidelity profile (T-359a): no DEM / drape tile request leaves the worker. */
export type TerrainWorkerIn = (TerrainBuildRequest | TerrainDrapeRequest) & { offline?: boolean }

export type TerrainWorkerOut =
  | {
      type: 'done'
      id: string
      zoom: number
      grid: number
      centerTx: number
      centerTy: number
      /** Terrain elevation at the requested lat/lon (metres, absolute). */
      anchorElevation: number
      /** (grid+1)² absolute elevations, row 0 = north edge. */
      heights: Float32Array
      /** (grid+1)²×3 normals (X east, Y north, Z up). */
      normals: Float32Array
      /**
       * (grid+1)² SYNTHETIC micro-relief in metres, at slider value 1. Kept
       * separate from `heights` so the measured DEM is never overwritten and
       * the main thread can blend it live.
       */
      detail: Float32Array
      /** (grid+1)² sky-view factor 0-1 (geometry-only → computed once here). */
      sky: Float32Array
      imagery: ImageBitmap | null
      /**
       * The whole city's relief, coarse (coarse-dem), or null when its tiles
       * failed — the flat map then stays flat, as before WP2.
       */
      coarse: CoarseDem | null
      /** The coarse relief as light (mountain-relief `reliefPicture`), only where it is fine enough. */
      mountain?: Uint8Array | null
      /** Where the heights came from. Set only when the request named a `provider`. */
      provenance?: Provenance
      /** Laser tiles that turned out not to exist (gsi-laser). */
      noLaser?: string[]
    }
  | { type: 'drape-done'; id: string; imagery: ImageBitmap | null }
  | { type: 'error'; id: string; message: string }

self.onmessage = (e: MessageEvent<TerrainWorkerIn>): void => {
  const msg = e.data
  setNetOffline(msg?.offline === true)
  if (msg?.type === 'build-terrain') void handleBuild(msg)
  else if (msg?.type === 'drape-terrain') void handleDrape(msg)
}

// ── Build (heights + normals + drape) ───────────────────────────────────────────

async function handleBuild(req: TerrainBuildRequest): Promise<void> {
  try {
    const n = Math.pow(2, req.zoom)
    const { fx, fy } = latLonToTileFloat(req.lat, req.lon, req.zoom)
    // Clamp so the 3×3 block stays inside the tile grid (mercator clamps
    // latitude to ±85° anyway; near poles/date line the patch shifts ≤1 tile).
    const cx = Math.min(Math.max(Math.floor(fx), 1), n - 2)
    const cy = Math.min(Math.max(Math.floor(fy), 1), n - 2)

    // Unified 768² height grid — all 9 tiles decoded into one array.
    const unified = new Float32Array(PATCH_PX * PATCH_PX)
    let provenance: Provenance | undefined
    let bareEarth = demSourceById(req.dem).bareEarth
    // Cells that hold the chosen source's own samples, untouched by any
    // blend: real data the clean-up below must not alter (null = none).
    let keep: Float32Array | null = null
    // Set when the patch is a multi-source mosaic (T-356): already final.
    let mosaicFinal = false
    const laser: LaserSite = { fx, fy, known: new Set(req.noLaser), missing: [] }
    const mosaic = req.provider?.id === MOSAIC_REF_ID && !isNetOffline()
      ? await fillMosaic(unified, req.provider, req.lat, req.lon, cx, cy, req.zoom, laser).catch((err: unknown) => {
        console.warn('[GeoTerrain] mosaic failed, using the default source:', err instanceof Error ? err.message : err)
        return null
      })
      : null
    if (mosaic) {
      provenance = mosaic.provenance
      mosaicFinal = true
    } else if (req.provider && req.provider.id !== MOSAIC_REF_ID) {
      const filled = await fillFromProvider(unified, req.provider, req.lat, req.lon, cx, cy, req.zoom)
      provenance = filled.provenance
      keep = filled.keep
      // With a Terrarium fill around it, the fill still needs the clean-up.
      bareEarth = filled.surface === 'DTM' && !filled.mixedFill
    } else if (!(req.dem === 'gsi-dem10b' && await fillLaser(unified, cx, cy, req.zoom, req.lat, laser))) {
      await Promise.all(
        Array.from({ length: 9 }, (_, k) => {
          const col = k % 3
          const row = Math.floor(k / 3)
          return blitHeights(unified, demSourceById(req.dem), cx - 1 + col, cy - 1 + row, req.zoom, col, row)
        }),
      )
    }

    // A mosaic is final as merged (its own fill was cleaned per layer): the
    // whole-grid clean-up would only alter real samples.
    if (!mosaicFinal) await cleanSurface(unified, req, cx, cy, n, bareEarth)

    // The clean-up above (despeckle, clamp, lower envelope, flat cap) is for
    // the global surface mosaic. A named source's grid was merged from its own
    // samples plus an already-cleaned fill: it goes back exactly as merged —
    // a cliff in a 5 m survey is not a speckle or a building.
    if (keep) restoreKept(unified, keep)

    const verts = req.grid + 1
    const spacingM = vertexSpacingM(req.lat, req.zoom, req.grid)
    // Bicubic, not bilinear: the DEM is coarser than the vertex grid, and a C0
    // kernel rounds every ridge into a hump (see terrain-sampling).
    const heights = sampleHeightGridBicubic(unified, PATCH_PX, PATCH_PX, req.grid)
    const normals = computeNormals(heights, verts, spacingM)
    // Both derive from geometry alone, so they are computed once here and
    // reused for every live look change on the main thread.
    const detail = synthesizeDetail(heights, verts, spacingM)
    const sky = skyViewFactor(heights, verts, spacingM)
    // THE ANCHOR IS THE MESH'S OWN HEIGHT AT THE MODEL, and it has to be
    // exactly that or the ground stops meeting the building.
    //
    // This was a raw point sample, which in a dense city lands on a roof: over
    // Lujiazui it read 38.5 m in a district about 4 m above the sea. The fix at
    // the time was a low percentile of a window — bare ground as the lower
    // envelope of a neighbourhood, the rule `terrain-truth` states.
    //
    // Then the grid itself gained that envelope, and the window became a floor
    // OF a floor. The anchor stopped agreeing with the mesh it anchors: measured
    // here, the terrain came out 5.76 m below the underside of the model, so
    // switching terrain on dropped the ground away and left the building
    // hovering — which is exactly what a user sees as "the tile moves".
    //
    // A point sample is right again, and for a reason rather than by reverting:
    // `lowerEnvelope` has already taken the buildings out of the whole grid, so
    // the value under the model IS bare ground. Anything else re-solves a
    // problem that is already solved, and breaks the one property this number
    // exists to guarantee.
    const anchorElevation = bilinearSample(
      unified, PATCH_PX, PATCH_PX,
      (fx - (cx - 1)) * TERRAIN_TILE_DIM - 0.5,
      (fy - (cy - 1)) * TERRAIN_TILE_DIM - 0.5,
    )

    // Among mountains the land around is read as finely as its survey allows, and lit by it.
    const montane = isMontane(heights)
    const [imagery, coarse] = await Promise.all([
      compositeImagery(cx, cy, req.zoom, req.imageryTemplate, req.imageryZoom, req.vector),
      buildCoarseDem(req.lat, req.lon, req.dem, montane).catch((err) => {
        console.warn('[GeoTerrain] coarse city relief unavailable, the flat map stays flat:', err instanceof Error ? err.message : err)
        return null
      }),
    ])

    const transfers: Transferable[] = [heights.buffer, normals.buffer, detail.buffer, sky.buffer]
    if (imagery) transfers.push(imagery)
    if (coarse) transfers.push(coarse.heights.buffer)
    if (coarse?.outer) transfers.push(coarse.outer.heights.buffer)
    const mountain = coarse && (req.dem === 'mapterhorn' || (montane && coarse.outer))
      ? reliefPicture(coarse.heights, coarse.size, WEB_MERCATOR_WORLD_M * Math.cos((req.lat * Math.PI) / 180) / (2 ** coarse.zoom * TERRAIN_TILE_DIM)) : null
    if (mountain) transfers.push(mountain.buffer)
    const done: Extract<TerrainWorkerOut, { type: 'done' }> = {
      type: 'done', id: req.id, zoom: req.zoom, grid: req.grid,
      centerTx: cx, centerTy: cy, anchorElevation, heights, normals, detail, sky, imagery, coarse, mountain,
    }
    if (provenance) done.provenance = provenance
    if (laser.missing.length) done.noLaser = laser.missing
    ;(self.postMessage as (msg: TerrainWorkerOut, transfer: Transferable[]) => void)(
      done,
      transfers,
    )
  } catch (err) {
    postError(req.id, err)
  }
}

// ── Elevation provider (T-344b) ─────────────────────────────────────────────────

const PROVIDER_FETCH_TIMEOUT_MS = 30_000

const workerIO: ElevIO = {
  // A whole coverage (IGN WCS, a COG range) gets longer than a tile; the
  // timer outliving a finished request is harmless.
  fetch: (input, init) => gatedFetch(input, { ...init, signal: timeoutSignal(PROVIDER_FETCH_TIMEOUT_MS, init?.signal).signal }),
  decodeImage: async (url, signal) => {
    const blob = await fetchWithTimeout(gatedFetch, url, async (res) => {
      if (!res.ok) throw new Error(`terrain tile HTTP ${res.status} (${url})`)
      return res.blob()
    }, { signal })
    const bitmap = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
    try {
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      if (!ctx) throw new Error('2d context unavailable in worker')
      ctx.drawImage(bitmap, 0, 0)
      return { data: ctx.getImageData(0, 0, bitmap.width, bitmap.height).data, width: bitmap.width, height: bitmap.height }
    } finally {
      bitmap.close()
    }
  },
}

const tileLon = (tx: number, n: number): number => (tx / n) * 360 - 180
const tileLat = (ty: number, n: number): number => (Math.atan(Math.sinh(Math.PI * (1 - (2 * ty) / n))) * 180) / Math.PI

/** NaN-aware bilinear sample of a HeightGrid at fractional cell coords. */
function sampleGrid(g: HeightGrid, gi: number, gj: number): number {
  const i0 = Math.max(0, Math.min(g.nx - 1, Math.floor(gi)))
  const j0 = Math.max(0, Math.min(g.ny - 1, Math.floor(gj)))
  const i1 = Math.min(g.nx - 1, i0 + 1)
  const j1 = Math.min(g.ny - 1, j0 + 1)
  const tx = Math.max(0, Math.min(1, gi - i0))
  const ty = Math.max(0, Math.min(1, gj - j0))
  let sum = 0
  let w = 0
  const add = (i: number, j: number, wt: number): void => {
    const v = g.heights[j * g.nx + i]
    if (wt > 0 && !Number.isNaN(v)) { sum += v * wt; w += wt }
  }
  add(i0, j0, (1 - tx) * (1 - ty))
  add(i1, j0, tx * (1 - ty))
  add(i0, j1, (1 - tx) * ty)
  add(i1, j1, tx * ty)
  return w > 0 ? sum / w : NaN
}

/** Resample a lat/lon HeightGrid into the 768² mercator patch. Returns the NaN share. */
function resampleIntoPatch(unified: Float32Array, g: HeightGrid, cx: number, cy: number, zoom: number): number {
  const n = 2 ** zoom
  const [w, s, e, nn] = g.bbox4326
  let missing = 0
  for (let y = 0; y < PATCH_PX; y++) {
    const lat = tileLat(cy - 1 + (y + 0.5) / TERRAIN_TILE_DIM, n)
    const gj = ((nn - lat) / (nn - s)) * g.ny - 0.5
    for (let x = 0; x < PATCH_PX; x++) {
      const lon = tileLon(cx - 1 + (x + 0.5) / TERRAIN_TILE_DIM, n)
      const v = sampleGrid(g, ((lon - w) / (e - w)) * g.nx - 0.5, gj)
      unified[y * PATCH_PX + x] = v
      if (Number.isNaN(v)) missing++
    }
  }
  return missing / unified.length
}

async function blitTerrarium(target: Float32Array, cx: number, cy: number, zoom: number): Promise<void> {
  await Promise.all(Array.from({ length: 9 }, (_, k) => {
    const col = k % 3
    const row = Math.floor(k / 3)
    return blitHeights(target, TERRARIUM_SOURCE, cx - 1 + col, cy - 1 + row, zoom, col, row)
  }))
}

function terrariumProvenance(reason: string | null): Provenance {
  const m = new RgbTileProvider(TERRARIUM_SOURCE).meta
  return {
    sourceId: m.id, sourceLabel: m.label, licence: m.licence, attribution: m.attribution,
    retrievedAt: new Date().toISOString(), sourceDate: m.date, resolutionM: m.resolutionM, crs: m.crs,
    verticalDatum: m.verticalDatum, surface: m.surface, method: 'XYZ terrain-RGB tiles',
    limitations: reason ? [`Fallback to Terrarium: ${reason}`] : [], label: m.kind, requestUrl: TERRARIUM_SOURCE.url,
  }
}

/**
 * Fill the patch from the named provider. Out of coverage, a failed fetch or
 * more than half nodata ⇒ the whole patch from Terrarium (and the provenance
 * says so); a few holes ⇒ only those pixels from Terrarium.
 */
async function fillFromProvider(
  unified: Float32Array, ref: ProviderRef, lat: number, lon: number, cx: number, cy: number, zoom: number,
): Promise<Filled> {
  const params = ref.params ?? {}
  const file = typeof Blob !== 'undefined' && params.file instanceof Blob ? params.file : null
  const metaOverrides = params.meta && typeof params.meta === 'object' ? params.meta as Record<string, never> : {}
  const provider = providerById(ref.id, {
    paidEnabled: params.paidEnabled === true,
    paidProxyUrl: typeof params.paidProxyUrl === 'string' ? params.paidProxyUrl : null,
    user: file ? new UserRasterProvider(file, metaOverrides) : null,
  })
  const fallback = async (code: FallbackCode, reason: string): Promise<Filled> => {
    console.warn(`[GeoTerrain] ${ref.id}: ${reason}; using Terrarium`)
    await blitTerrarium(unified, cx, cy, zoom)
    return { provenance: terrariumProvenance(`(${code}) ${ref.id}: ${reason}`), surface: 'DSM', keep: null, mixedFill: false }
  }
  if (!provider) return fallback('unavailable', 'provider not available')
  if (ref.id === TERRARIUM_SOURCE.id) {
    await blitTerrarium(unified, cx, cy, zoom)
    return { provenance: terrariumProvenance(null), surface: provider.meta.surface, keep: null, mixedFill: false }
  }
  if (!provider.covers(lat, lon)) return fallback('noCover', 'site outside its coverage')
  const n = 2 ** zoom
  const bbox: Bbox4326 = [tileLon(cx - 1, n), tileLat(cy + 2, n), tileLon(cx + 2, n), tileLat(cy - 1, n)]
  const pxM = (WEB_MERCATOR_WORLD_M * Math.cos((lat * Math.PI) / 180)) / (n * TERRAIN_TILE_DIM)
  let grid: HeightGrid
  try {
    grid = await provider.fetchGrid({ bbox4326: bbox, targetCellM: pxM }, workerIO)
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return fallback(/does not cover/i.test(msg) ? 'noCover' : /no data|nodata/i.test(msg) ? 'nodata' : 'fetch', msg)
  }
  const missing = resampleIntoPatch(unified, grid, cx, cy, zoom)
  // MERGE, not all-or-nothing: a user DEM or an IGN tile is often smaller
  // than the patch. Only the model's own ground must be covered.
  const footR = typeof params.footprintRadiusM === 'number' && params.footprintRadiusM > 0 ? params.footprintRadiusM : 50
  const footCover = coverageInDisc(unified, PATCH_PX, (() => {
    const t = latLonToTileFloat(lat, lon, zoom)
    return { x: (t.fx - (cx - 1)) * TERRAIN_TILE_DIM, y: (t.fy - (cy - 1)) * TERRAIN_TILE_DIM }
  })(), footR / pxM)
  if (footCover < FOOTPRINT_MIN_COVER) {
    return fallback(missing >= 0.999 ? 'noCover' : 'nodata', `${Math.round(footCover * 100)}% of the model footprint has data`)
  }
  const provenance = grid.provenance
  const cover = `${((1 - missing) * 100).toFixed(1)}% of the patch, ${(footCover * 100).toFixed(0)}% of the model footprint`
  if (missing > 0) {
    const fill = new Float32Array(unified.length)
    await blitTerrarium(fill, cx, cy, zoom)
    // The mosaic's clean-up runs on the FILL alone, before the merge: the
    // chosen source's samples are never despeckled, clamped or eroded.
    cleanFill(fill, PATCH_PX, pxM)
    const offset = blendWithFill(unified, fill, PATCH_PX, Math.max(4, Math.round(BLEND_M / pxM)))
    provenance.limitations = [...provenance.limitations,
      `Coverage: ${cover}; Terrarium elsewhere (shifted ${offset.toFixed(1)} m to meet it, blended over ${BLEND_M} m)`]
  } else {
    provenance.limitations = [...provenance.limitations, `Coverage: ${cover}`]
  }
  // The merged grid is final: the whole-grid clean-up must not touch it.
  return { provenance, surface: provider.meta.surface, keep: Float32Array.from(unified), mixedFill: missing > 0 }
}

/**
 * The automatic patch as a ranked MOSAIC (T-356): the best source keeps its
 * cells, each lower one fills what is left. Null when the chain is just the
 * global mosaic (the default path builds that exactly as before).
 */
async function fillMosaic(
  unified: Float32Array, ref: ProviderRef, lat: number, lon: number, cx: number, cy: number, zoom: number, laser: LaserSite,
): Promise<{ provenance: Provenance } | null> {
  const params = ref.params ?? {}
  const n = 2 ** zoom
  const bbox: Bbox4326 = [tileLon(cx - 1, n), tileLat(cy + 2, n), tileLon(cx + 2, n), tileLat(cy - 1, n)]
  const pxM = (WEB_MERCATOR_WORLD_M * Math.cos((lat * Math.PI) / 180)) / (n * TERRAIN_TILE_DIM)
  const chain = mosaicChain(lat, lon, bbox, {
    paidEnabled: params.paidEnabled === true,
    paidProxyUrl: typeof params.paidProxyUrl === 'string' ? params.paidProxyUrl : null,
  })
  if (chain.length <= 1) return null
  const res = await buildMosaic(unified, chain, {
    W: PATCH_PX, band: Math.max(4, Math.round(BLEND_M / pxM)), pxM,
    fetchLayer: (p, target) => mosaicLayer(p, target, cx, cy, zoom, pxM, bbox, laser),
  })
  console.info(`[GeoTerrain] mosaic: ${res.shares.map((s) => `${s.sourceId} ${(s.share * 100).toFixed(1)}%`).join(', ')}`)
  return { provenance: res.provenance }
}

/** One mosaic layer into `target` (NaN where the source has nothing). */
async function mosaicLayer(
  p: ElevationProvider, target: Float32Array, cx: number, cy: number, zoom: number, pxM: number, bbox: Bbox4326, laser: LaserSite,
): Promise<Provenance> {
  if (p instanceof RgbTileProvider && zoom <= p.source.maxZoom) {
    // Same tiles, same pixels as the default path: no resample.
    const fine = p.source.id === 'gsi-dem10b' && await fillLaser(target, cx, cy, zoom, tileLat(laser.fy, 2 ** zoom), laser)
    const results = fine ? [] : await Promise.allSettled(Array.from({ length: 9 }, (_, k) => {
      const col = k % 3
      const row = Math.floor(k / 3)
      return blitHeights(target, p.source, cx - 1 + col, cy - 1 + row, zoom, col, row)
    }))
    const failed = results.filter((r) => r.status === 'rejected') as PromiseRejectedResult[]
    if (failed.length === 9) throw failed[0].reason instanceof Error ? failed[0].reason : new Error(String(failed[0].reason))
    // Regional tile services answer 0 m outside their area: keep only the
    // cells inside the source's own coverage boxes.
    if (p.meta.coverage !== 'global') {
      const boxes = p.meta.coverage
      const n = 2 ** zoom
      let inside = 0
      for (let y = 0; y < PATCH_PX; y++) {
        const la = tileLat(cy - 1 + (y + 0.5) / TERRAIN_TILE_DIM, n)
        for (let x = 0; x < PATCH_PX; x++) {
          const lo = tileLon(cx - 1 + (x + 0.5) / TERRAIN_TILE_DIM, n)
          if (boxes.some((b) => lo >= b[0] && lo <= b[2] && la >= b[1] && la <= b[3])) inside++
          else target[y * PATCH_PX + x] = NaN
        }
      }
      if (inside === 0) throw new Error('outside its coverage')
    }
    const m = p.meta
    return {
      sourceId: m.id, sourceLabel: m.label, licence: m.licence, attribution: m.attribution,
      retrievedAt: new Date().toISOString(), sourceDate: m.date, resolutionM: fine ? 5 : m.resolutionM, crs: m.crs,
      verticalDatum: m.verticalDatum, surface: m.surface, method: fine ? 'XYZ terrain-RGB tiles: DEM5A z15 round the site, DEM10B elsewhere' : `XYZ terrain-RGB tiles z${zoom}`,
      limitations: failed.length ? [`${failed.length} of 9 tiles failed`] : [], label: m.kind, requestUrl: p.source.url,
    }
  }
  const grid = await p.fetchGrid({ bbox4326: bbox, targetCellM: pxM }, workerIO)
  resampleIntoPatch(target, grid, cx, cy, zoom)
  return grid.provenance
}

interface Filled { provenance: Provenance; surface: SurfaceKind; keep: Float32Array | null; mixedFill: boolean }

type FallbackCode = 'noCover' | 'nodata' | 'fetch' | 'unavailable'
/** Share of the model footprint that must have source data, else fall back fully. */
const FOOTPRINT_MIN_COVER = 0.9
/** Width of the seam between the chosen source and the Terrarium fill, metres. */
const BLEND_M = 250

// ── Coarse city relief (WP2) ────────────────────────────────────────────────────

/**
 * Terrarium z12, 3×3 around the anchor's tile — global, so every site gets one
 * (a regional source only covers the fine patch). Speckle out and the sea at 0;
 * no percentile clamp (over 30 km the sea and the mountains ARE the band) and no
 * lower envelope (at ≈38 m a pixel the erosion would shave the ridges, and the
 * fine patch eases onto this surface anyway).
 */
async function buildCoarseDem(lat: number, lon: number, source: DemSourceId | undefined, montane: boolean): Promise<CoarseDem> {
  const plain = (): Promise<CoarseDem> => coarseMosaic(demSourceById('terrarium'), lat, lon, COARSE_DEM_ZOOM, TERRAIN_TILE_DIM)
  // Where the fine patch comes from Mapterhorn, so does the land around it: one survey, no
  // step between the two, and every sample of the same nine tiles instead of one in four.
  if (source !== 'mapterhorn' && !(source === 'gsi-dem10b' && montane)) return plain()
  const dem = demSourceById(source), px = isMemoryConstrained() ? TERRAIN_TILE_DIM : 512
  try {
    const [near, outer] = await Promise.all([
      coarseMosaic(dem, lat, lon, COARSE_DEM_ZOOM, px),
      // The horizon is a nicety: without it the edge keeps its height, as before.
      coarseMosaic(dem, lat, lon, OUTER_DEM_ZOOM, TERRAIN_TILE_DIM).catch(() => null),
    ])
    return outer ? { ...near, outer, minM: Math.min(near.minM, outer.minM), maxM: Math.max(near.maxM, outer.maxM) } : near
  } catch (err) {
    console.warn('[GeoTerrain] fine coarse relief unavailable, using the global one:', err instanceof Error ? err.message : err)
    return plain()
  }
}

/** A tile of a national survey that lies wholly in the sea is not published: that is height 0 there, not a failure. */
async function landPixels(dem: DemSource, z: number, x: number, y: number, px: number): Promise<Uint8ClampedArray> {
  try { return await fetchTilePixels(demTileUrl(dem, z, x, y), px) } catch (err) {
    if (dem.id !== 'gsi-dem10b' || !/HTTP 404/.test(String(err))) throw err
    return new Uint8ClampedArray(px * px * 4)
  }
}

/** The four tiles one zoom deeper as one of 512 px, for a survey published in small tiles. */
async function fetchFourPixels(dem: DemSource, z: number, x: number, y: number): Promise<Uint8ClampedArray> {
  const d = TERRAIN_TILE_DIM, out = new Uint8ClampedArray(4 * d * d * 4)
  await Promise.all([0, 1, 2, 3].map(async (q) => {
    const qx = q & 1, qy = q >> 1, part = await landPixels(dem, z + 1, x * 2 + qx, y * 2 + qy, d)
    for (let row = 0; row < d; row++) out.set(part.subarray(row * d * 4, (row + 1) * d * 4), ((qy * d + row) * 2 * d + qx * d) * 4)
  }))
  return out
}

/** Nine tiles read at `px` samples a side: 512 is one zoom deeper than the tile's own. */
async function coarseMosaic(dem: DemSource, lat: number, lon: number, tileZoom: number, px: number): Promise<CoarseDem> {
  const { fx, fy } = latLonToTileFloat(lat, lon, tileZoom)
  const { tileX0, tileY0 } = coarseMosaicOrigin(fx, fy, tileZoom)
  const size = COARSE_DEM_TILES * px, k = px / TERRAIN_TILE_DIM
  const heights = new Float32Array(size * size)
  await Promise.all(
    Array.from({ length: COARSE_DEM_TILES * COARSE_DEM_TILES }, async (_, i) => {
      const col = i % COARSE_DEM_TILES
      const row = Math.floor(i / COARSE_DEM_TILES)
      const data = k > 1 && !dem.halvesToParent ? await fetchFourPixels(dem, tileZoom, tileX0 + col, tileY0 + row)
        : await landPixels(dem, tileZoom, tileX0 + col, tileY0 + row, px)
      for (let y = 0; y < px; y++) {
        const src = y * px * 4
        const dst = (row * px + y) * size + col * px
        for (let x = 0; x < px; x++) {
          const o = src + x * 4
          heights[dst + x] = dem.decode(data[o], data[o + 1], data[o + 2], data[o + 3])
        }
      }
    }),
  )
  if (!dem.bareEarth) despeckleHeightGrid(heights, size, size)
  clampSea(heights)
  const { minM, maxM } = heightRange(heights)
  return { zoom: tileZoom + Math.log2(k), tileX0: tileX0 * k, tileY0: tileY0 * k, size, heights, minM, maxM }
}

// ── Drape only (provider switch — DEM untouched) ────────────────────────────────

async function handleDrape(req: TerrainDrapeRequest): Promise<void> {
  try {
    const imagery = await compositeImagery(req.centerTx, req.centerTy, req.zoom, req.imageryTemplate, req.imageryZoom, req.vector)
    const transfers: Transferable[] = imagery ? [imagery] : []
    ;(self.postMessage as (msg: TerrainWorkerOut, transfer: Transferable[]) => void)(
      { type: 'drape-done', id: req.id, imagery },
      transfers,
    )
  } catch (err) {
    postError(req.id, err)
  }
}

/** The clean-up of the global surface mosaic: despeckle, clamp, lower envelope, flat cap. */
async function cleanSurface(
  unified: Float32Array, req: TerrainBuildRequest, cx: number, cy: number, n: number, bareEarth: boolean,
): Promise<void> {
    // SPECKLE FIRST, because the two later steps are both hurt by it: the
    // clamp's percentiles are cleaner without it, and the envelope's erosion
    // would smear a one-pixel pit across its whole window.
    const speck = despeckleHeightGrid(unified, PATCH_PX, PATCH_PX)
    if (speck.replaced > 0) {
      console.info(
        `[GeoTerrain] despeckle: replaced ${speck.replaced} isolated samples ` +
        `(${((speck.replaced / (PATCH_PX * PATCH_PX)) * 100).toFixed(3)}%)`,
      )
    }

    // OUTLIERS OUT BEFORE THE RESAMPLE, not after.
    //
    // The terrarium mosaic carries a fraction of a per cent of rubbish — voids,
    // water artefacts, edge pixels. Measured on the z15 tile over Lujiazui: 62
    // of 65 536 samples below −20 m in a city that is flat at about 4 m.
    //
    // Order matters. The bicubic resample below RINGS at a discontinuity and
    // throws the overshoot into the neighbouring vertices, so one void pixel
    // becomes a crater tens of metres across. Clamping the unified grid first
    // means the kernel never sees the cliff; clamping the output afterwards
    // would leave the crater and only flatten its floor.
    const clamp = clampHeightGrid(unified)
    if (clamp.share > 0.02) {
      console.warn(
        `[GeoTerrain] elevation grid: clamped ${(clamp.share * 100).toFixed(1)}% of ` +
        `samples to [${clamp.loM.toFixed(0)}, ${clamp.hiM.toFixed(0)}] m — the raster ` +
        'for this area is mostly outside its own plausible range',
      )
    }

    // BARE GROUND, NOT THE SURFACE THAT STANDS ON IT.
    //
    // The mosaic is a surface model, so every building in it was a lump of
    // terrain — and then the OSM building was drawn on top of its own radar
    // shadow, the same building counted twice. Measured over Lujiazui after the
    // anchor and outlier fixes the mesh still spanned 114 m in a flat city, and
    // the high end of that was towers rather than landform.
    //
    // A morphological opening is the standard estimator, and `terrain-truth`
    // already names it as what its own percentile approximates. Applied to the
    // unified grid before the resample, for the same reason as the clamp: the
    // bicubic kernel must never see the cliff.
    const pxM = (WEB_MERCATOR_WORLD_M * Math.cos((req.lat * Math.PI) / 180))
      / (2 ** req.zoom * TERRAIN_TILE_DIM)
    // A bare-earth source (dem-sources.ts) has no buildings to take out: the
    // opening would only erode real ground.
    const envelope = bareEarth
      ? { maxDropM: 0, meanDropM: 0, radiusPx: 0 }
      : lowerEnvelope(unified, PATCH_PX, PATCH_PX, pxM)
    if (envelope.maxDropM > 1) {
      console.info(
        `[GeoTerrain] lower envelope: window ${envelope.radiusPx}px (~${pxM.toFixed(1)} m/px), ` +
        `removed up to ${envelope.maxDropM.toFixed(0)} m of surface, ` +
        `${envelope.meanDropM.toFixed(1)} m on average`,
      )
    }

    // A surface model of a delta city keeps whole districts as plateaus the
    // opening cannot see past (lower-envelope, flat river deltas).
    if (!bareEarth && isFlatGround(req.lat, req.lon)) {
      // Where the ground itself is shipped with the app, the surface model is
      // only asked where the water is (shanghai-ground). The cap is the
      // fallback for the rest of the delta: its level depends on the patch.
      const lats = new Float64Array(PATCH_PX)
      const lons = new Float64Array(PATCH_PX)
      for (let i = 0; i < PATCH_PX; i++) {
        const t = (i + 0.5) / TERRAIN_TILE_DIM
        lons[i] = normalizedToLatLon((cx - 1 + t) / n - 0.5, 0).lon
        lats[i] = normalizedToLatLon(0, 0.5 - (cy - 1 + t) / n).lat
      }
      const covered = inShanghaiGround(lats[0], lons[0]) && inShanghaiGround(lats[PATCH_PX - 1], lons[PATCH_PX - 1])
      const ground = covered ? await loadShanghaiGround().catch(() => null) : null
      if (ground) {
        const known = applyShanghaiGround(unified, lats, lons, ground)
        console.info(
          `[GeoTerrain] Shanghai ground: ${known.minM.toFixed(1)}–${known.maxM.toFixed(1)} m, ` +
          `${known.water} samples of water`,
        )
      } else {
        const flat = capFlatGround(unified)
        console.info(`[GeoTerrain] flat ground: capped ${flat.capped} samples at ${flat.capM.toFixed(1)} m`)
      }
    }
}

function postError(id: string, err: unknown): void {
  self.postMessage({
    type: 'error', id,
    message: err instanceof Error ? err.message : String(err),
  } satisfies TerrainWorkerOut)
}

// ── Heights ─────────────────────────────────────────────────────────────────────

async function blitHeights(
  unified: Float32Array, dem: DemSource, tx: number, ty: number, zoom: number, col: number, row: number,
): Promise<void> {
  const data = await fetchTilePixels(demTileUrl(dem, zoom, tx, ty)).catch(async (err: unknown) => {
    if (!dem.halvesToParent || !/HTTP 404/.test(String(err))) throw err
    const side = TERRAIN_TILE_DIM * 2
    return tileQuarter(await fetchTilePixels(demTileUrl(dem, zoom - 1, tx >> 1, ty >> 1), side), side, tx & 1, ty & 1)
  })
  const ox = col * TERRAIN_TILE_DIM
  const oy = row * TERRAIN_TILE_DIM
  for (let y = 0; y < TERRAIN_TILE_DIM; y++) {
    const src = y * TERRAIN_TILE_DIM * 4
    const dst = (oy + y) * PATCH_PX + ox
    for (let x = 0; x < TERRAIN_TILE_DIM; x++) {
      const o = src + x * 4
      unified[dst + x] = dem.decode(data[o], data[o + 1], data[o + 2], data[o + 3])
    }
  }
}

/** Where the laser survey of Japan is asked for, and what is known of its tiles. */
interface LaserSite { fx: number; fy: number; known: ReadonlySet<string>; missing: string[] }

/** The patch from the 5 m laser round the site and the 10 m model elsewhere (gsi-laser). False, with nothing written: nine tiles of the 10 m model, as before. */
async function fillLaser(target: Float32Array, cx: number, cy: number, zoom: number, lat: number, site: LaserSite): Promise<boolean> {
  if (zoom !== LASER_PATCH_ZOOM) return false
  try {
    const had = await Promise.all(laserTiles(site.fx, site.fy).map(async (t) => {
      if (site.known.has(laserKey(t))) return { t, data: null }
      const data = await fetchTilePixels(GSI_DEM5A_URL.replace('{z}', String(LASER_ZOOM)).replace('{x}', String(t.x)).replace('{y}', String(t.y))).catch((err: unknown) => {
        if (!/HTTP 404/.test(String(err))) throw err
        site.missing.push(laserKey(t))
        return null
      })
      if (data && !worthLaying(data)) { site.missing.push(laserKey(t)); return { t, data: null } }
      return { t, data }
    }))
    if (had.every((q) => !q.data)) return false
    const dem = demSourceById('gsi-dem10b'), wide = new Float32Array(target.length)
    const metres = (px: Uint8ClampedArray): Float32Array => Float32Array.from({ length: px.length / 4 }, (_, i) => dem.decode(px[i * 4], px[i * 4 + 1], px[i * 4 + 2], px[i * 4 + 3]))
    const parents = new Map(had.filter((q) => !q.data).map(({ t }) => [`${t.x >> 1}/${t.y >> 1}`, { x: t.x >> 1, y: t.y >> 1 }]))
    const [far, near] = await Promise.all([
      Promise.all(wideTiles(cx, cy).map(async (t) => metres(await landPixels(dem, zoom - 1, t.x, t.y, TERRAIN_TILE_DIM)))),
      Promise.all([...parents.values()].map(async (t) => ({ t, h: metres(await landPixels(dem, zoom, t.x, t.y, TERRAIN_TILE_DIM)) }))),
    ])
    layWide(wide, far, cx, cy)
    for (const { t, h } of near) {
      const ox = (t.x - cx + 1) * TERRAIN_TILE_DIM, oy = (t.y - cy + 1) * TERRAIN_TILE_DIM
      if (ox < 0 || oy < 0 || ox >= PATCH_PX || oy >= PATCH_PX) continue
      for (let y = 0; y < TERRAIN_TILE_DIM; y++) wide.set(h.subarray(y * TERRAIN_TILE_DIM, (y + 1) * TERRAIN_TILE_DIM), (oy + y) * PATCH_PX + ox)
    }
    const fine = new Float32Array(target.length).fill(NaN)
    for (const { t, data } of had) if (data) layLaser(fine, data, t, cx, cy)
    joinLaser(fine, wide, (WEB_MERCATOR_WORLD_M * Math.cos((lat * Math.PI) / 180)) / (2 ** zoom * TERRAIN_TILE_DIM), had.filter((q) => q.data).map((q) => q.t), cx, cy)
    target.set(fine)
    return true
  } catch (err) {
    console.warn('[GeoTerrain] laser relief unavailable, using the 10 m model:', err instanceof Error ? err.message : err)
    return false
  }
}

async function fetchTilePixels(url: string, dim = TERRAIN_TILE_DIM): Promise<Uint8ClampedArray> {
  const blob = await fetchWithTimeout(gatedFetch, url, async (res) => {
    if (!res.ok) throw new Error(`terrain tile HTTP ${res.status} (${url})`)
    return res.blob()
  }, {}, FETCH_TIMEOUT_MS)
  // Heights, not colours: no colour management, no premultiplied alpha (the
  // ICGC tiles carry alpha, and premultiplying would rewrite the RGB of a
  // half-transparent pixel — a different height).
  // Decoded at native size (ICGC serves 512 px) and brought to 256 in JS by
  // picking pixels: Safari ignores createImageBitmap resize options, and any
  // interpolation would blend encoded colours into wrong heights.
  const bitmap = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
  try {
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) throw new Error('2d context unavailable in worker')
    ctx.drawImage(bitmap, 0, 0)
    return pickTilePixels(ctx.getImageData(0, 0, bitmap.width, bitmap.height).data, bitmap.width, dim)
  } finally {
    bitmap.close()
  }
}

// ── Imagery composite (plan D4) ─────────────────────────────────────────────────

/**
 * Stitch all imagery children covering the patch (at imageryZoom ≥ DEM zoom)
 * into ONE bitmap. Individual child failures degrade to the fill colour —
 * never fail the whole drape for one tile. Final flipY happens ONCE here
 * (three.js ignores texture.flipY for ImageBitmap uploads).
 */
async function compositeImagery(
  cx: number, cy: number, zoom: number,
  template: string | null, imageryZoom: number | null,
  vector?: VectorDrape | null,
): Promise<ImageBitmap | null> {
  if ((!template && !vector) || imageryZoom === null) return null

  const { startX, startY, count } = imageryTileRange(cx, cy, zoom, imageryZoom)
  const px = count * TERRAIN_TILE_DIM // ≤ 12·256 = 3072 (Δz capped at 2)
  const canvas = new OffscreenCanvas(px, px)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('2d context unavailable in worker')
  ctx.fillStyle = FILL_COLOR
  ctx.fillRect(0, 0, px, px)
  ctx.imageSmoothingEnabled = true

  const max = Math.pow(2, imageryZoom) - 1
  const slots: Array<{ i: number; j: number }> = []
  for (let j = 0; j < count; j++) for (let i = 0; i < count; i++) slots.push({ i, j })

  await mapPool(slots, FETCH_POOL, async ({ i, j }) => {
    const tx = startX + i
    const ty = startY + j
    if (tx < 0 || ty < 0 || tx > max || ty > max) return
    if (vector) {
      await paintVectorSlot(ctx, vector, imageryZoom, tx, ty, i * TERRAIN_TILE_DIM, j * TERRAIN_TILE_DIM)
      return
    }
    const url = expandTileTemplate(template!, imageryZoom, tx, ty)
    try {
      const blob = await fetchWithTimeout(gatedFetch, url, async (res) => (res.ok ? res.blob() : null))
      if (!blob) return
      const bmp = await createImageBitmap(blob)
      try {
        ctx.drawImage(bmp, i * TERRAIN_TILE_DIM, j * TERRAIN_TILE_DIM, TERRAIN_TILE_DIM, TERRAIN_TILE_DIM)
      } finally {
        bmp.close()
      }
    } catch {
      /* missing child → fill colour shows through */
    }
  })

  return createImageBitmap(canvas, { imageOrientation: 'flipY' })
}

// ── Vector drape ─────────────────────────────────────────────────────────────

/** Parsed vector tiles of this patch (many slots share one z14 ancestor). */
const vectorTiles = new Map<string, Promise<PaintTile | null>>()

function vectorTile(template: string, z: number, x: number, y: number): Promise<PaintTile | null> {
  const key = `${template}|${z}/${x}/${y}`
  let p = vectorTiles.get(key)
  if (!p) {
    p = (async () => {
      const buf = await fetchWithTimeout(gatedFetch, template.replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y)),
        async (res) => (res.ok ? res.arrayBuffer() : null))
      if (!buf) return null
      const [{ VectorTile }, { default: Pbf }] = await Promise.all([import('@mapbox/vector-tile'), import('pbf')])
      return toPaintTile(new VectorTile(new Pbf(buf)) as unknown as Parameters<typeof toPaintTile>[0])
    })().catch(() => null)
    vectorTiles.set(key, p)
    // A patch needs at most a handful of z14 tiles; keep the cache small.
    while (vectorTiles.size > 24) vectorTiles.delete(vectorTiles.keys().next().value as string)
  }
  return p
}

/**
 * Paint one 256 px drape slot (XYZ tile z/x/y) with the basemap's painter.
 * No text is baked. Place names are left to the screen-space label layer,
 * which already names them (a baked copy would sit under the real one), and
 * street names cannot be legible at the drape's ~2 m per pixel.
 */
async function paintVectorSlot(
  target: OffscreenCanvasRenderingContext2D, v: VectorDrape,
  z: number, x: number, y: number, dx: number, dy: number,
): Promise<void> {
  const f = contentFrameFor(z, x, y)
  const tile = await vectorTile(v.template, f.cz, f.cx, f.cy)
  const D = TERRAIN_TILE_DIM
  const slot = new OffscreenCanvas(D, D)
  // In memory, not on the GPU: see basemap-paint.worker.
  const ctx = slot.getContext('2d', { willReadFrequently: true })
  if (!ctx) return
  paintTile(ctx as unknown as CanvasRenderingContext2D, getSceneMapStyle(v.styleId), tile ? [{
    tile, left: Math.round(f.ox * D), top: Math.round(f.oy * D),
    right: Math.round((f.ox + f.k) * D), bottom: Math.round((f.oy + f.k) * D),
  }] : [], {
    width: D, height: D,
    // A 256 px XYZ slot at z is a style-zoom (512 px) tile at z − 1.
    zoom: z - 1,
    // The drape is seen at a grazing angle from above: a touch heavier lines
    // keep streets readable on the relief.
    pixelScale: 1.25,
    language: v.language,
    collectPoints: () => {},
    groundLabels: false,
  })
  target.drawImage(slot, dx, dy)
}

/** Minimal promise pool — keeps at most `limit` fetches in flight. */
async function mapPool<T>(items: T[], limit: number, fn: (item: T) => Promise<void>): Promise<void> {
  let next = 0
  const lanes = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const item = items[next++]
      await fn(item)
    }
  })
  await Promise.all(lanes)
}
