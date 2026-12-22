// ─── layer-files ──────────────────────────────────────────────────────────────
// Any GIS file the user picks → layers ready for parseGeoJson: GeoPackage,
// Shapefile (zipped or loose), KML/KMZ, GPX, CityJSON, CityGML; archives are
// opened first. GeoJSON, tables and WFS GML come back as text for the runner.

import { readInWorker } from './formats/client'
import { CONTAINER_NAME, isIgnoredSidecar, type NamedBytes } from './formats/read'
import type { FileLayer, GeoJsonFeature } from './formats/types'

export { toGeoJsonDoc } from './formats/to-geojson'

export type LayerFile =
  | { name: string; size: number; kind: 'layers'; layers: FileLayer[] }
  | { name: string; size: number; kind: 'text'; text: string }
  | { name: string; size: number; kind: 'error'; errorKey: string }

const BINARY = /\.(gpkg|shp|dbf|prj|cpg)$/i
const CITY_TEXT = /\.(city\.jsonl?|jsonl|gml|citygml|xml)$/i
const ARCHIVE = /\.(zip|gz|tgz|tar|rar|7z)$/i

export async function readLayerFiles(files: readonly File[]): Promise<LayerFile[]> {
  let list = files.filter((f) => !isIgnoredSidecar(f.name))
  const out: LayerFile[] = []
  if (list.some((f) => ARCHIVE.test(f.name))) {
    const { expandArchives } = await import('../loading/expand-drop')
    const r = await expandArchives(list)
    for (const f of [...r.failed.map((x) => x.name), ...r.unsupportedArchives.map((x) => x.name)]) {
      out.push({ name: f, size: 0, kind: 'error', errorKey: 'error.archive' })
    }
    // An archive also holds read-me files and styles: only map data comes out of it.
    const wanted = /\.(gpkg|shp|dbf|prj|cpg|geojson|json|jsonl|kml|kmz|gpx|gml|citygml|csv|tsv)$/i
    const direct = new Set(list)
    list = r.files.filter((f) => direct.has(f) || (wanted.test(f.name) && !isIgnoredSidecar(f.name)))
    if (!list.length && !out.length) out.push({ name: files[0].name, size: files[0].size, kind: 'error', errorKey: 'error.archiveNoLayers' })
  }

  const forWorker: NamedBytes[] = []
  const sizes = new Map<string, number>()
  for (const f of list) {
    sizes.set(f.name, f.size)
    if (BINARY.test(f.name) || CITY_TEXT.test(f.name)) {
      forWorker.push({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) })
      continue
    }
    out.push(await readOnMainThread(f))
  }
  const results = await readInWorker(forWorker)
  const answered = new Set(results.map((r) => r.name))
  for (const r of results) {
    const size = sizes.get(r.name) ?? 0
    out.push(r.ok ? { name: r.name, size, kind: 'layers', layers: r.layers } : { name: r.name, size, kind: 'error', errorKey: r.errorKey })
  }
  // A .gml that is not a city model (a WFS download), a .jsonl that is not one
  // either: the text path knows those.
  for (const f of list) if (CITY_TEXT.test(f.name) && !answered.has(f.name)) out.push({ name: f.name, size: f.size, kind: 'text', text: await f.text() })
  return out
}

async function readOnMainThread(f: File): Promise<LayerFile> {
  const base = { name: f.name, size: f.size }
  const name = f.name.replace(/\.[^.]+$/, '')
  if (/\.(kml|kmz|gpx)$/i.test(f.name)) {
    const { kmlToGeoJson, gpxToGeoJson } = await import('../workspace/cde/geo-files')
    let text: string
    if (/\.kmz$/i.test(f.name)) {
      const { unzipSync, strFromU8 } = await import('fflate')
      try {
        const entries = unzipSync(new Uint8Array(await f.arrayBuffer()), { filter: (e) => /\.kml$/i.test(e.name) })
        const doc = entries['doc.kml'] ?? Object.values(entries)[0]
        if (!doc) return { ...base, kind: 'error', errorKey: 'error.unreadable' }
        text = strFromU8(doc)
      } catch { return { ...base, kind: 'error', errorKey: 'error.unreadable' } }
    } else text = await f.text()
    const g = /\.gpx$/i.test(f.name) ? gpxToGeoJson(text) : kmlToGeoJson(text)
    if (!g) return { ...base, kind: 'error', errorKey: 'error.unreadable' }
    if (!g.features.length) return { ...base, kind: 'error', errorKey: 'error.empty' }
    return { ...base, kind: 'layers', layers: [{ name, crs: 'EPSG:4326', features: g.features as GeoJsonFeature[] }] }
  }
  return { ...base, kind: 'text', text: await f.text() }
}

/** The bytes of a URL, when they are one of these formats. `#layer=name` picks one of several. */
export async function layerFromBytes(url: string, bytes: Uint8Array): Promise<FileLayer | { errorKey: string } | null> {
  const [path, hash = ''] = url.split('#')
  const name = decodeURIComponent(path.split('?')[0].split('/').pop() || 'layer')
  const sqlite = bytes[0] === 0x53 && bytes[1] === 0x51 && bytes[2] === 0x4c
  if (!sqlite && !CONTAINER_NAME.test(name)) return null
  const [r] = await readInWorker([{ name: sqlite && !/\.gpkg$/i.test(name) ? `${name}.gpkg` : name, bytes: bytes.slice() }])
  if (!r) return null
  if (!r.ok) return { errorKey: r.errorKey }
  const wanted = new URLSearchParams(hash).get('layer')
  const { suggestedLayers } = await import('./formats/read')
  return (wanted && r.layers.find((l) => l.name === wanted)) || r.layers[suggestedLayers(r.layers)[0] ?? 0]
}
