// ─── elevation/types ──────────────────────────────────────────────────────────
// Shared shapes of the elevation layer (ADR D-343). Every height grid the app
// computes with carries where it came from, so a number in a report can always
// say which survey, licence, datum and method it rests on.
//
// Pure, worker-safe. Later tasks import these; they do not edit them.

/** [west, south, east, north] in degrees (EPSG:4326). */
export type Bbox4326 = [number, number, number, number]

export type VerticalDatum = 'EGM2008' | 'EGM96' | 'REDNAP' | 'NAP' | 'unknown'
export type SurfaceKind = 'DSM' | 'DTM' | 'mixed'
export type ProviderTier = 'free' | 'paid'
/** How the user must read a value: a survey's own, derived from a DEM, or a simulation. */
export type ProvenanceLabel = 'official' | 'observed' | 'dem-derived' | 'simulated'

export interface ElevationMeta {
  id: string
  label: string
  /** Native cell size, metres. */
  resolutionM: number
  coverage: Bbox4326[] | 'global'
  licence: string
  attribution: string
  verticalDatum: VerticalDatum
  /** EPSG code of the source's native CRS. */
  crs: number
  /** Survey / release date as the source states it (free text, e.g. "2015-2021"). */
  date: string
  surface: SurfaceKind
  tier: ProviderTier
  kind: ProvenanceLabel
}

export interface Provenance {
  sourceId: string
  sourceLabel: string
  licence: string
  attribution: string
  /** ISO timestamp of the fetch. */
  retrievedAt: string
  sourceDate: string
  resolutionM: number
  crs: number
  verticalDatum: VerticalDatum
  surface: SurfaceKind
  /** E.g. 'WCS GetCoverage, bilinear resample'. */
  method: string
  limitations: string[]
  label: ProvenanceLabel
  requestUrl?: string
  /**
   * The 3D terrain patch was a MOSAIC (T-356): every source that contributed
   * cells, best-ranked first, with its share of the patch (shares sum to 1).
   * The primary fields above describe the source with the largest share.
   */
  mosaic?: MosaicShare[]
}

/** One source's part in a mosaic patch. */
export interface MosaicShare {
  sourceId: string
  label: string
  attribution: string
  resolutionM: number
  /** Share of the patch cells, 0-1. */
  share: number
}

export interface GridRequest {
  bbox4326: Bbox4326
  /** Wanted cell size, metres. The provider picks the closest native level. */
  targetCellM: number
  signal?: AbortSignal
}

/**
 * A regular lat/lon grid over `bbox4326`, row 0 = NORTH edge, absolute metres.
 * Cell (i, j) centre: lon = w + (i + 0.5)·(e − w)/nx, lat = n − (j + 0.5)·(n − s)/ny.
 */
export interface HeightGrid {
  heights: Float32Array
  nx: number
  ny: number
  bbox4326: Bbox4326
  /** Approximate cell size, metres (east-west at the grid's mid latitude). */
  cellM: number
  /** Value used for missing samples (always NaN here). */
  nodata: number
  provenance: Provenance
}

/**
 * Injected I/O so a provider runs the same in a worker and in tests.
 * `fetch` does HTTP (Range included); `decodeImage` turns an image URL into
 * RGBA pixels (OffscreenCanvas in the worker, a fixture in tests).
 */
export interface ElevIO {
  fetch: (input: string, init?: RequestInit) => Promise<Response>
  decodeImage?: (url: string, signal?: AbortSignal) => Promise<{ data: Uint8ClampedArray; width: number; height: number }>
  /** Clock for provenance (tests pin it). */
  now?: () => Date
}

export interface ElevationProvider {
  meta: ElevationMeta
  covers(lat: number, lon: number): boolean
  fetchGrid(req: GridRequest, io: ElevIO): Promise<HeightGrid>
}

/** A provider by id plus its parameters (what the worker message carries). */
export interface ProviderRef {
  id: string
  params?: Record<string, unknown>
}
