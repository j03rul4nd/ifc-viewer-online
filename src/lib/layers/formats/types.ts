// What every file reader in this folder produces: plain GeoJSON plus the CRS
// the file declares. Heights, projection and styling happen once, in
// ../geojson.ts, whatever the file was.

export type Position = number[]

export type GeoJsonGeometry =
  | { type: 'Point'; coordinates: Position }
  | { type: 'MultiPoint' | 'LineString'; coordinates: Position[] }
  | { type: 'MultiLineString' | 'Polygon'; coordinates: Position[][] }
  | { type: 'MultiPolygon'; coordinates: Position[][][] }
  | { type: 'GeometryCollection'; geometries: GeoJsonGeometry[] }

export interface GeoJsonFeature {
  type: 'Feature'
  id?: string | number
  properties: Record<string, unknown>
  geometry: GeoJsonGeometry | null
}

export interface FileLayer {
  name: string
  /** "EPSG:25832", or null when the file does not say. */
  crs: string | null
  /** The file's own WKT, for a code this build has no definition of. */
  wkt?: string
  features: GeoJsonFeature[]
  /** Features left out by MAX_FEATURES. */
  truncated?: number
}

/**
 * Most features one layer brings in. A national GeoPackage holds millions;
 * drawn as separate shapes they would freeze the tab. The panel says how many
 * were left out.
 */
export const MAX_FEATURES = 50_000

/** Compound (plan + height) codes → their plan half, which is what gets projected. */
const COMPOUND: Record<number, number> = {
  7415: 28992, // RD New + NAP (Netherlands)
  5554: 25831, 5555: 25832, 5556: 25833, // ETRS89 UTM + DHHN92 (Germany)
  10291: 25832, // ETRS89 UTM 32N + DHHN2016
  5698: 2154, // Lambert-93 + IGN69 (France)
  7405: 27700, // British National Grid + ODN
  5972: 25832, 5973: 25833, 5975: 25835, // ETRS89 UTM + NN2000 (Norway)
}

export function planCrs(epsg: number): string { return `EPSG:${COMPOUND[epsg] ?? epsg}` }
