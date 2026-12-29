// ─── dem-sources ──────────────────────────────────────────────────────────────
// Where ground heights come from. One global source, and regional ones that
// are better where they exist — chosen by the site, never by the user having
// to know which survey covers their city.
//
// Measured in central Barcelona (2026-10-09), against the stated
// IfcMapConversion.OrthogonalHeight of eight surveyed models:
//
//   point                  IFC    ICGC MET 5 m   global (terrarium)
//   Pl. Catalunya hub      20.26  20.5           34.95
//   Fonts Bessones         20.48  20.9           28.32
//   Monument a Macià       16.61  17.9           28.07
//   Pg. de Gràcia island   23.22  23.3           38.38
//
// The global mosaic is SRTM-based in cities: it measures roofs, 7–15 m high
// here, and is noisy enough to put 7 m between two points of a flat square.
// The ICGC's bare-earth model agrees with the surveyed models to within a
// metre. Same finding as the I+D package (docs/CITY_DATA_SOURCES.md).
//
// Pure.

export type DemSourceId = 'terrarium' | 'icgc-met5' | 'gsi-dem10b' | 'mapterhorn' | 'mapterhorn-nl'

export interface DemSource {
  id: DemSourceId
  /** Tiles 512 px wide whose deepest zoom is not everywhere: a quarter of the one above has the same samples. */
  halvesToParent?: boolean
  /** XYZ template ({z}/{x}/{y}, rows from the north). */
  url: string
  /** Deepest zoom the source serves; a patch asks for no more. */
  maxZoom: number
  /**
   * Where this source is trusted, [west, south, east, north]. A site must be
   * inside it with room for a terrain patch around it; undefined = anywhere.
   */
  bbox?: [number, number, number, number]
  /**
   * Several boxes instead of one, when one would take in a neighbour the
   * source does not cover (a tile that fails stops the whole terrain build).
   */
  boxes?: Array<[number, number, number, number]>
  /** Pixel → metres. `a` is alpha (0 = no data). */
  decode(r: number, g: number, b: number, a: number): number
  /**
   * A bare-earth model (buildings already removed by the survey). The global
   * mosaic is a SURFACE model and gets a morphological opening to take the
   * buildings out; applied to a bare-earth model that opening only erodes real
   * ground — measured 1.6 m too low on Passeig de Gràcia.
   */
  bareEarth: boolean
  attribution: string
}

export const TERRARIUM_SOURCE: DemSource = {
  id: 'terrarium',
  url: 'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png',
  maxZoom: 15,
  // Terrarium: elevation_m = (R × 256 + G + B / 256) − 32768.
  decode: (r, g, b) => r * 256 + g + b / 256 - 32768,
  bareEarth: false,
  attribution: 'Terrain: Mapzen terrarium tiles via AWS Open Data (SRTM, USGS, ETOPO1 and others)',
}

/**
 * Institut Cartogràfic i Geològic de Catalunya, Model d'Elevacions del Terreny
 * 5 m (Mapbox terrain-RGB, CC BY 4.0). Orthometric, bare earth. z7–14, served
 * as 512 px tiles on the standard XYZ grid (the consumers resample them to
 * 256, nearest-neighbour). The endpoint is the one ICGC's own MapLibre styles
 * use (geoserveis.icgc.cat/contextmaps/*.json, source `terrainICGC`); the old
 * tilemaps.icgc.cat/tileserver path answers 404 since 2026-10-28. Measured
 * 2026-12-01: Tibidabo 511.9 m (IGN 512), Sant Jeroni 1232.6 m (IGN 1236).
 * The sea carries bathymetry (about −149 m off the Barceloneta), not alpha:
 * the decode clamps it to 0 m, as the transparent sea of the old service was
 * (no land in the box lies below sea level).
 * Outside Catalonia the service answers 0 m rather than nothing, so the box is
 * the block the I+D package used — Tarragona to Girona, inland to past Manresa
 * — which lies entirely inside Catalonia or over the sea, kept a patch's width
 * from its edges.
 */
/** Mapbox terrain-RGB pixel → metres; alpha 0 = no data (0 m). */
export function decodeMapboxTerrainRgb(r: number, g: number, b: number, a: number): number {
  return a === 0 ? 0 : -10000 + (r * 65536 + g * 256 + b) * 0.1
}

