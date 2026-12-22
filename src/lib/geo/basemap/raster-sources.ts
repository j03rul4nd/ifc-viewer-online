// ─── raster-sources ───────────────────────────────────────────────────────────
// The raster half of our map "provider". There is no server of ours: the
// provider IS this mixer, running in the browser. Each surface tile is
// composed from public sources read directly (all verified CORS-open,
// `Access-Control-Allow-Origin: *`, 2026-10-03), then our vector cartography
// is painted on top. Nothing is stored, nothing is proxied, nothing costs.
//
//   OpenFreeMap (OSM vectors) ── geometry, names      ─┐
//   PNOA (IGN, ortophoto ES)  ── imagery, 15–25 cm     ├─► one 512 px tile
//   Catastro INSPIRE (WMS)    ── parcels, footprints  ─┘
//
// Licences, as data like providers.ts: PNOA is CC-BY 4.0 (commercial use
// allowed, attribution "PNOA cedido por © IGN"); Catastro data is free reuse
// with attribution ("Dirección General del Catastro"). Both are Spanish
// coverage only — outside the bbox they are simply not requested.
import { gatedFetch } from '../net-gate'

export interface RasterSource {
  id: 'pnoa' | 'icgc' | 'cadastre' | 'hillshade'
  attribution: string
  /** lon/lat box where the source has data — outside it, no request. */
  coverage: { west: number; south: number; east: number; north: number }
  minzoom: number
  maxzoom: number
  /**
   * URLs that tile one 512 px surface tile, with their place on the canvas
   * (fractions of the canvas, 0–1).
   */
  urlsFor(z: number, x: number, y: number): Array<{ url: string; fx: number; fy: number; fw: number; fh: number }>
  /** A source computed in the browser rather than fetched as-is. */
  load?(z: number, x: number, y: number, signal?: AbortSignal): Promise<LoadedRaster[]>
  /**
   * A cached WMTS pyramid (256 px tiles, GoogleMapsCompatible) behind the
   * source: what lets a sharp square of any size be composed from it without
   * a request per surface tile. Only sources with one are mixed into the
   * relief's sharp squares (terrain-detail-layer).
   */
  wmts?: { maxLevel: number; url(level: number, col: number, row: number): string }
}

const SPAIN = { west: -18.4, south: 27.5, east: 4.6, north: 44.0 }
const HALF_WORLD_M = 20037508.342789244

/** Web-mercator metres of an XYZ tile (y down, as XYZ counts it). */
export function tileBoundsMercator(z: number, x: number, y: number): [number, number, number, number] {
  const size = (2 * HALF_WORLD_M) / 2 ** z
  const minX = -HALF_WORLD_M + x * size
  const maxY = HALF_WORLD_M - y * size
  return [minX, maxY - size, minX + size, maxY]
}

export function tileLonLatBounds(z: number, x: number, y: number): { west: number; south: number; east: number; north: number } {
  const n = 2 ** z
  const lon = (tx: number) => (tx / n) * 360 - 180
  const lat = (ty: number) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * ty) / n))) * 180) / Math.PI
  return { west: lon(x), east: lon(x + 1), north: lat(y), south: lat(y + 1) }
}

export function intersects(a: RasterSource['coverage'], b: RasterSource['coverage']): boolean {
  return a.west < b.east && a.east > b.west && a.south < b.north && a.north > b.south
}

function pnoaTileUrl(level: number, col: number, row: number): string {
  return 'https://www.ign.es/wmts/pnoa-ma?request=GetTile&service=WMTS&version=1.0.0'
    + '&layer=OI.OrthoimageCoverage&style=default&format=image/jpeg&tilematrixset=GoogleMapsCompatible'
    + `&tilematrix=${level}&tilerow=${row}&tilecol=${col}`
}

