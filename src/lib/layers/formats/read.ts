// Files → layers. The one place that knows which reader opens what.
//
// Runs in layer-files.worker.ts (a city tile takes a second or more to read and
// must not freeze the map), except KML and GPX, which need DOMParser.

import { MAX_FEATURES, type FileLayer } from './types'
import { isSqlite } from './sqlite'
import { readGeoPackage } from './geopackage'
import { readShapefile } from './shapefile'
import { looksLikeCityJson, readCityJson } from './cityjson'
import { looksLikeCityGml, readCityGml } from './citygml'

export interface NamedBytes { name: string; bytes: Uint8Array }

export type ReadResult =
  | { name: string; ok: true; layers: FileLayer[] }
  | { name: string; ok: false; errorKey: string }

const stem = (name: string): string => name.replace(/^.*\//, '').replace(/(\.city)?\.[^.]+$/i, '')

/** Formats of this folder by extension; the bytes have the last word. */
export const CONTAINER_NAME = /\.(gpkg|shp|city\.jsonl?|jsonl|gml|citygml)$/i
const SIDECAR = /\.(dbf|prj|cpg)$/i
const IGNORED_SIDECAR = /\.(shx|sbn|sbx|qix|qmd|shp\.xml)$/i

export function isIgnoredSidecar(name: string): boolean { return IGNORED_SIDECAR.test(name) }

/**
 * Read one file. null = none of these formats, so the caller's text path
 * (GeoJSON, tables, WFS GML) takes it.
 */
export function readContainer(file: NamedBytes, siblings: readonly NamedBytes[] = []): ReadResult | null {
  const name = stem(file.name)
  try {
    if (isSqlite(file.bytes)) return done(file.name, readGeoPackage(file.bytes), 'error.gpkgNoFeatures')
    if (/\.gpkg$/i.test(file.name)) return { name: file.name, ok: false, errorKey: 'error.notGeoPackage' }
    if (/\.shp$/i.test(file.name)) {
      const part = (ext: string): Uint8Array | undefined =>
        siblings.find((s) => stem(s.name).toLowerCase() === name.toLowerCase() && s.name.toLowerCase().endsWith(ext))?.bytes
      const text = (b?: Uint8Array): string | undefined => b && new TextDecoder().decode(b)
      return done(file.name, [readShapefile(name, { shp: file.bytes, dbf: part('.dbf'), prj: text(part('.prj')), cpg: text(part('.cpg')) })], 'error.empty')
    }
    if (SIDECAR.test(file.name)) return { name: file.name, ok: false, errorKey: 'error.shapefileParts' }
    const head = new TextDecoder().decode(file.bytes.subarray(0, 8192))
    if (looksLikeCityGml(head)) return done(file.name, [readCityGml(name, new TextDecoder().decode(file.bytes))], 'error.empty')
    if (looksLikeCityJson(head)) return done(file.name, [readCityJson(name, new TextDecoder().decode(file.bytes))], 'error.empty')
    return null
  } catch {
    return { name: file.name, ok: false, errorKey: 'error.unreadable' }
  }
}

function done(name: string, layers: FileLayer[], emptyKey: string): ReadResult {
  const filled = layers.filter((l) => l.features.some((f) => f.geometry))
  return filled.length ? { name, ok: true, layers: filled } : { name, ok: false, errorKey: emptyKey }
}

/** A whole selection: shapefile parts are joined to their .shp, everything else is one file each. */
export function readContainers(files: readonly NamedBytes[]): ReadResult[] {
  const shpStems = new Set(files.filter((f) => /\.shp$/i.test(f.name)).map((f) => stem(f.name).toLowerCase()))
  const out: ReadResult[] = []
  for (const f of files) {
    if (SIDECAR.test(f.name) && shpStems.has(stem(f.name).toLowerCase())) continue
    const r = readContainer(f, files)
    if (r) out.push(r)
  }
  return out
}

/**
 * Which layers of a many-layer file start ticked. Files such as 3DBAG repeat
 * every building at several levels of detail, in 2D and in 3D: all of them at
 * once is the same city drawn seven times over.
 */
export function suggestedLayers(layers: readonly FileLayer[]): number[] {
  const has3d = layers.map((l, i) => (isSolidLayer(l) ? i : -1)).filter((i) => i >= 0)
  if (has3d.length) return [has3d[has3d.length - 1]]
  return layers.length <= 4 ? layers.map((_, i) => i) : [0]
}

/** Do its first shapes stand up (walls), rather than lie on the ground? */
export function isSolidLayer(l: FileLayer): boolean {
  const g = l.features.slice(0, 20).find((f) => f.geometry)?.geometry
  if (g?.type !== 'MultiPolygon') return false
  return g.coordinates.some(([ring]) => {
    if (!ring || ring[0].length < 3) return false
    const zs = ring.map((p) => p[2])
    const area = Math.abs(ring.reduce((a, p, i) => { const q = ring[(i + 1) % ring.length]; return a + (p[0] - ring[0][0]) * (q[1] - ring[0][1]) - (q[0] - ring[0][0]) * (p[1] - ring[0][1]) }, 0)) / 2
    const length = ring.reduce((a, p, i) => { const q = ring[(i + 1) % ring.length]; return a + Math.hypot(q[0] - p[0], q[1] - p[1]) }, 0) / 2
    return Math.max(...zs) - Math.min(...zs) > 0 && length > 0 && area < length * length * 0.001
  })
}

export { MAX_FEATURES }