export const ICGC_MET5_SOURCE: DemSource = {
  id: 'icgc-met5',
  url: 'https://geoserveis.icgc.cat/servei/catalunya/contextmaps-terreny-5m-rgb/wmts/{z}/{x}/{y}.png',
  maxZoom: 14,
  bbox: [1.45, 41.01, 2.78, 42.0],
  // Mapbox terrain-RGB: h = −10000 + (R·65536 + G·256 + B) · 0.1.
  decode: (r, g, b, a) => Math.max(0, decodeMapboxTerrainRgb(r, g, b, a)),
  bareEarth: true,
  attribution: "Terrain: Model d'Elevacions del Terreny 5 m — Institut Cartogràfic i Geològic de Catalunya (CC BY 4.0)",
}

/**
 * Geospatial Information Authority of Japan (国土地理院), 標高タイル DEM10B
 * (dem_png): ground heights from the 1:25 000 base map, orthometric (Tokyo
 * Peil), z0–14, 256 px, keyless, CORS open. Bare earth.
 *
 * Why: the global mosaic reads 29.8 m at the Waseda tram stop, where the GSI
 * 5 m laser survey says 7.8 m (it fills the Kanda valley) — models sank or
 * floated by 20 m. DEM10B is within ~2–3 m of the laser at the demo models
 * (9.8 m at Waseda, 37.6 m at Tochōmae, I+D package, 2026-10-01).
 *
 * Encoding: v = R·2¹⁶ + G·2⁸ + B, hundredths of a metre, two's complement over
 * 24 bits; 2²³ (0x800000) = no data, which is the sea here.
 *
 * Round the site its 5 m laser tiles (DEM5A, same office, encoding and terms) take
 * the place of these where they exist: gsi-laser.
 */
export const GSI_DEM10B_SOURCE: DemSource = {
  id: 'gsi-dem10b',
  url: 'https://cyberjapandata.gsi.go.jp/xyz/dem_png/{z}/{x}/{y}.png',
  maxZoom: 14,
  // Japan's islands without Korea (Ulsan, Ulleungdo) or Russia (Vladivostok),
  // which a single Japan box would take in and GSI does not cover.
  boxes: [
    [128.5, 30.9, 131.9, 34.7],   // Kyushu, Tsushima, Gotō
    [130.8, 31.0, 134.6, 36.4],   // western Honshu, Shikoku west, Oki
    [134.5, 31.0, 142.2, 41.6],   // Honshu, Shikoku, Izu islands
    [139.3, 41.3, 146.0, 45.6],   // Hokkaido
    [122.9, 24.0, 131.5, 30.95],  // Ryūkyū (Okinawa, Amami, Yaeyama)
    [139.0, 24.0, 142.5, 31.0],   // Ogasawara
  ],
  decode: (r, g, b, a) => {
    const v = r * 65536 + g * 256 + b
    if (a === 0 || v === 0x800000) return 0
    return (v < 0x800000 ? v : v - 0x1000000) * 0.01
  },
  bareEarth: true,
  attribution: 'Terrain: 標高タイル DEM5A, DEM10B — 国土地理院 (Geospatial Information Authority of Japan)',
}

/**
 * Mapterhorn: the national surveys, open, put together as one set of Terrarium tiles
 * (512 px webp, to z15 over most of a 5 m survey and to z14 over the rest, Andorra la Vella; no key, CORS open, its FAQ
 * allows commercial use of the endpoint). Used where it was compared and won.
 *
 * Why the Pyrenees (24 December 2026, El Tarter, Andorra, 42.58 N 1.65 E): the IGN WCS
 * answers there in WHOLE metres, so a slope came out as a stair of one-metre steps under
 * every light; the global mosaic holds a 25 m model with ripples along its rows and lost
 * the ridges. Mapterhorn holds the same 5 m Spanish survey with its decimals, on both
 * sides of the borders. Bare earth: terraces and road cuts are in it, houses are not.
 */
export const MAPTERHORN_SOURCE: DemSource = {
  id: 'mapterhorn',
  halvesToParent: true,
  url: 'https://tiles.mapterhorn.com/{z}/{x}/{y}.webp',
  maxZoom: 15,
  // Navarre to the Canigou, a patch's width inside what the Spanish and French surveys cover.
  boxes: [[-1.4, 42.3, 2.9, 43.05]],
  decode: TERRARIUM_SOURCE.decode,
  bareEarth: true,
  attribution: 'Terrain: Mapterhorn (mapterhorn.com/attribution), MDT © Instituto Geográfico Nacional, scne.es (CC BY 4.0), RGE ALTI © IGN France (Licence Ouverte 2.0)',
}