export const PNOA: RasterSource = {
  id: 'pnoa',
  attribution: 'PNOA cedido por © Instituto Geográfico Nacional de España (CC-BY 4.0)',
  coverage: SPAIN,
  minzoom: 6,
  maxzoom: 20,
  wmts: {
    // PNOA-MA is a 25 cm photo (15 cm in places): level 19 is ≈ 0.22 m per
    // pixel in Spain. Level 20 is the same photo resampled by the server —
    // four times the tiles for no new detail — so squares stop at 19.
    maxLevel: 19,
    url: (level, col, row) => pnoaTileUrl(level, col, row),
  },
  // WMTS 256 px tiles one level deeper fill a 512 px surface tile exactly —
  // and WMTS tiles are CDN-cached, which a WMS GetMap is not.
  urlsFor(z, x, y) {
    const out = []
    const cz = Math.min(z + 1, 20)
    for (let dy = 0; dy < 2; dy++) {
      for (let dx = 0; dx < 2; dx++) {
        const col = x * 2 + dx, row = y * 2 + dy
        out.push({ url: pnoaTileUrl(cz, col, row), fx: dx / 2, fy: dy / 2, fw: 0.5, fh: 0.5 })
      }
    }
    return out
  },
}

// ICGC multibase ortho (Catalonia, 25 cm, CC-BY 4.0, ACAO *). XYZ order z/x/y.
const CATALONIA = { west: 0.15, south: 40.5, east: 3.35, north: 42.9 }
/** Rough Catalan outline (lon, lat): the bbox alone would take in Aragón and Valencia. */
const CATALONIA_RING: ReadonlyArray<readonly [number, number]> = [
  [0.16, 40.72], [0.52, 40.52], [1.2, 40.5], [3.4, 41.6], [3.4, 42.45], [2.6, 42.35],
  [1.75, 42.5], [1.45, 42.6], [0.7, 42.88], [0.66, 42.7], [0.75, 42.3], [0.35, 41.75],
  [0.38, 41.25], [0.2, 41.1],
]

function inRing(lon: number, lat: number, ring: ReadonlyArray<readonly [number, number]>): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j]
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

export const ICGC: RasterSource = {
  id: 'icgc',
  attribution: '© Institut Cartogràfic i Geològic de Catalunya (ICGC, CC-BY 4.0)',
  coverage: CATALONIA,
  minzoom: 6,
  maxzoom: 20,
  wmts: {
    maxLevel: 19,
    url: (level, col, row) => `https://geoserveis.icgc.cat/icc_mapesmultibase/noutm/wmts/orto/GRID3857/${level}/${col}/${row}.jpeg`,
  },
  urlsFor() { return [] },
}

/**
 * The orthophoto for a ground point: ICGC inside Catalonia (its own flight,
 * usually newer than the PNOA mosaic there), PNOA elsewhere in Spain, null
 * outside — the basemap's own far texture stays.
 */
export function orthoSourceAt(lon: number, lat: number): RasterSource | null {
  if (inRing(lon, lat, CATALONIA_RING)) return ICGC
  const s = SPAIN
  if (lon >= s.west && lon <= s.east && lat >= s.south && lat <= s.north) return PNOA
  return null
}

export const CADASTRE: RasterSource = {
  id: 'cadastre',
  attribution: 'Catastro © Dirección General del Catastro',
  coverage: SPAIN,
  // Parcels mean nothing at city scale and would be a dense hatch; from z16 a
  // parcel is tens of pixels wide.
  minzoom: 16,
  maxzoom: 22,
  // WMS straight in web-mercator at exactly the surface tile's box and size:
  // no reprojection, no resampling, one request per tile.
  urlsFor(z, x, y) {
    const [x0, y0, x1, y1] = tileBoundsMercator(z, x, y)
    return [{
      url: 'https://ovc.catastro.meh.es/cartografia/INSPIRE/spadgcwms.aspx?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap'
        + '&LAYERS=CP.CadastralParcel&STYLES=&CRS=EPSG:3857'
        + `&BBOX=${x0.toFixed(2)},${y0.toFixed(2)},${x1.toFixed(2)},${y1.toFixed(2)}`
        + '&WIDTH=512&HEIGHT=512&FORMAT=image/png&TRANSPARENT=true',
      fx: 0, fy: 0, fw: 1, fh: 1,
    }]
  },
}

// ── Hillshade: relief computed in the browser ─────────────────────────────────
// Terrarium elevation (AWS open data, world, CORS-open — the same tiles the 3D
// terrain patch reads, so the browser cache serves both) turned into a
// shaded-relief layer here, per tile. No service renders it for us; it is a
// few ms of arithmetic on 65k samples, done in a worker (hillshade-worker).

const TERRARIUM = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium'
/** Deepest elevation level read: past z13 the 30 m DEM only adds noise. */
const HILLSHADE_DATA_MAX_Z = 13
const EARTH_CIRCUMFERENCE_M = 40075016.686

/** Terrarium RGB → metres. */
export function terrariumHeight(r: number, g: number, b: number): number {
  return r * 256 + g + b / 256 - 32768
}

/**
 * Shaded relief of an n×n height grid, as the ALPHA of a dark wash
 * (multiply-ready): 0 on flat or lit ground, rising to 1 in full shade. Light
 * from the north-west at 45° — the cartographic convention, not the scene's
 * sun: relief shading is a reading aid, and NW light is what makes valleys
 * read as valleys (south-east light inverts them for most readers).
 */
export function hillshadeAlpha(h: Float32Array, n: number, cellM: number, zFactor: number): Float32Array {
  const out = new Float32Array(n * n)
  const az = (315 * Math.PI) / 180, alt = (45 * Math.PI) / 180
  const lx = Math.sin(az) * Math.cos(alt), ly = Math.cos(az) * Math.cos(alt), lz = Math.sin(alt)
  const run = zFactor / (2 * cellM)
  for (let y = 0; y < n; y++) {
    const row = y * n
    // Image rows grow south; the north neighbour is y − 1.
    const north = Math.max(0, y - 1) * n, south = Math.min(n - 1, y + 1) * n
    for (let x = 0; x < n; x++) {
      const dzdx = (h[row + Math.min(n - 1, x + 1)] - h[row + Math.max(0, x - 1)]) * run
      const dzdy = (h[north + x] - h[south + x]) * run
      // Not Math.hypot: it is many times slower, and this runs 65k times a tile.
      const len = Math.sqrt(dzdx * dzdx + dzdy * dzdy + 1)
      const shade = (-dzdx * lx - dzdy * ly + lz) / len // Lambert; = lz on flat ground
      // Flat ground gets no wash at all: only relief darkens.
      out[row + x] = Math.min(1, Math.max(0, (lz - shade) / lz))
    }
  }
  return out
}

/** Shaded data tiles kept: past z13 up to 16 surface tiles are cut from one. */
const SHADED_KEPT = 24
/** By data tile and exaggeration, oldest first. 256 KB each. */
const shaded = new Map<string, Promise<ImageData | null>>()

/** One data tile to shade: where it is, its address, and the exaggeration. */
export interface ShadeJob { url: string; z: number; x: number; y: number; zFactor: number }

/** One elevation tile as its shaded wash; null when it could not be had. */
async function shadeTile({ url, z, x, y, zFactor }: ShadeJob): Promise<ImageData | null> {
  const res = await gatedFetch(url, { mode: 'cors' })
  if (!res.ok) return null
  const bmp = await createImageBitmap(await res.blob())
  const n = bmp.width
  const ctx = new OffscreenCanvas(n, n).getContext('2d', { willReadFrequently: true })
  if (!ctx) { bmp.close(); return null }
  ctx.drawImage(bmp, 0, 0)
  bmp.close()
  const px = ctx.getImageData(0, 0, n, n)
  const h = new Float32Array(n * n)
  for (let i = 0; i < n * n; i++) h[i] = terrariumHeight(px.data[i * 4], px.data[i * 4 + 1], px.data[i * 4 + 2])
  const b = tileLonLatBounds(z, x, y)
  const cellM = (EARTH_CIRCUMFERENCE_M * Math.cos((((b.north + b.south) / 2) * Math.PI) / 180)) / 2 ** z / n
  const a = hillshadeAlpha(h, n, cellM, zFactor)
  for (let i = 0; i < n * n; i++) {
    // A cool grey-violet wash — a black multiply would muddy the greens.
    px.data[i * 4] = 70; px.data[i * 4 + 1] = 72; px.data[i * 4 + 2] = 92
    px.data[i * 4 + 3] = Math.round(a[i] * 255)
  }
  return px
}

/**
 * The same as an image of the caller's own. The shading behind it is shared: the
 * tiles cut from one data tile are asked for together. So it is not tied to one
 * tile's abort signal, and a failure is forgotten: the next tile tries again.
 */