/**
 * The same tiles where they hold the Dutch national survey (AHN, laser, bare earth, NAP).
 *
 * Why (28 December 2026): the global mosaic stands 2.9 m over the streets of Delft (the
 * stated level of 346 manholes, 0.6 to 5.6 m); these tiles stand 0.06 m over them. A
 * buried network drawn at its own levels needs that.
 *
 * NOT the whole country. Compared with AHN itself every 6 km inside these boxes, 383
 * places, all but one are within 0.25 m (a river bank, 2 m). East of them the tiles hold
 * roofs and tree tops, up to 12 m high, and by the Belgian border heights in the Belgian
 * datum, 2.3 m off. There the global mosaic stays.
 */
export const MAPTERHORN_NL_SOURCE: DemSource = {
  id: 'mapterhorn-nl',
  halvesToParent: true,
  url: MAPTERHORN_SOURCE.url,
  maxZoom: 15,
  boxes: [
    [4.05, 51.56, 5.32, 53.1],  // Randstad, Utrecht, Breda, North Holland
    [5.25, 51.42, 5.9, 51.9],   // Eindhoven, Den Bosch, Nijmegen
    [5.5, 52.9, 6.1, 53.3],     // Leeuwarden, Drachten
  ],
  decode: TERRARIUM_SOURCE.decode,
  bareEarth: true,
  attribution: 'Terrain: Mapterhorn (mapterhorn.com/attribution), AHN, Rijkswaterstaat (CC0)',
}

const REGIONAL: DemSource[] = [ICGC_MET5_SOURCE, GSI_DEM10B_SOURCE, MAPTERHORN_SOURCE, MAPTERHORN_NL_SOURCE]

export function demSourceById(id: DemSourceId | undefined | null): DemSource {
  return REGIONAL.find((s) => s.id === id) ?? TERRARIUM_SOURCE
}

/**
 * Regional sources that failed this session. A regional server is one agency's
 * endpoint and it can move or go down: on 2026-10-28 the ICGC tile path started
 * answering 404 for every tile, so Barcelona had no ground height at all — the
 * terrain never built, and every IFC was lifted by its absolute elevation
 * (20.7 m at Plaça de Catalunya) over a flat map. The global mosaic is worse
 * ground than a 5 m survey, and far better than none.
 */
const failedRegional = new Set<DemSourceId>()

/** Stop using a regional source for the rest of the session. */
export function markDemSourceFailed(id: DemSourceId): void {
  if (id !== TERRARIUM_SOURCE.id) failedRegional.add(id)
}

/** For tests. */
export function resetDemSourceFailures(): void {
  failedRegional.clear()
}

/** The best source for a site: a regional one that covers it, else the global one. */
export function demSourceFor(lat: number, lon: number): DemSource {
  const inside = (b: [number, number, number, number]): boolean => lon >= b[0] && lon <= b[2] && lat >= b[1] && lat <= b[3]
  return REGIONAL.find((s) => !failedRegional.has(s.id) && (s.boxes ?? (s.bbox ? [s.bbox] : [])).some(inside))
    ?? TERRARIUM_SOURCE
}

export function demTileUrl(source: DemSource, z: number, x: number, y: number): string {
  return source.url.replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y))
}

/** One quarter of a square tile, `qx` east and `qy` south, at its own samples. */
export function tileQuarter(data: Uint8ClampedArray, dim: number, qx: number, qy: number): Uint8ClampedArray {
  const half = dim / 2, out = new Uint8ClampedArray(half * half * 4)
  for (let y = 0; y < half; y++) {
    const from = ((qy * half + y) * dim + qx * half) * 4
    out.set(data.subarray(from, from + half * 4), y * half * 4)
  }
  return out
}

/**
 * RGBA pixels of a square tile of any size brought to `dim`² by PICKING pixels
 * (top-left of each block), never by image interpolation: an average of two
 * encoded colours is not an average height. Same array when already `dim`.
 */
export function pickTilePixels(data: Uint8ClampedArray, srcDim: number, dim: number): Uint8ClampedArray {
  if (srcDim === dim) return data
  const k = srcDim / dim
  const out = new Uint8ClampedArray(dim * dim * 4)
  for (let y = 0; y < dim; y++) {
    const sy = Math.floor(y * k)
    for (let x = 0; x < dim; x++) {
      const o = (sy * srcDim + Math.floor(x * k)) * 4
      out.set(data.subarray(o, o + 4), (y * dim + x) * 4)
    }
  }
  return out
}