export async function shadedImage(job: ShadeJob): Promise<ImageBitmap | null> {
  const key = `${job.url}|${job.zFactor}`
  let p = shaded.get(key)
  if (p) shaded.delete(key) // back in at the end: used most recently
  else {
    p = shadeTile(job).catch(() => null)
    const made = p
    void made.then((px) => { if (!px && shaded.get(key) === made) shaded.delete(key) })
  }
  shaded.set(key, p)
  if (shaded.size > SHADED_KEPT) shaded.delete(shaded.keys().next().value!)
  const px = await p
  // A copy per tile: the painter takes its images away with it.
  return px && createImageBitmap(px)
}

/** The image, or null as soon as the tile is dropped: the map has few slots for
 * tiles under way, and one it left behind must not hold a slot to the end. */
function unlessAborted(image: Promise<ImageBitmap | null>, signal?: AbortSignal): Promise<ImageBitmap | null> {
  if (!signal) return image
  return new Promise((done, fail) => {
    const drop = (): void => done(null)
    signal.addEventListener('abort', drop, { once: true })
    image.then((made) => {
      signal.removeEventListener('abort', drop)
      if (signal.aborted) made?.close()
      done(signal.aborted ? null : made)
    }, fail)
  })
}

let shade = shadedImage
/** Who shades: the page hands this to a worker (hillshade-worker). */
export function setHillshader(run: typeof shadedImage): void { shade = run }

export const HILLSHADE: RasterSource = {
  id: 'hillshade',
  attribution: 'Relief: Mapzen Terrarium (AWS Open Data; SRTM, GMTED, ETOPO1)',
  coverage: { west: -180, south: -85.06, east: 180, north: 85.06 },
  minzoom: 4,
  // In a city at z16+ relief is a degree or two: a wash would only stain.
  maxzoom: 15,
  urlsFor(z, x, y) {
    const dz = Math.min(z, HILLSHADE_DATA_MAX_Z)
    const k = 2 ** (z - dz)
    return [{ url: `${TERRARIUM}/${dz}/${Math.floor(x / k)}/${Math.floor(y / k)}.png`, fx: 0, fy: 0, fw: 1, fh: 1 }]
  },
  async load(z, x, y, signal) {
    if (signal?.aborted) return []
    const dz = Math.min(z, HILLSHADE_DATA_MAX_Z)
    const k = 2 ** (z - dz)
    const [req] = HILLSHADE.urlsFor(z, x, y)
    // Far out, relief is a few pixels of a mountain range: exaggerate it so
    // it reads; close in, keep it true.
    const zFactor = 1 + Math.max(0, 11 - z) * 0.45
    try {
      const image = await unlessAborted(shade({ url: req.url, z: dz, x: Math.floor(x / k), y: Math.floor(y / k), zFactor }), signal)
      if (!image) return []
      // An overzoomed tile shows its part of the data tile, stretched to fill.
      const sx = x % k, sy = y % k
      return [{ image, fx: -sx, fy: -sy, fw: k, fh: k }]
    } catch {
      return []
    }
  },
}

export const RASTER_SOURCES = { pnoa: PNOA, icgc: ICGC, cadastre: CADASTRE, hillshade: HILLSHADE } as const

/** What a style asks of a source, and where it goes in the paint order. */
export interface RasterUse {
  source: RasterSource['id']
  /**
   * under  — right after the background (imagery);
   * relief — after the ground fills, before any road (hillshade);
   * over   — after all geometry, before the labels (parcels).
   */
  placement: 'under' | 'relief' | 'over'
  opacity: number
  blend?: GlobalCompositeOperation
}


/** The requests a source needs for surface tile z/x/y (empty when out of range or coverage). */
export function plannedRequests(src: RasterSource, z: number, x: number, y: number) {
  if (z < src.minzoom || z > src.maxzoom) return []
  if (!intersects(src.coverage, tileLonLatBounds(z, x, y))) return []
  return src.urlsFor(z, x, y)
}

export interface LoadedRaster {
  image: ImageBitmap
  fx: number; fy: number; fw: number; fh: number
}

/**
 * Fetch and decode a source's images for one tile. A failed piece is dropped,
 * never thrown: an imagery gap must leave the vector map, not a broken tile.
 */
export async function loadRaster(
  src: RasterSource, z: number, x: number, y: number, signal?: AbortSignal,
): Promise<LoadedRaster[]> {
  if (src.load) {
    if (z < src.minzoom || z > src.maxzoom) return []
    if (!intersects(src.coverage, tileLonLatBounds(z, x, y))) return []
    return src.load(z, x, y, signal)
  }
  const reqs = plannedRequests(src, z, x, y)
  const results = await Promise.all(reqs.map(async (r) => {
    try {
      const res = await gatedFetch(r.url, { signal, mode: 'cors' })
      if (!res.ok) return null
      const blob = await res.blob()
      if (!blob.type.startsWith('image/')) return null // WMS errors come back as XML
      const image = await createImageBitmap(blob)
      return { image, fx: r.fx, fy: r.fy, fw: r.fw, fh: r.fh }
    } catch {
      return null
    }
  }))
  return results.filter((r): r is LoadedRaster => r !== null)
}

// ── Sharp squares on the relief ───────────────────────────────────────────────
// The relief's close-up squares (terrain-detail) are 2 048 px canvases at style
// zoom 17–21, not surface tiles. A WMTS source fills one with its own 256 px
// tiles at the level that matches the square's sharpness (style zoom z = WMTS
// level z + 1, 256 px tiles being half a 512 px style tile), capped at the
// source's deepest level and at a tile budget per square — over budget, one
// level coarser, a quarter of the tiles, stretched.

export interface SquareRasterPlan {
  /** WMTS level used; -1 = nothing to fetch (no pyramid, out of coverage or range). */
  level: number
  /** Tiles to fetch, placed in fractions of the square's canvas (row 0 = north). */
  pieces: Array<{ url: string; fx: number; fy: number; fw: number; fh: number }>
}

/** Centred-normalized mercator y (north positive) → latitude, degrees. */
function latOfNy(ny: number): number {
  return (Math.atan(Math.sinh(2 * Math.PI * ny)) * 180) / Math.PI
}

/**
 * The WMTS tiles that cover a square (centre and half side in
 * centred-normalized mercator, x east, y north) painted at style zoom `z`,
 * at most `maxTiles` of them.
 */
export function squareRasterPlan(
  src: RasterSource,
  square: { cx: number; cy: number; half: number },
  z: number,
  maxTiles: number,
  /** Deepest WMTS level allowed (memory-constrained devices ask for less). */
  levelCap = Infinity,
): SquareRasterPlan {
  const none: SquareRasterPlan = { level: -1, pieces: [] }
  const w = src.wmts
  if (!w || maxTiles < 1) return none
  const rx0 = square.cx - square.half, rx1 = square.cx + square.half
  const ry0 = square.cy - square.half, ry1 = square.cy + square.half
  const box = { west: rx0 * 360, east: rx1 * 360, south: latOfNy(ry0), north: latOfNy(ry1) }
  if (!intersects(src.coverage, box)) return none
  const eps = 1e-12
  // Surface tiles at style zoom z use WMTS level z + 1 (see urlsFor).
  for (let level = Math.min(w.maxLevel, levelCap, z + 1); level >= src.minzoom + 1; level--) {
    const n = 2 ** level
    const c0 = Math.max(0, Math.floor((rx0 + 0.5) * n)), c1 = Math.min(n - 1, Math.ceil((rx1 + 0.5) * n - eps) - 1)
    const r0 = Math.max(0, Math.floor((0.5 - ry1) * n)), r1 = Math.min(n - 1, Math.ceil((0.5 - ry0) * n - eps) - 1)
    if ((c1 - c0 + 1) * (r1 - r0 + 1) > maxTiles) continue
    const side = 2 * square.half
    const pieces: SquareRasterPlan['pieces'] = []
    for (let row = r0; row <= r1; row++) {
      for (let col = c0; col <= c1; col++) {
        pieces.push({
          url: w.url(level, col, row),
          fx: (col / n - 0.5 - rx0) / side,
          fy: (ry1 - (0.5 - row / n)) / side,
          fw: 1 / n / side,
          fh: 1 / n / side,
        })
      }
    }
    return { level, pieces }
  }
  return none
}
